package api

import (
	"context"
	"net/http"
	"sort"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
)

type PuestoRanking struct {
	Posicion int    `json:"posicion"`
	ID       string `json:"id"`
	Nombre   string `json:"nombre"`
	Cargo    string `json:"cargo"`
	Area     string `json:"area"`
	XP       int    `json:"xp"`
	Racha    int    `json:"racha"`
	Avance   int    `json:"avance"`
	EsYo     bool   `json:"esYo"`
}

type AvanceArea struct {
	Area          string `json:"area"`
	Colaboradores int    `json:"colaboradores"`
	Avance        int    `json:"avance"`
	XPSemana      int    `json:"xpSemana"`
	// AlDia: porcentaje que practicó en los últimos 7 días.
	AlDia int `json:"alDia"`
}

func porArea(cs []Colaborador, ahora time.Time) []AvanceArea {
	grupos := map[string]*AvanceArea{}
	var orden []string
	alDia := map[string]int{}
	hace7 := juego.Dia(ahora).AddDate(0, 0, -6)
	for _, c := range cs {
		if !c.Activo {
			continue
		}
		area := c.Area
		if area == "" {
			area = "Sin área"
		}
		g, ok := grupos[area]
		if !ok {
			g = &AvanceArea{Area: area}
			grupos[area] = g
			orden = append(orden, area)
		}
		g.Colaboradores++
		g.Avance += c.Avance
		g.XPSemana += c.XPSemana
		if c.UltimaPractica != nil && !c.UltimaPractica.Before(hace7) {
			alDia[area]++
		}
	}
	res := []AvanceArea{}
	for _, a := range orden {
		g := grupos[a]
		g.Avance /= g.Colaboradores
		g.AlDia = alDia[a] * 100 / g.Colaboradores
		res = append(res, *g)
	}
	sort.Slice(res, func(i, j int) bool { return res[i].Avance > res[j].Avance })
	return res
}

// ranking: liga de la empresa, por XP de la semana o total.
func (s *Servidor) ranking(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	cs, err := s.metricas(r.Context(), ses.EmpresaID, "")
	if err != nil {
		return err
	}
	periodo := r.URL.Query().Get("periodo")
	if periodo != "total" {
		periodo = "semana"
	}
	puestos := []PuestoRanking{}
	for _, c := range cs {
		if !c.Activo {
			continue
		}
		xp := c.XPSemana
		if periodo == "total" {
			xp = c.XP
		}
		puestos = append(puestos, PuestoRanking{ID: c.ID, Nombre: c.Nombre, Cargo: c.Cargo, Area: c.Area,
			XP: xp, Racha: c.Racha, Avance: c.Avance, EsYo: c.ID == ses.UsuarioID})
	}
	sort.SliceStable(puestos, func(i, j int) bool { return puestos[i].XP > puestos[j].XP })
	for i := range puestos {
		puestos[i].Posicion = i + 1
	}
	ahora := s.ahora()
	cierre := juego.InicioSemana(ahora).AddDate(0, 0, 7)
	responder(w, http.StatusOK, map[string]any{
		"periodo":    periodo,
		"puestos":    puestos,
		"porArea":    porArea(cs, ahora),
		"cierreLiga": cierre,
		"diasCierre": int(cierre.Sub(ahora).Hours()/24) + 1,
	})
	return nil
}

type Certificado struct {
	TemaID string    `json:"temaId"`
	Titulo string    `json:"titulo"`
	Norma  string    `json:"norma"`
	Fecha  time.Time `json:"fecha"`
}

func (s *Servidor) perfil(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	u, err := s.usuarioActual(ctx, ses.UsuarioID)
	if err != nil {
		return err
	}
	prog, err := s.progreso(ctx, ses)
	if err != nil {
		return err
	}
	var correctas, respondidas, lecciones int
	if err := s.db.QueryRow(ctx, `select coalesce(sum(aciertos), 0)::int, coalesce(sum(total), 0)::int, count(*)::int
		from practicas where usuario_id = $1`, ses.UsuarioID).Scan(&correctas, &respondidas, &lecciones); err != nil {
		return err
	}
	temas, err := s.avancePorTema(ctx, ses.EmpresaID, ses.UsuarioID)
	if err != nil {
		return err
	}
	// Certificados: temas con todas sus lecciones completadas.
	filas, err := s.db.Query(ctx, `select t.id, t.titulo, t.norma, max(p.fecha)
		from temas t join lecciones l on l.tema_id = t.id
		left join practicas p on p.leccion_id = l.id and p.usuario_id = $2
		where t.empresa_id = $1 and t.publicado
		group by t.id having bool_and(p.id is not null) order by max(p.fecha)`, ses.EmpresaID, ses.UsuarioID)
	if err != nil {
		return err
	}
	certificados, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (Certificado, error) {
		var c Certificado
		return c, f.Scan(&c.TemaID, &c.Titulo, &c.Norma, &c.Fecha)
	})
	if err != nil {
		return err
	}
	intentos, err := s.intentosDe(ctx, ses.UsuarioID)
	if err != nil {
		return err
	}
	cs, err := s.metricas(ctx, ses.EmpresaID, "")
	if err != nil {
		return err
	}
	posicion, participantes := s.posicionSemana(cs, ses.UsuarioID)
	precision := 0
	if respondidas > 0 {
		precision = juego.Puntaje(correctas, respondidas)
	}
	if certificados == nil {
		certificados = []Certificado{}
	}
	if intentos == nil {
		intentos = []IntentoResumen{}
	}
	responder(w, http.StatusOK, map[string]any{
		"usuario":        u,
		"progreso":       prog,
		"precision":      precision,
		"practicas":      lecciones,
		"temas":          temas,
		"certificados":   certificados,
		"calificaciones": intentos,
		"posicion":       posicion,
		"participantes":  participantes,
	})
	return nil
}

func (s *Servidor) posicionSemana(cs []Colaborador, usuarioID string) (int, int) {
	var activos []Colaborador
	for _, c := range cs {
		if c.Activo {
			activos = append(activos, c)
		}
	}
	sort.SliceStable(activos, func(i, j int) bool { return activos[i].XPSemana > activos[j].XPSemana })
	for i, c := range activos {
		if c.ID == usuarioID {
			return i + 1, len(activos)
		}
	}
	return 0, len(activos)
}

// ---------------------------------------------------------------------------
// Resumen del administrador

type ActividadDia struct {
	Dia       string `json:"dia"`
	Lecciones int    `json:"lecciones"`
	Intentos  int    `json:"intentos"`
}

func (s *Servidor) actividad(ctx context.Context, empresaID string, dias int) ([]ActividadDia, error) {
	ahora := s.ahora()
	desde := juego.InicioDia(ahora).AddDate(0, 0, -(dias - 1))
	filas, err := s.db.Query(ctx, `select to_char(fecha at time zone 'America/Bogota', 'YYYY-MM-DD') dia,
			(count(*) filter (where tipo = 'l'))::int, (count(*) filter (where tipo = 'e'))::int
		from (select p.fecha, 'l' tipo from practicas p join usuarios u on u.id = p.usuario_id
				where u.empresa_id = $1 and p.fecha >= $2
			union all select i.fin, 'e' from intentos i join usuarios u on u.id = i.usuario_id
				where u.empresa_id = $1 and i.fin >= $2) x
		group by dia`, empresaID, desde)
	if err != nil {
		return nil, err
	}
	porDia := map[string]ActividadDia{}
	for filas.Next() {
		var a ActividadDia
		if err := filas.Scan(&a.Dia, &a.Lecciones, &a.Intentos); err != nil {
			return nil, err
		}
		porDia[a.Dia] = a
	}
	if err := filas.Err(); err != nil {
		return nil, err
	}
	res := make([]ActividadDia, dias)
	for i := range dias {
		d := desde.AddDate(0, 0, i).Format("2006-01-02")
		a := porDia[d]
		a.Dia = d
		res[i] = a
	}
	return res, nil
}

func (s *Servidor) resumen(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	ahora := s.ahora()
	cs, err := s.metricas(ctx, ses.EmpresaID, "")
	if err != nil {
		return err
	}
	su, err := s.suscripcion(ctx, ses.EmpresaID)
	if err != nil {
		return err
	}
	su.Pagos, su.Planes = nil, nil

	var activos []Colaborador
	hace7 := juego.Dia(ahora).AddDate(0, 0, -6)
	alDia, sumaAvance, xpSemana, sumaEval, conEval := 0, 0, 0, 0, 0
	for _, c := range cs {
		if !c.Activo {
			continue
		}
		activos = append(activos, c)
		sumaAvance += c.Avance
		xpSemana += c.XPSemana
		if c.UltimaPractica != nil && !c.UltimaPractica.Before(hace7) {
			alDia++
		}
		if c.PromedioEvaluaciones != nil {
			sumaEval += *c.PromedioEvaluaciones
			conEval++
		}
	}
	totales := map[string]any{
		"colaboradores":    len(activos),
		"maxColaboradores": su.Plan.MaxColaboradores,
		"activosSemana":    alDia,
		"avancePromedio":   0,
		"promedioEval":     nil,
		"xpSemana":         xpSemana,
	}
	if len(activos) > 0 {
		totales["avancePromedio"] = sumaAvance / len(activos)
	}
	if conEval > 0 {
		totales["promedioEval"] = sumaEval / conEval
	}

	destacados := append([]Colaborador(nil), activos...)
	sort.SliceStable(destacados, func(i, j int) bool { return destacados[i].XPSemana > destacados[j].XPSemana })
	if len(destacados) > 5 {
		destacados = destacados[:5]
	}
	// Por reforzar: los de menor avance y los que llevan días sin practicar.
	rezagados := append([]Colaborador(nil), activos...)
	sort.SliceStable(rezagados, func(i, j int) bool {
		a, b := rezagados[i], rezagados[j]
		if a.Avance != b.Avance {
			return a.Avance < b.Avance
		}
		return a.UltimaPractica == nil || (b.UltimaPractica != nil && a.UltimaPractica.Before(*b.UltimaPractica))
	})
	if len(rezagados) > 5 {
		rezagados = rezagados[:5]
	}
	evs, err := s.evaluaciones(ctx, ses.EmpresaID, "")
	if err != nil {
		return err
	}
	if len(evs) > 5 {
		evs = evs[:5]
	}
	act, err := s.actividad(ctx, ses.EmpresaID, 14)
	if err != nil {
		return err
	}
	var temas int
	if err := s.db.QueryRow(ctx, `select count(*)::int from temas where empresa_id = $1 and publicado`, ses.EmpresaID).Scan(&temas); err != nil {
		return err
	}
	totales["temasPublicados"] = temas
	responder(w, http.StatusOK, map[string]any{
		"suscripcion":  su,
		"totales":      totales,
		"destacados":   nonil(destacados),
		"porReforzar":  nonil(rezagados),
		"porArea":      porArea(cs, ahora),
		"evaluaciones": nonilEv(evs),
		"actividad":    act,
	})
	return nil
}

func nonil(c []Colaborador) []Colaborador {
	if c == nil {
		return []Colaborador{}
	}
	return c
}

func nonilEv(e []Evaluacion) []Evaluacion {
	if e == nil {
		return []Evaluacion{}
	}
	return e
}
