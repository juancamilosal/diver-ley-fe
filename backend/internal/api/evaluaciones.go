package api

import (
	"cmp"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/plantilla"
)

type Evaluacion struct {
	ID             string                     `json:"id"`
	Titulo         string                     `json:"titulo"`
	Descripcion    string                     `json:"descripcion"`
	TemaID         *string                    `json:"temaId"`
	Tema           *string                    `json:"tema"`
	DuracionMin    int                        `json:"duracionMin"`
	PuntajeMinimo  int                        `json:"puntajeMinimo"`
	IntentosMax    int                        `json:"intentosMax"`
	FechaLimite    *string                    `json:"fechaLimite"`
	Publicada      bool                       `json:"publicada"`
	Creada         time.Time                  `json:"creada"`
	TotalPreguntas int                        `json:"totalPreguntas"`
	Presentaron    int                        `json:"presentaron"`
	Aprobaron      int                        `json:"aprobaron"`
	Promedio       *int                       `json:"promedio"`
	Preguntas      []juego.PreguntaEvaluacion `json:"preguntas,omitempty"`
}

const consultaEvaluaciones = `
	with mejores as (
		select evaluacion_id, usuario_id, max(puntaje) puntaje, bool_or(aprobado) aprobado
		from intentos where fin is not null group by 1, 2)
	select e.id, e.titulo, e.descripcion, e.tema_id, t.titulo, e.duracion_min, e.puntaje_minimo,
		e.intentos_max, to_char(e.fecha_limite, 'YYYY-MM-DD'), e.publicada, e.creada,
		(select count(*) from preguntas_evaluacion p where p.evaluacion_id = e.id)::int,
		(select count(*) from mejores m where m.evaluacion_id = e.id)::int,
		(select count(*) from mejores m where m.evaluacion_id = e.id and m.aprobado)::int,
		(select round(avg(puntaje))::int from mejores m where m.evaluacion_id = e.id)
	from evaluaciones e left join temas t on t.id = e.tema_id
	where e.empresa_id = $1 and ($2 = '' or e.id::text = $2)
	order by e.creada desc`

func escanearEvaluacion(f pgx.CollectableRow) (Evaluacion, error) {
	var e Evaluacion
	err := f.Scan(&e.ID, &e.Titulo, &e.Descripcion, &e.TemaID, &e.Tema, &e.DuracionMin, &e.PuntajeMinimo,
		&e.IntentosMax, &e.FechaLimite, &e.Publicada, &e.Creada, &e.TotalPreguntas, &e.Presentaron,
		&e.Aprobaron, &e.Promedio)
	return e, err
}

func (s *Servidor) evaluaciones(ctx context.Context, empresaID, id string) ([]Evaluacion, error) {
	filas, err := s.db.Query(ctx, consultaEvaluaciones, empresaID, id)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, escanearEvaluacion)
}

func (s *Servidor) preguntasEvaluacion(ctx context.Context, evaluacionID string) ([]juego.PreguntaEvaluacion, error) {
	filas, err := s.db.Query(ctx, `select id, tema, enunciado, opciones, correcta, explicacion, fuente,
			tipo, correctas, grupos
		from preguntas_evaluacion where evaluacion_id = $1 order by orden`, evaluacionID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (juego.PreguntaEvaluacion, error) {
		var p juego.PreguntaEvaluacion
		var opciones, correctas, grupos []byte
		if err := f.Scan(&p.ID, &p.Tema, &p.Enunciado, &opciones, &p.Correcta, &p.Explicacion, &p.Fuente,
			&p.Tipo, &correctas, &grupos); err != nil {
			return p, err
		}
		err := errors.Join(json.Unmarshal(opciones, &p.Opciones), json.Unmarshal(correctas, &p.Correctas),
			json.Unmarshal(grupos, &p.Grupos))
		p.Normalizar()
		return p, err
	})
}

func (s *Servidor) evaluacion(ctx context.Context, empresaID, id string) (Evaluacion, error) {
	es, err := s.evaluaciones(ctx, empresaID, id)
	if err != nil {
		return Evaluacion{}, err
	}
	if len(es) == 0 {
		return Evaluacion{}, noEncontrado("La evaluación")
	}
	e := es[0]
	e.Preguntas, err = s.preguntasEvaluacion(ctx, e.ID)
	if e.Preguntas == nil {
		e.Preguntas = []juego.PreguntaEvaluacion{}
	}
	return e, err
}

func (s *Servidor) listarEvaluaciones(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	es, err := s.evaluaciones(r.Context(), ses.EmpresaID, "")
	if err != nil {
		return err
	}
	if es == nil {
		es = []Evaluacion{}
	}
	responder(w, http.StatusOK, map[string]any{"evaluaciones": es})
	return nil
}

func (s *Servidor) verEvaluacion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	e, err := s.evaluacion(r.Context(), ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, e)
	return nil
}

func (s *Servidor) validarEvaluacion(ctx context.Context, empresaID string, e *Evaluacion) error {
	e.Titulo = strings.TrimSpace(e.Titulo)
	e.Descripcion = strings.TrimSpace(e.Descripcion)
	if e.Titulo == "" {
		return invalido("Escribe el título de la evaluación")
	}
	if e.DuracionMin < 1 || e.DuracionMin > 180 {
		return invalido("La duración debe estar entre 1 y 180 minutos")
	}
	if e.PuntajeMinimo < 0 || e.PuntajeMinimo > 100 {
		return invalido("El puntaje mínimo va de 0 a 100")
	}
	if e.IntentosMax < 1 || e.IntentosMax > 10 {
		return invalido("Los intentos permitidos van de 1 a 10")
	}
	if e.FechaLimite != nil {
		f := strings.TrimSpace(*e.FechaLimite)
		if f == "" {
			e.FechaLimite = nil
		} else if _, err := time.Parse("2006-01-02", f); err != nil {
			return invalido("La fecha límite no es válida")
		}
	}
	if e.TemaID != nil && *e.TemaID == "" {
		e.TemaID = nil
	}
	if e.TemaID != nil {
		var ok bool
		if err := s.db.QueryRow(ctx, `select exists(select 1 from temas where id::text = $1 and empresa_id = $2)`,
			*e.TemaID, empresaID).Scan(&ok); err != nil {
			return err
		}
		if !ok {
			return invalido("El tema elegido no existe")
		}
	}
	if e.Publicada && len(e.Preguntas) == 0 {
		return invalido("Agrega al menos una pregunta antes de publicar la evaluación")
	}
	for i := range e.Preguntas {
		p := &e.Preguntas[i]
		p.Normalizar()
		if err := p.Validar(); err != nil {
			return invalido(fmt.Sprintf("Pregunta %d: %s", i+1, err))
		}
	}
	return nil
}

func guardarPreguntasEvaluacion(ctx context.Context, tx pgx.Tx, evaluacionID string, ps []juego.PreguntaEvaluacion) error {
	if _, err := tx.Exec(ctx, `delete from preguntas_evaluacion where evaluacion_id = $1`, evaluacionID); err != nil {
		return err
	}
	for i, p := range ps {
		p.Normalizar()
		opciones, _ := json.Marshal(p.Opciones)
		correctas, _ := json.Marshal(p.Correctas)
		grupos, _ := json.Marshal(p.Grupos)
		if _, err := tx.Exec(ctx, `insert into preguntas_evaluacion (evaluacion_id, tema, enunciado, opciones,
			correcta, explicacion, fuente, orden, tipo, correctas, grupos)
			values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
			evaluacionID, p.Tema, p.Enunciado, opciones, p.Correcta, p.Explicacion, p.Fuente, i,
			p.Tipo, correctas, grupos); err != nil {
			return err
		}
	}
	return nil
}

// CrearEvaluacion guarda una evaluación nueva con sus preguntas.
func CrearEvaluacion(ctx context.Context, tx pgx.Tx, empresaID string, e Evaluacion) (string, error) {
	var id string
	err := tx.QueryRow(ctx, `insert into evaluaciones (empresa_id, titulo, descripcion, tema_id, duracion_min,
		puntaje_minimo, intentos_max, fecha_limite, publicada) values ($1, $2, $3, $4, $5, $6, $7, $8::date, $9)
		returning id`, empresaID, e.Titulo, e.Descripcion, e.TemaID, e.DuracionMin, e.PuntajeMinimo,
		e.IntentosMax, e.FechaLimite, e.Publicada).Scan(&id)
	if err != nil {
		return "", err
	}
	return id, guardarPreguntasEvaluacion(ctx, tx, id, e.Preguntas)
}

func (s *Servidor) crearEvaluacion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	var e Evaluacion
	if err := leer(r, &e); err != nil {
		return err
	}
	if err := s.validarEvaluacion(ctx, ses.EmpresaID, &e); err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	id, err := CrearEvaluacion(ctx, tx, ses.EmpresaID, e)
	if err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	creada, err := s.evaluacion(ctx, ses.EmpresaID, id)
	if err != nil {
		return err
	}
	responder(w, http.StatusCreated, creada)
	return nil
}

func (s *Servidor) editarEvaluacion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	actual, err := s.evaluacion(ctx, ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	var e Evaluacion
	if err := leer(r, &e); err != nil {
		return err
	}
	if err := s.validarEvaluacion(ctx, ses.EmpresaID, &e); err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `update evaluaciones set titulo = $1, descripcion = $2, tema_id = $3,
		duracion_min = $4, puntaje_minimo = $5, intentos_max = $6, fecha_limite = $7::date, publicada = $8
		where id = $9`, e.Titulo, e.Descripcion, e.TemaID, e.DuracionMin, e.PuntajeMinimo, e.IntentosMax,
		e.FechaLimite, e.Publicada, actual.ID); err != nil {
		return err
	}
	// Los intentos guardan su propia copia de las preguntas, así que
	// cambiarlas no altera las calificaciones ya dadas.
	if err := guardarPreguntasEvaluacion(ctx, tx, actual.ID, e.Preguntas); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	return s.verEvaluacion(w, r, ses)
}

func (s *Servidor) eliminarEvaluacion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	tag, err := s.db.Exec(r.Context(), `delete from evaluaciones where id::text = $1 and empresa_id = $2`,
		r.PathValue("id"), ses.EmpresaID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("La evaluación")
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

// ---------------------------------------------------------------------------
// Resultados para el administrador

type ResultadoColaborador struct {
	UsuarioID    string     `json:"usuarioId"`
	Nombre       string     `json:"nombre"`
	Cargo        string     `json:"cargo"`
	Area         string     `json:"area"`
	Intentos     int        `json:"intentos"`
	MejorPuntaje *int       `json:"mejorPuntaje"`
	Aprobado     bool       `json:"aprobado"`
	UltimoFin    *time.Time `json:"ultimoFin"`
}

type ResultadoPregunta struct {
	Enunciado  string `json:"enunciado"`
	Tema       string `json:"tema"`
	Tipo       string `json:"tipo"`
	Aciertos   int    `json:"aciertos"`
	Respuestas int    `json:"respuestas"`
}

func (s *Servidor) resultadosEvaluacion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	e, err := s.evaluacion(ctx, ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	filas, err := s.db.Query(ctx, `select u.id, u.nombre, u.cargo, u.area,
			(count(i.id) filter (where i.fin is not null))::int, max(i.puntaje),
			coalesce(bool_or(i.aprobado), false), max(i.fin)
		from usuarios u left join intentos i on i.usuario_id = u.id and i.evaluacion_id = $2
		where u.empresa_id = $1 and u.rol = 'colaborador' and u.activo
		group by u.id order by max(i.puntaje) desc nulls last, u.nombre`, ses.EmpresaID, e.ID)
	if err != nil {
		return err
	}
	porColaborador, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (ResultadoColaborador, error) {
		var c ResultadoColaborador
		return c, f.Scan(&c.UsuarioID, &c.Nombre, &c.Cargo, &c.Area, &c.Intentos, &c.MejorPuntaje, &c.Aprobado, &c.UltimoFin)
	})
	if err != nil {
		return err
	}

	// Aciertos por pregunta, con la copia de preguntas de cada intento.
	filas, err = s.db.Query(ctx, `select preguntas, respuestas from intentos
		where evaluacion_id = $1 and fin is not null`, e.ID)
	if err != nil {
		return err
	}
	defer filas.Close()
	porPregunta := []ResultadoPregunta{}
	indice := map[string]int{}
	for filas.Next() {
		var pj, rj []byte
		if err := filas.Scan(&pj, &rj); err != nil {
			return err
		}
		var ps []juego.PreguntaEvaluacion
		resp := map[string]juego.Respuesta{}
		_ = json.Unmarshal(pj, &ps)
		_ = json.Unmarshal(rj, &resp)
		for _, p := range ps {
			i, ok := indice[p.Enunciado]
			if !ok {
				i = len(porPregunta)
				indice[p.Enunciado] = i
				porPregunta = append(porPregunta, ResultadoPregunta{Enunciado: p.Enunciado, Tema: p.Tema, Tipo: cmp.Or(p.Tipo, juego.TipoOpcion)})
			}
			porPregunta[i].Respuestas++
			if r, ok := resp[p.ID]; ok && p.Acierta(r) {
				porPregunta[i].Aciertos++
			}
		}
	}
	if err := filas.Err(); err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]any{
		"evaluacion":    e,
		"colaboradores": porColaborador,
		"preguntas":     porPregunta,
	})
	return nil
}

// importarEvaluacionEjemplo crea, sin publicar, el simulacro de auditoría
// de ejemplo de la app móvil.
func (s *Servidor) importarEvaluacionEjemplo(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	ej, err := plantilla.EvaluacionEjemplo()
	if err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	id, err := CrearEvaluacion(ctx, tx, ses.EmpresaID, Evaluacion{
		Titulo: ej.Titulo, Descripcion: ej.Descripcion, DuracionMin: 15, PuntajeMinimo: 70,
		IntentosMax: 2, Preguntas: ej.Preguntas,
	})
	if err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	e, err := s.evaluacion(ctx, ses.EmpresaID, id)
	if err != nil {
		return err
	}
	responder(w, http.StatusCreated, e)
	return nil
}
