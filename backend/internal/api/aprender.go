package api

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"math/rand/v2"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
)

// Progreso del colaborador, como el encabezado de la app móvil.
type Progreso struct {
	XP                   int `json:"xp"`
	XPSemana             int `json:"xpSemana"`
	XPHoy                int `json:"xpHoy"`
	MetaDiaria           int `json:"metaDiaria"`
	Racha                int `json:"racha"`
	LeccionesCompletadas int `json:"leccionesCompletadas"`
	TotalLecciones       int `json:"totalLecciones"`
}

func (s *Servidor) progreso(ctx context.Context, ses *auth.Sesion) (Progreso, error) {
	p := Progreso{MetaDiaria: juego.MetaDiaria}
	ahora := s.ahora()
	var ultima *time.Time
	err := s.db.QueryRow(ctx, `select xp, racha, ultima_practica from usuarios where id = $1`, ses.UsuarioID).
		Scan(&p.XP, &p.Racha, &ultima)
	if err != nil {
		return p, err
	}
	p.Racha = juego.RachaActual(p.Racha, ultima, ahora)
	err = s.db.QueryRow(ctx, `select
			coalesce(sum(xp) filter (where fecha >= $2), 0)::int,
			coalesce(sum(xp) filter (where fecha >= $3), 0)::int
		from (select xp, fecha from practicas where usuario_id = $1
			union all select xp, fin from intentos where usuario_id = $1 and fin is not null) x`,
		ses.UsuarioID, juego.InicioSemana(ahora), juego.InicioDia(ahora)).Scan(&p.XPSemana, &p.XPHoy)
	if err != nil {
		return p, err
	}
	cs, err := s.metricas(ctx, ses.EmpresaID, ses.UsuarioID)
	if err != nil || len(cs) == 0 {
		return p, err
	}
	p.LeccionesCompletadas = cs[0].LeccionesCompletadas
	p.TotalLecciones = cs[0].TotalLecciones
	return p, nil
}

// registrarActividad suma XP y actualiza la racha del día.
func (s *Servidor) registrarActividad(ctx context.Context, tx pgx.Tx, usuarioID string, xp int) error {
	var racha int
	var ultima *time.Time
	if err := tx.QueryRow(ctx, `select racha, ultima_practica from usuarios where id = $1 for update`, usuarioID).
		Scan(&racha, &ultima); err != nil {
		return err
	}
	ahora := s.ahora()
	_, err := tx.Exec(ctx, `update usuarios set xp = xp + $1, racha = $2, ultima_practica = $3 where id = $4`,
		xp, juego.NuevaRacha(racha, ultima, ahora), juego.Dia(ahora), usuarioID)
	return err
}

// ---------------------------------------------------------------------------
// Ruta de aprendizaje

type LeccionRuta struct {
	ID        string `json:"id"`
	Titulo    string `json:"titulo"`
	Preguntas int    `json:"preguntas"`
	Minutos   int    `json:"minutos"`
	Estado    string `json:"estado"` // completada, actual, disponible, bloqueada
}

type TemaRuta struct {
	ID          string        `json:"id"`
	Titulo      string        `json:"titulo"`
	Norma       string        `json:"norma"`
	Descripcion string        `json:"descripcion"`
	Tipo        string        `json:"tipo"`
	Completo    bool          `json:"completo"`
	Lecciones   []LeccionRuta `json:"lecciones"`
}

// rutaDe arma los temas publicados con el estado de cada lección. Se
// avanza en orden: la primera lección sin completar es la actual y las
// siguientes quedan bloqueadas. Las completadas se pueden repetir.
func (s *Servidor) rutaDe(ctx context.Context, ses *auth.Sesion) ([]TemaRuta, error) {
	filas, err := s.db.Query(ctx, `select t.id, t.titulo, t.norma, t.descripcion, t.tipo, l.id, l.titulo,
			(select count(*) from preguntas p where p.leccion_id = l.id)::int,
			exists(select 1 from practicas pr where pr.leccion_id = l.id and pr.usuario_id = $2)
		from temas t join lecciones l on l.tema_id = t.id
		where t.empresa_id = $1 and t.publicado
		order by t.orden, t.creado, l.orden`, ses.EmpresaID, ses.UsuarioID)
	if err != nil {
		return nil, err
	}
	defer filas.Close()
	temas := []TemaRuta{}
	hayActual := false
	for filas.Next() {
		var t TemaRuta
		var l LeccionRuta
		var completada bool
		if err := filas.Scan(&t.ID, &t.Titulo, &t.Norma, &t.Descripcion, &t.Tipo, &l.ID, &l.Titulo,
			&l.Preguntas, &completada); err != nil {
			return nil, err
		}
		if n := len(temas); n == 0 || temas[n-1].ID != t.ID {
			t.Completo = true
			t.Lecciones = []LeccionRuta{}
			temas = append(temas, t)
		}
		l.Minutos = max(1, (l.Preguntas*35+59)/60)
		switch {
		case completada:
			l.Estado = "completada"
		case !hayActual:
			l.Estado = "actual"
			hayActual = true
		default:
			l.Estado = "bloqueada"
		}
		tr := &temas[len(temas)-1]
		tr.Completo = tr.Completo && completada
		tr.Lecciones = append(tr.Lecciones, l)
	}
	return temas, filas.Err()
}

func (s *Servidor) ruta(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	temas, err := s.rutaDe(r.Context(), ses)
	if err != nil {
		return err
	}
	p, err := s.progreso(r.Context(), ses)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]any{"progreso": p, "temas": temas})
	return nil
}

func (s *Servidor) estadoLeccion(ctx context.Context, ses *auth.Sesion, leccionID string) (TemaRuta, LeccionRuta, error) {
	temas, err := s.rutaDe(ctx, ses)
	if err != nil {
		return TemaRuta{}, LeccionRuta{}, err
	}
	for _, t := range temas {
		for _, l := range t.Lecciones {
			if l.ID == leccionID {
				if l.Estado == "bloqueada" {
					return t, l, fallo(http.StatusForbidden, "Termina las lecciones anteriores para abrir esta")
				}
				return t, l, nil
			}
		}
	}
	return TemaRuta{}, LeccionRuta{}, noEncontrado("La lección")
}

func (s *Servidor) verLeccion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	t, l, err := s.estadoLeccion(ctx, ses, r.PathValue("id"))
	if err != nil {
		return err
	}
	tema, err := s.tema(ctx, ses.EmpresaID, t.ID)
	if err != nil {
		return err
	}
	for _, lec := range tema.Lecciones {
		if lec.ID == l.ID {
			responder(w, http.StatusOK, map[string]any{
				"id":        lec.ID,
				"titulo":    lec.Titulo,
				"estado":    l.Estado,
				"tema":      map[string]string{"id": tema.ID, "titulo": tema.Titulo, "norma": tema.Norma, "tipo": tema.Tipo},
				"preguntas": lec.Preguntas,
			})
			return nil
		}
	}
	return noEncontrado("La lección")
}

func (s *Servidor) completarLeccion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	var p struct {
		AciertosPrimeraVez int `json:"aciertosPrimeraVez"`
	}
	if err := leer(r, &p); err != nil {
		return err
	}
	t, l, err := s.estadoLeccion(ctx, ses, r.PathValue("id"))
	if err != nil {
		return err
	}
	if l.Preguntas == 0 {
		return invalido("La lección no tiene preguntas")
	}
	xp := juego.XPLeccion(p.AciertosPrimeraVez, l.Preguntas)
	aciertos := min(max(p.AciertosPrimeraVez, 0), l.Preguntas)
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `insert into practicas (usuario_id, leccion_id, aciertos, total, xp, fecha)
		values ($1, $2, $3, $4, $5, $6)`, ses.UsuarioID, l.ID, aciertos, l.Preguntas, xp, s.ahora()); err != nil {
		return err
	}
	if err := s.registrarActividad(ctx, tx, ses.UsuarioID, xp); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	prog, err := s.progreso(ctx, ses)
	if err != nil {
		return err
	}
	// ¿Con esta lección se completó el tema?
	temaCompleto := false
	if !t.Completo {
		temas, err := s.rutaDe(ctx, ses)
		if err != nil {
			return err
		}
		for _, tr := range temas {
			if tr.ID == t.ID {
				temaCompleto = tr.Completo
			}
		}
	}
	responder(w, http.StatusOK, map[string]any{
		"xp":           xp,
		"precision":    juego.Puntaje(aciertos, l.Preguntas),
		"progreso":     prog,
		"temaCompleto": temaCompleto,
		"tema":         t.Titulo,
	})
	return nil
}

// ---------------------------------------------------------------------------
// Evaluaciones del colaborador

// Gracia después del tiempo para que llegue el envío automático.
const graciaEnvio = time.Minute

type EvaluacionColaborador struct {
	ID            string  `json:"id"`
	Titulo        string  `json:"titulo"`
	Descripcion   string  `json:"descripcion"`
	Tema          *string `json:"tema"`
	DuracionMin   int     `json:"duracionMin"`
	PuntajeMinimo int     `json:"puntajeMinimo"`
	IntentosMax   int     `json:"intentosMax"`
	FechaLimite   *string `json:"fechaLimite"`
	Preguntas     int     `json:"preguntas"`
	Intentos      int     `json:"intentos"`
	MejorPuntaje  *int    `json:"mejorPuntaje"`
	Aprobada      bool    `json:"aprobada"`
	EnCurso       *string `json:"enCurso"`
	UltimoIntento *string `json:"ultimoIntento"`
	// pendiente, en_curso, aprobada, reprobada o vencida
	Estado string `json:"estado"`
}

// cerrarVencidos califica los intentos que se quedaron sin enviar después
// del tiempo (por ejemplo, si se cerró el navegador).
func (s *Servidor) cerrarVencidos(ctx context.Context, usuarioID string) error {
	filas, err := s.db.Query(ctx, `select i.id from intentos i join evaluaciones e on e.id = i.evaluacion_id
		where i.usuario_id = $1 and i.fin is null
		and i.inicio + make_interval(mins => e.duracion_min) + $2::interval < $3`,
		usuarioID, graciaEnvio.String(), s.ahora())
	if err != nil {
		return err
	}
	ids, err := pgx.CollectRows(filas, pgx.RowTo[string])
	if err != nil {
		return err
	}
	for _, id := range ids {
		if _, err := s.calificarIntento(ctx, usuarioID, id, nil); err != nil {
			return err
		}
	}
	return nil
}

func (s *Servidor) evaluacionesColaborador(ctx context.Context, ses *auth.Sesion, id string) ([]EvaluacionColaborador, error) {
	if err := s.cerrarVencidos(ctx, ses.UsuarioID); err != nil {
		return nil, err
	}
	filas, err := s.db.Query(ctx, `select e.id, e.titulo, e.descripcion, t.titulo, e.duracion_min, e.puntaje_minimo,
			e.intentos_max, to_char(e.fecha_limite, 'YYYY-MM-DD'),
			(select count(*) from preguntas_evaluacion p where p.evaluacion_id = e.id)::int,
			(select count(*) from intentos i where i.evaluacion_id = e.id and i.usuario_id = $2)::int,
			(select max(puntaje) from intentos i where i.evaluacion_id = e.id and i.usuario_id = $2),
			coalesce((select bool_or(aprobado) from intentos i where i.evaluacion_id = e.id and i.usuario_id = $2), false),
			(select i.id::text from intentos i where i.evaluacion_id = e.id and i.usuario_id = $2 and i.fin is null limit 1),
			(select i.id::text from intentos i where i.evaluacion_id = e.id and i.usuario_id = $2 and i.fin is not null
				order by i.fin desc limit 1),
			e.fecha_limite is not null and e.fecha_limite < $3::date
		from evaluaciones e left join temas t on t.id = e.tema_id
		where e.empresa_id = $1 and e.publicada and ($4 = '' or e.id::text = $4)
		order by e.fecha_limite nulls last, e.creada desc`,
		ses.EmpresaID, ses.UsuarioID, juego.Dia(s.ahora()), id)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (EvaluacionColaborador, error) {
		var e EvaluacionColaborador
		var vencida bool
		err := f.Scan(&e.ID, &e.Titulo, &e.Descripcion, &e.Tema, &e.DuracionMin, &e.PuntajeMinimo, &e.IntentosMax,
			&e.FechaLimite, &e.Preguntas, &e.Intentos, &e.MejorPuntaje, &e.Aprobada, &e.EnCurso, &e.UltimoIntento, &vencida)
		switch {
		case e.Aprobada:
			e.Estado = "aprobada"
		case e.EnCurso != nil:
			e.Estado = "en_curso"
		case e.Intentos >= e.IntentosMax:
			e.Estado = "reprobada"
		case vencida:
			e.Estado = "vencida"
		default:
			e.Estado = "pendiente"
		}
		return e, err
	})
}

func (s *Servidor) misEvaluaciones(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	es, err := s.evaluacionesColaborador(r.Context(), ses, "")
	if err != nil {
		return err
	}
	if es == nil {
		es = []EvaluacionColaborador{}
	}
	responder(w, http.StatusOK, map[string]any{"evaluaciones": es})
	return nil
}

// PreguntaIntento es lo que ve el colaborador durante la evaluación: sin
// la respuesta correcta.
// PreguntaIntento es la pregunta como la ve quien presenta: sin la clave.
type PreguntaIntento struct {
	ID        string   `json:"id"`
	Tipo      string   `json:"tipo"`
	Tema      string   `json:"tema"`
	Enunciado string   `json:"enunciado"`
	Opciones  []string `json:"opciones"`
	Grupos    []string `json:"grupos"`
}

func (s *Servidor) iniciarEvaluacion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	es, err := s.evaluacionesColaborador(ctx, ses, r.PathValue("id"))
	if err != nil {
		return err
	}
	if len(es) == 0 {
		return noEncontrado("La evaluación")
	}
	e := es[0]
	intentoID := ""
	switch e.Estado {
	case "en_curso":
		intentoID = *e.EnCurso
	case "aprobada":
		return fallo(http.StatusConflict, "Ya aprobaste esta evaluación")
	case "reprobada":
		return fallo(http.StatusConflict, "Ya usaste todos los intentos de esta evaluación")
	case "vencida":
		return fallo(http.StatusConflict, "La fecha límite de esta evaluación ya pasó")
	}
	if intentoID == "" {
		ps, err := s.preguntasEvaluacion(ctx, e.ID)
		if err != nil {
			return err
		}
		if len(ps) == 0 {
			return invalido("La evaluación todavía no tiene preguntas")
		}
		// Se revuelven las preguntas y las opciones; la copia queda en el
		// intento para calificarlo y revisarlo después.
		rand.Shuffle(len(ps), func(i, j int) { ps[i], ps[j] = ps[j], ps[i] })
		for k := range ps {
			ps[k] = ps[k].Presentar(rand.Perm)
		}
		copia, _ := json.Marshal(ps)
		if err := s.db.QueryRow(ctx, `insert into intentos (usuario_id, evaluacion_id, preguntas, total, inicio)
			values ($1, $2, $3, $4, $5) returning id`, ses.UsuarioID, e.ID, copia, len(ps), s.ahora()).
			Scan(&intentoID); err != nil {
			return err
		}
	}

	var inicio time.Time
	var pj, rj []byte
	if err := s.db.QueryRow(ctx, `select inicio, preguntas, respuestas from intentos where id = $1`, intentoID).
		Scan(&inicio, &pj, &rj); err != nil {
		return err
	}
	var ps []juego.PreguntaEvaluacion
	if err := json.Unmarshal(pj, &ps); err != nil {
		return err
	}
	visibles := make([]PreguntaIntento, len(ps))
	for i, p := range ps {
		visibles[i] = PreguntaIntento{ID: p.ID, Tipo: cmp.Or(p.Tipo, juego.TipoOpcion), Tema: p.Tema,
			Enunciado: p.Enunciado, Opciones: p.Opciones, Grupos: p.Grupos}
		if visibles[i].Grupos == nil {
			visibles[i].Grupos = []string{}
		}
	}
	responder(w, http.StatusOK, map[string]any{
		"intentoId":  intentoID,
		"evaluacion": e,
		"inicio":     inicio,
		"vence":      inicio.Add(time.Duration(e.DuracionMin) * time.Minute),
		"ahora":      s.ahora(),
		"preguntas":  visibles,
	})
	return nil
}

// calificarIntento cierra el intento con las respuestas dadas.
func (s *Servidor) calificarIntento(ctx context.Context, usuarioID, intentoID string, respuestas map[string]juego.Respuesta) (juego.Calificacion, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return juego.Calificacion{}, err
	}
	defer tx.Rollback(ctx)
	var pj []byte
	var minimo int
	var fin *time.Time
	err = tx.QueryRow(ctx, `select i.preguntas, e.puntaje_minimo, i.fin
		from intentos i join evaluaciones e on e.id = i.evaluacion_id
		where i.id::text = $1 and i.usuario_id = $2 for update of i`, intentoID, usuarioID).Scan(&pj, &minimo, &fin)
	if errors.Is(err, pgx.ErrNoRows) {
		return juego.Calificacion{}, noEncontrado("El intento")
	}
	if err != nil {
		return juego.Calificacion{}, err
	}
	if fin != nil {
		return juego.Calificacion{}, fallo(http.StatusConflict, "Este intento ya se envió")
	}
	var ps []juego.PreguntaEvaluacion
	if err := json.Unmarshal(pj, &ps); err != nil {
		return juego.Calificacion{}, err
	}
	if respuestas == nil {
		respuestas = map[string]juego.Respuesta{}
	}
	c := juego.Calificar(ps, respuestas, minimo)
	xp := juego.XPEvaluacion(c.Aciertos, c.Aprobado)
	rj, _ := json.Marshal(respuestas)
	if _, err := tx.Exec(ctx, `update intentos set respuestas = $1, aciertos = $2, puntaje = $3, aprobado = $4,
		xp = $5, fin = $6 where id::text = $7`, rj, c.Aciertos, c.Puntaje, c.Aprobado, xp, s.ahora(), intentoID); err != nil {
		return c, err
	}
	if err := s.registrarActividad(ctx, tx, usuarioID, xp); err != nil {
		return c, err
	}
	return c, tx.Commit(ctx)
}

func (s *Servidor) enviarIntento(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	var p struct {
		Respuestas map[string]juego.Respuesta `json:"respuestas"`
	}
	if err := leer(r, &p); err != nil {
		return err
	}
	if _, err := s.calificarIntento(r.Context(), ses.UsuarioID, r.PathValue("id"), p.Respuestas); err != nil {
		return err
	}
	return s.verIntento(w, r, ses)
}

// Revisión de un intento ya enviado: cada pregunta con la respuesta dada,
// la correcta, la explicación y la norma.
type PreguntaRevision struct {
	juego.PreguntaEvaluacion
	Respuesta juego.Respuesta `json:"respuesta"`
	Acerto    bool            `json:"acerto"`
}

func (s *Servidor) verIntento(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	var pj, rj []byte
	var evaluacionID, titulo string
	var minimo, xp int
	var inicio time.Time
	var fin *time.Time
	err := s.db.QueryRow(ctx, `select i.evaluacion_id, e.titulo, e.puntaje_minimo, i.preguntas, i.respuestas,
			i.xp, i.inicio, i.fin
		from intentos i join evaluaciones e on e.id = i.evaluacion_id
		where i.id::text = $1 and i.usuario_id = $2`, r.PathValue("id"), ses.UsuarioID).
		Scan(&evaluacionID, &titulo, &minimo, &pj, &rj, &xp, &inicio, &fin)
	if errors.Is(err, pgx.ErrNoRows) {
		return noEncontrado("El intento")
	}
	if err != nil {
		return err
	}
	if fin == nil {
		return fallo(http.StatusConflict, "El intento sigue en curso")
	}
	var ps []juego.PreguntaEvaluacion
	resp := map[string]juego.Respuesta{}
	_ = json.Unmarshal(pj, &ps)
	_ = json.Unmarshal(rj, &resp)
	c := juego.Calificar(ps, resp, minimo)
	revision := make([]PreguntaRevision, len(ps))
	for i, p := range ps {
		if p.Tipo == "" {
			p.Tipo = juego.TipoOpcion
		}
		if p.Correctas == nil {
			p.Correctas = []int{}
		}
		if p.Grupos == nil {
			p.Grupos = []string{}
		}
		revision[i] = PreguntaRevision{PreguntaEvaluacion: p}
		if r, ok := resp[p.ID]; ok {
			revision[i].Respuesta = r
			revision[i].Acerto = p.Acierta(r)
		}
	}
	es, err := s.evaluacionesColaborador(ctx, ses, evaluacionID)
	if err != nil {
		return err
	}
	var ev *EvaluacionColaborador
	if len(es) > 0 {
		ev = &es[0]
	}
	responder(w, http.StatusOK, map[string]any{
		"id":           r.PathValue("id"),
		"evaluacionId": evaluacionID,
		"titulo":       titulo,
		"calificacion": c,
		"xp":           xp,
		"inicio":       inicio,
		"fin":          fin,
		"preguntas":    revision,
		"evaluacion":   ev,
	})
	return nil
}
