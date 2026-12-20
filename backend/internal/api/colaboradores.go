package api

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
)

// Colaborador con sus métricas de avance.
type Colaborador struct {
	ID                      string     `json:"id"`
	Nombre                  string     `json:"nombre"`
	Email                   *string    `json:"email"`
	Documento               *string    `json:"documento"`
	Cargo                   string     `json:"cargo"`
	Area                    string     `json:"area"`
	Activo                  bool       `json:"activo"`
	XP                      int        `json:"xp"`
	XPSemana                int        `json:"xpSemana"`
	Racha                   int        `json:"racha"`
	UltimaPractica          *time.Time `json:"ultimaPractica"`
	LeccionesCompletadas    int        `json:"leccionesCompletadas"`
	TotalLecciones          int        `json:"totalLecciones"`
	Avance                  int        `json:"avance"`
	PromedioEvaluaciones    *int       `json:"promedioEvaluaciones"`
	EvaluacionesAprobadas   int        `json:"evaluacionesAprobadas"`
	EvaluacionesPresentadas int        `json:"evaluacionesPresentadas"`
	Creado                  time.Time  `json:"creado"`
}

// metricas trae los colaboradores de la empresa (o uno solo) con su avance.
func (s *Servidor) metricas(ctx context.Context, empresaID, usuarioID string) ([]Colaborador, error) {
	ahora := s.ahora()
	filas, err := s.db.Query(ctx, `
		with total as (
			select count(*)::int n from lecciones l join temas t on t.id = l.tema_id
			where t.empresa_id = $1 and t.publicado),
		comp as (
			select p.usuario_id, count(distinct p.leccion_id)::int n
			from practicas p join lecciones l on l.id = p.leccion_id join temas t on t.id = l.tema_id
			where t.empresa_id = $1 and t.publicado group by p.usuario_id),
		mejores as (
			select usuario_id, evaluacion_id, max(puntaje) puntaje, bool_or(aprobado) aprobado
			from intentos where fin is not null group by 1, 2),
		ev as (
			select usuario_id, round(avg(puntaje))::int prom,
				(count(*) filter (where aprobado))::int aprob, count(*)::int pres
			from mejores group by 1),
		sem as (
			select usuario_id, sum(xp)::int xp from (
				select usuario_id, xp, fecha from practicas
				union all select usuario_id, xp, fin from intentos where fin is not null) x
			where fecha >= $2 group by 1)
		select u.id, u.nombre, u.email, u.documento, u.cargo, u.area, u.activo, u.xp, u.racha,
			u.ultima_practica, coalesce(comp.n, 0), total.n, ev.prom, coalesce(ev.aprob, 0),
			coalesce(ev.pres, 0), coalesce(sem.xp, 0), u.creado
		from usuarios u cross join total
		left join comp on comp.usuario_id = u.id
		left join ev on ev.usuario_id = u.id
		left join sem on sem.usuario_id = u.id
		where u.empresa_id = $1 and u.rol = 'colaborador' and ($3 = '' or u.id::text = $3)
		order by u.nombre`, empresaID, juego.InicioSemana(ahora), usuarioID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (Colaborador, error) {
		var c Colaborador
		err := f.Scan(&c.ID, &c.Nombre, &c.Email, &c.Documento, &c.Cargo, &c.Area, &c.Activo, &c.XP,
			&c.Racha, &c.UltimaPractica, &c.LeccionesCompletadas, &c.TotalLecciones,
			&c.PromedioEvaluaciones, &c.EvaluacionesAprobadas, &c.EvaluacionesPresentadas,
			&c.XPSemana, &c.Creado)
		c.Racha = juego.RachaActual(c.Racha, c.UltimaPractica, ahora)
		if c.TotalLecciones > 0 {
			c.Avance = c.LeccionesCompletadas * 100 / c.TotalLecciones
		}
		return c, err
	})
}

func (s *Servidor) listarColaboradores(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	cs, err := s.metricas(r.Context(), ses.EmpresaID, "")
	if err != nil {
		return err
	}
	if cs == nil {
		cs = []Colaborador{}
	}
	su, err := s.suscripcion(r.Context(), ses.EmpresaID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]any{
		"colaboradores":    cs,
		"activos":          su.Usados,
		"maxColaboradores": su.Plan.MaxColaboradores,
	})
	return nil
}

type datosColaborador struct {
	Nombre    string `json:"nombre"`
	Documento string `json:"documento"`
	Email     string `json:"email"`
	Cargo     string `json:"cargo"`
	Area      string `json:"area"`
	Clave     string `json:"clave"`
	Activo    *bool  `json:"activo"`
}

func (d *datosColaborador) validar() (email *string, err error) {
	d.Nombre = strings.TrimSpace(d.Nombre)
	d.Documento = strings.TrimSpace(d.Documento)
	d.Cargo = strings.TrimSpace(d.Cargo)
	d.Area = strings.TrimSpace(d.Area)
	if d.Nombre == "" {
		return nil, invalido("Escribe el nombre del colaborador")
	}
	if d.Documento == "" {
		return nil, invalido("Escribe el número de documento: con él entra a la app")
	}
	for _, c := range d.Documento {
		if (c < '0' || c > '9') && (c < 'A' || c > 'Z') && (c < 'a' || c > 'z') {
			return nil, invalido("El documento solo puede tener letras y números")
		}
	}
	if strings.TrimSpace(d.Email) != "" {
		e, err := validarEmail(d.Email)
		if err != nil {
			return nil, err
		}
		email = &e
	}
	return email, nil
}

// cupoDisponible revisa que el plan permita un colaborador activo más.
func (s *Servidor) cupoDisponible(ctx context.Context, empresaID string) error {
	su, err := s.suscripcion(ctx, empresaID)
	if err != nil {
		return err
	}
	if !su.Vigente {
		return fallo(http.StatusPaymentRequired, "La suscripción venció. Renuévala para agregar colaboradores.")
	}
	if su.Usados >= su.Plan.MaxColaboradores {
		return fallo(http.StatusConflict, fmt.Sprintf(
			"Ya tienes %d de %d colaboradores activos del plan %s. Cambia de plan o desactiva a alguien.",
			su.Usados, su.Plan.MaxColaboradores, su.Plan.Nombre))
	}
	return nil
}

func (s *Servidor) crearColaborador(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	var d datosColaborador
	if err := leer(r, &d); err != nil {
		return err
	}
	email, err := d.validar()
	if err != nil {
		return err
	}
	clave := d.Clave
	generada := clave == ""
	if generada {
		clave = auth.ClaveTemporal()
	} else if err := validarClave(clave); err != nil {
		return err
	}
	if err := s.cupoDisponible(ctx, ses.EmpresaID); err != nil {
		return err
	}
	hash, err := auth.HashClave(clave)
	if err != nil {
		return err
	}
	var id string
	err = s.db.QueryRow(ctx, `insert into usuarios (empresa_id, rol, nombre, documento, email, cargo, area, clave_hash, clave_provisional)
		values ($1, 'colaborador', $2, $3, $4, $5, $6, $7, true) returning id`,
		ses.EmpresaID, d.Nombre, d.Documento, email, d.Cargo, d.Area, hash).Scan(&id)
	if err != nil {
		return err
	}
	cs, err := s.metricas(ctx, ses.EmpresaID, id)
	if err != nil {
		return err
	}
	res := map[string]any{"colaborador": cs[0]}
	if generada {
		res["claveTemporal"] = clave
	}
	responder(w, http.StatusCreated, res)
	return nil
}

func (s *Servidor) colaboradorDeEmpresa(ctx context.Context, empresaID, id string) (Colaborador, error) {
	cs, err := s.metricas(ctx, empresaID, id)
	if err != nil {
		return Colaborador{}, err
	}
	if len(cs) == 0 {
		return Colaborador{}, noEncontrado("El colaborador")
	}
	return cs[0], nil
}

// Detalle del colaborador para el administrador.
type DetalleColaborador struct {
	Colaborador
	Temas     []AvanceTema      `json:"temas"`
	Intentos  []IntentoResumen  `json:"intentos"`
	Practicas []PracticaResumen `json:"practicas"`
}

type AvanceTema struct {
	ID          string `json:"id"`
	Titulo      string `json:"titulo"`
	Completadas int    `json:"completadas"`
	Total       int    `json:"total"`
}

type IntentoResumen struct {
	ID           string     `json:"id"`
	Evaluacion   string     `json:"evaluacion"`
	EvaluacionID string     `json:"evaluacionId"`
	Puntaje      *int       `json:"puntaje"`
	Aprobado     *bool      `json:"aprobado"`
	Aciertos     *int       `json:"aciertos"`
	Total        int        `json:"total"`
	Inicio       time.Time  `json:"inicio"`
	Fin          *time.Time `json:"fin"`
}

type PracticaResumen struct {
	Leccion  string    `json:"leccion"`
	Tema     string    `json:"tema"`
	Aciertos int       `json:"aciertos"`
	Total    int       `json:"total"`
	XP       int       `json:"xp"`
	Fecha    time.Time `json:"fecha"`
}

func (s *Servidor) avancePorTema(ctx context.Context, empresaID, usuarioID string) ([]AvanceTema, error) {
	filas, err := s.db.Query(ctx, `select t.id, t.titulo,
			(count(distinct p.leccion_id))::int, (count(distinct l.id))::int
		from temas t
		join lecciones l on l.tema_id = t.id
		left join practicas p on p.leccion_id = l.id and p.usuario_id = $2
		where t.empresa_id = $1 and t.publicado
		group by t.id, t.titulo, t.orden order by t.orden, t.creado`, empresaID, usuarioID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (AvanceTema, error) {
		var a AvanceTema
		return a, f.Scan(&a.ID, &a.Titulo, &a.Completadas, &a.Total)
	})
}

func (s *Servidor) intentosDe(ctx context.Context, usuarioID string) ([]IntentoResumen, error) {
	filas, err := s.db.Query(ctx, `select i.id, e.titulo, e.id, i.puntaje, i.aprobado, i.aciertos, i.total, i.inicio, i.fin
		from intentos i join evaluaciones e on e.id = i.evaluacion_id
		where i.usuario_id = $1 order by i.inicio desc`, usuarioID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (IntentoResumen, error) {
		var i IntentoResumen
		return i, f.Scan(&i.ID, &i.Evaluacion, &i.EvaluacionID, &i.Puntaje, &i.Aprobado, &i.Aciertos, &i.Total, &i.Inicio, &i.Fin)
	})
}

func (s *Servidor) verColaborador(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	c, err := s.colaboradorDeEmpresa(ctx, ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	d := DetalleColaborador{Colaborador: c}
	if d.Temas, err = s.avancePorTema(ctx, ses.EmpresaID, c.ID); err != nil {
		return err
	}
	if d.Intentos, err = s.intentosDe(ctx, c.ID); err != nil {
		return err
	}
	filas, err := s.db.Query(ctx, `select l.titulo, t.titulo, p.aciertos, p.total, p.xp, p.fecha
		from practicas p join lecciones l on l.id = p.leccion_id join temas t on t.id = l.tema_id
		where p.usuario_id = $1 order by p.fecha desc limit 30`, c.ID)
	if err != nil {
		return err
	}
	d.Practicas, err = pgx.CollectRows(filas, func(f pgx.CollectableRow) (PracticaResumen, error) {
		var p PracticaResumen
		return p, f.Scan(&p.Leccion, &p.Tema, &p.Aciertos, &p.Total, &p.XP, &p.Fecha)
	})
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, d)
	return nil
}

func (s *Servidor) editarColaborador(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	actual, err := s.colaboradorDeEmpresa(ctx, ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	var d datosColaborador
	if err := leer(r, &d); err != nil {
		return err
	}
	email, err := d.validar()
	if err != nil {
		return err
	}
	activo := actual.Activo
	if d.Activo != nil {
		activo = *d.Activo
	}
	if activo && !actual.Activo {
		if err := s.cupoDisponible(ctx, ses.EmpresaID); err != nil {
			return err
		}
	}
	_, err = s.db.Exec(ctx, `update usuarios set nombre = $1, documento = $2, email = $3, cargo = $4,
		area = $5, activo = $6 where id = $7 and empresa_id = $8`,
		d.Nombre, d.Documento, email, d.Cargo, d.Area, activo, actual.ID, ses.EmpresaID)
	if err != nil {
		return err
	}
	c, err := s.colaboradorDeEmpresa(ctx, ses.EmpresaID, actual.ID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, c)
	return nil
}

func (s *Servidor) eliminarColaborador(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	tag, err := s.db.Exec(r.Context(), `delete from usuarios where id::text = $1 and empresa_id = $2
		and rol = 'colaborador'`, r.PathValue("id"), ses.EmpresaID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("El colaborador")
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

// restablecerClave genera una clave temporal nueva para el colaborador.
func (s *Servidor) restablecerClave(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	clave := auth.ClaveTemporal()
	hash, err := auth.HashClave(clave)
	if err != nil {
		return err
	}
	tag, err := s.db.Exec(r.Context(), `update usuarios set clave_hash = $1, clave_provisional = true where id::text = $2
		and empresa_id = $3 and rol = 'colaborador'`, hash, r.PathValue("id"), ses.EmpresaID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("El colaborador")
	}
	responder(w, http.StatusOK, map[string]string{"claveTemporal": clave})
	return nil
}
