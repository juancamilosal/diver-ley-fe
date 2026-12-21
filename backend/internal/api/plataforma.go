package api

// Panel de la plataforma: el dueño de Diver_Ley ve y administra todas las
// empresas, sus administradores, sus colaboradores, sus suscripciones y los
// pagos. Es lo único de la API que no se filtra por empresa_id de la sesión.

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
)

// RolPlataforma va en el token del administrador de la plataforma.
const RolPlataforma = "plataforma"

// AsegurarAdminPlataforma crea el administrador de la plataforma, o le pone
// la clave dada si ya existe. Se llama al arrancar con PLATAFORMA_CORREO y
// PLATAFORMA_CLAVE; así la clave nunca va en el repositorio.
func (s *Servidor) AsegurarAdminPlataforma(ctx context.Context, correo, clave string) error {
	email, err := validarEmail(correo)
	if err != nil {
		return fmt.Errorf("PLATAFORMA_CORREO: %w", err)
	}
	if err := validarClave(clave); err != nil {
		return fmt.Errorf("PLATAFORMA_CLAVE: %w", err)
	}
	var id, hash string
	err = s.db.QueryRow(ctx, `select id, clave_hash from administradores_plataforma where lower(email) = $1`, email).Scan(&id, &hash)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		nuevo, err := auth.HashClave(clave)
		if err != nil {
			return err
		}
		if _, err := s.db.Exec(ctx, `insert into administradores_plataforma (email, clave_hash) values ($1, $2)`, email, nuevo); err != nil {
			return err
		}
		slog.Info("administrador de la plataforma creado", "correo", email)
	case err != nil:
		return err
	case !auth.ClaveCorrecta(hash, clave):
		nuevo, err := auth.HashClave(clave)
		if err != nil {
			return err
		}
		if _, err := s.db.Exec(ctx, `update administradores_plataforma set clave_hash = $1 where id = $2`, nuevo, id); err != nil {
			return err
		}
		slog.Info("clave del administrador de la plataforma actualizada", "correo", email)
	}
	return nil
}

type AdminPlataforma struct {
	ID     string `json:"id"`
	Rol    string `json:"rol"`
	Nombre string `json:"nombre"`
	Email  string `json:"email"`
}

// ingresarPlataforma se usa desde /auth/ingresar cuando el correo no es de
// ningún usuario de una empresa.
func (s *Servidor) ingresarPlataforma(w http.ResponseWriter, r *http.Request, email, clave string) error {
	var a AdminPlataforma
	var hash string
	err := s.db.QueryRow(r.Context(), `select id, nombre, email, clave_hash from administradores_plataforma
		where lower(email) = lower($1)`, email).Scan(&a.ID, &a.Nombre, &a.Email, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return errCredenciales
	}
	if err != nil {
		return err
	}
	if !auth.ClaveCorrecta(hash, clave) {
		return errCredenciales
	}
	token, err := s.firmador.Emitir(a.ID, "", RolPlataforma, s.ahora())
	if err != nil {
		return err
	}
	s.ponerCookie(w, token)
	a.Rol = RolPlataforma
	responder(w, http.StatusOK, map[string]any{"token": token, "usuario": a})
	return nil
}

// soloPlataforma exige un token de administrador de la plataforma que siga existiendo.
// Los tokens de las empresas no sirven aquí, y estos no sirven en /admin ni en /app
// (esas rutas buscan el usuario en la tabla usuarios).
func (s *Servidor) soloPlataforma(h manejador) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		err := func() error {
			ses, err := s.firmador.Validar(tokenDe(r))
			if err != nil {
				return fallo(http.StatusUnauthorized, "Tu sesión terminó. Ingresa de nuevo.")
			}
			if ses.Rol != RolPlataforma {
				return fallo(http.StatusForbidden, "Esta sección es solo para el administrador de DiverLey")
			}
			var existe bool
			if err := s.db.QueryRow(r.Context(), `select exists(select 1 from administradores_plataforma where id = $1)`,
				ses.UsuarioID).Scan(&existe); err != nil || !existe {
				return fallo(http.StatusUnauthorized, "Tu sesión terminó. Ingresa de nuevo.")
			}
			return h(w, r, ses)
		}()
		if err != nil {
			responderError(w, r, err)
		}
	})
}

func (s *Servidor) rutasPlataforma(m *http.ServeMux) {
	p := func(patron string, h manejador) { m.Handle(patron, s.soloPlataforma(h)) }
	p("GET /api/plataforma/yo", s.plataformaYo)
	p("GET /api/plataforma/resumen", s.plataformaResumen)
	p("GET /api/plataforma/empresas", s.plataformaEmpresas)
	p("POST /api/plataforma/empresas", s.plataformaCrearEmpresa)
	p("GET /api/plataforma/empresas/{id}", s.plataformaEmpresa)
	p("PUT /api/plataforma/empresas/{id}", s.plataformaEditarEmpresa)
	p("DELETE /api/plataforma/empresas/{id}", s.plataformaEliminarEmpresa)
	p("PUT /api/plataforma/empresas/{id}/suscripcion", s.plataformaSuscripcion)
	p("POST /api/plataforma/empresas/{id}/usuarios", s.plataformaCrearUsuario)
	p("GET /api/plataforma/usuarios", s.plataformaUsuarios)
	p("PUT /api/plataforma/usuarios/{id}", s.plataformaEditarUsuario)
	p("DELETE /api/plataforma/usuarios/{id}", s.plataformaEliminarUsuario)
	p("POST /api/plataforma/usuarios/{id}/clave", s.plataformaClave)
	p("GET /api/plataforma/pagos", s.plataformaPagos)
	p("GET /api/plataforma/pagos/{id}/cuenta-cobro", s.cuentaDeCobroPlataforma)
}

func (s *Servidor) plataformaYo(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	a := AdminPlataforma{ID: ses.UsuarioID, Rol: RolPlataforma}
	if err := s.db.QueryRow(r.Context(), `select nombre, email from administradores_plataforma where id = $1`,
		ses.UsuarioID).Scan(&a.Nombre, &a.Email); err != nil {
		return err
	}
	responder(w, http.StatusOK, a)
	return nil
}

// ---------------------------------------------------------------------------
// Empresas

// EmpresaPlataforma es una fila del listado de empresas.
type EmpresaPlataforma struct {
	Empresa
	PlanID           string     `json:"planId"`
	Plan             string     `json:"plan"`
	MaxColaboradores int        `json:"maxColaboradores"`
	Estado           string     `json:"estado"`
	Periodo          string     `json:"periodo"`
	Fin              time.Time  `json:"fin"`
	Vigente          bool       `json:"vigente"`
	DiasRestantes    int        `json:"diasRestantes"`
	Colaboradores    int        `json:"colaboradores"`
	Activos          int        `json:"activos"`
	Admins           int        `json:"admins"`
	AdminNombre      *string    `json:"adminNombre"`
	AdminEmail       *string    `json:"adminEmail"`
	UltimaActividad  *time.Time `json:"ultimaActividad"`
	Pagado           int        `json:"pagado"`
}

func (s *Servidor) empresasPlataforma(ctx context.Context, id string) ([]EmpresaPlataforma, error) {
	filas, err := s.db.Query(ctx, `
		select e.id, e.razon_social, e.nit, e.sector, e.ciudad, e.direccion, e.telefono, e.num_empleados,
			e.codigo, e.creada, su.plan_id, pl.nombre, pl.max_colaboradores, su.estado, su.periodo, su.fin,
			(select count(*) from usuarios u where u.empresa_id = e.id and u.rol = 'colaborador')::int,
			(select count(*) from usuarios u where u.empresa_id = e.id and u.rol = 'colaborador' and u.activo)::int,
			(select count(*) from usuarios u where u.empresa_id = e.id and u.rol = 'admin')::int,
			a.nombre, a.email,
			(select max(p.fecha) from practicas p join usuarios u on u.id = p.usuario_id where u.empresa_id = e.id),
			(select coalesce(sum(valor), 0) from pagos g where g.empresa_id = e.id and g.estado = 'aprobado' and not g.prueba)::int
		from empresas e
		join suscripciones su on su.empresa_id = e.id
		join planes pl on pl.id = su.plan_id
		left join lateral (select nombre, email from usuarios u
			where u.empresa_id = e.id and u.rol = 'admin' order by u.creado limit 1) a on true
		where $1 = '' or e.id::text = $1
		order by e.creada desc`, id)
	if err != nil {
		return nil, err
	}
	ahora := s.ahora()
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (EmpresaPlataforma, error) {
		var e EmpresaPlataforma
		err := f.Scan(&e.ID, &e.RazonSocial, &e.NIT, &e.Sector, &e.Ciudad, &e.Direccion, &e.Telefono,
			&e.NumEmpleados, &e.Codigo, &e.Creada, &e.PlanID, &e.Plan, &e.MaxColaboradores, &e.Estado,
			&e.Periodo, &e.Fin, &e.Colaboradores, &e.Activos, &e.Admins, &e.AdminNombre, &e.AdminEmail,
			&e.UltimaActividad, &e.Pagado)
		e.Vigente = ahora.Before(e.Fin)
		if e.Vigente {
			e.DiasRestantes = int(e.Fin.Sub(ahora).Hours()/24) + 1
		}
		return e, err
	})
}

func (s *Servidor) plataformaEmpresas(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	es, err := s.empresasPlataforma(r.Context(), "")
	if err != nil {
		return err
	}
	if es == nil {
		es = []EmpresaPlataforma{}
	}
	responder(w, http.StatusOK, es)
	return nil
}

type UsuarioPlataforma struct {
	ID             string     `json:"id"`
	EmpresaID      string     `json:"empresaId"`
	Empresa        string     `json:"empresa"`
	Rol            string     `json:"rol"`
	Nombre         string     `json:"nombre"`
	Email          *string    `json:"email"`
	Documento      *string    `json:"documento"`
	Cargo          string     `json:"cargo"`
	Area           string     `json:"area"`
	Activo         bool       `json:"activo"`
	XP             int        `json:"xp"`
	UltimaPractica *time.Time `json:"ultimaPractica"`
	Creado         time.Time  `json:"creado"`
}

func (s *Servidor) plataformaEmpresa(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ctx := r.Context()
	id := r.PathValue("id")
	es, err := s.empresasPlataforma(ctx, id)
	if err != nil {
		return err
	}
	if len(es) == 0 {
		return noEncontrado("La empresa")
	}
	su, err := s.suscripcion(ctx, id)
	if err != nil {
		return err
	}
	cs, err := s.metricas(ctx, id, "")
	if err != nil {
		return err
	}
	if cs == nil {
		cs = []Colaborador{}
	}
	admins, err := s.usuariosPlataforma(ctx, id, "admin", "")
	if err != nil {
		return err
	}
	var temas, lecciones, evaluaciones int
	if err := s.db.QueryRow(ctx, `select
			(select count(*) from temas where empresa_id = $1)::int,
			(select count(*) from lecciones l join temas t on t.id = l.tema_id where t.empresa_id = $1)::int,
			(select count(*) from evaluaciones where empresa_id = $1)::int`, id).Scan(&temas, &lecciones, &evaluaciones); err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]any{
		"empresa":         es[0],
		"suscripcion":     su,
		"administradores": admins,
		"colaboradores":   cs,
		"contenido":       map[string]int{"temas": temas, "lecciones": lecciones, "evaluaciones": evaluaciones},
	})
	return nil
}

// usuariosPlataforma busca usuarios de una empresa o de todas.
func (s *Servidor) usuariosPlataforma(ctx context.Context, empresaID, rol, buscar string) ([]UsuarioPlataforma, error) {
	filas, err := s.db.Query(ctx, `select u.id, u.empresa_id, e.razon_social, u.rol, u.nombre, u.email, u.documento,
			u.cargo, u.area, u.activo, u.xp, u.ultima_practica, u.creado
		from usuarios u join empresas e on e.id = u.empresa_id
		where ($1 = '' or u.empresa_id::text = $1) and ($2 = '' or u.rol = $2)
			and ($3 = '' or u.nombre ilike '%' || $3 || '%' or u.email ilike '%' || $3 || '%'
				or u.documento ilike '%' || $3 || '%' or e.razon_social ilike '%' || $3 || '%')
		order by e.razon_social, u.rol, u.nombre
		limit 500`, empresaID, rol, buscar)
	if err != nil {
		return nil, err
	}
	us, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (UsuarioPlataforma, error) {
		var u UsuarioPlataforma
		err := f.Scan(&u.ID, &u.EmpresaID, &u.Empresa, &u.Rol, &u.Nombre, &u.Email, &u.Documento,
			&u.Cargo, &u.Area, &u.Activo, &u.XP, &u.UltimaPractica, &u.Creado)
		return u, err
	})
	if us == nil {
		us = []UsuarioPlataforma{}
	}
	return us, err
}

func (s *Servidor) plataformaUsuarios(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	rol := r.URL.Query().Get("rol")
	if rol != "admin" && rol != "colaborador" {
		rol = ""
	}
	us, err := s.usuariosPlataforma(r.Context(), "", rol, strings.TrimSpace(r.URL.Query().Get("q")))
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, us)
	return nil
}

// datosSuscripcion: lo que el dueño de la plataforma pone a mano.
type datosSuscripcion struct {
	PlanID  string `json:"planId"`
	Estado  string `json:"estado"`
	Periodo string `json:"periodo"`
	// Fin: aaaa-mm-dd. La suscripción vence al terminar ese día (hora de Bogotá).
	Fin  string `json:"fin"`
	Pago *struct {
		Valor      int    `json:"valor"`
		Referencia string `json:"referencia"`
	} `json:"pago"`
}

var bogota = time.FixedZone("Bogotá", -5*60*60)

func (d *datosSuscripcion) validar(ctx context.Context, s *Servidor) (Plan, time.Time, error) {
	plan, err := s.plan(ctx, d.PlanID)
	if err != nil {
		return plan, time.Time{}, err
	}
	if d.Estado != "prueba" && d.Estado != "activa" && d.Estado != "cancelada" {
		return plan, time.Time{}, invalido("Elige un estado válido")
	}
	if d.Periodo != "anual" {
		d.Periodo = "mensual"
	}
	dia, err := time.ParseInLocation("2006-01-02", d.Fin, bogota)
	if err != nil {
		return plan, time.Time{}, invalido("Escribe la fecha de vencimiento")
	}
	if d.Pago != nil && d.Pago.Valor <= 0 {
		return plan, time.Time{}, invalido("El valor del pago debe ser mayor que cero")
	}
	return plan, dia.AddDate(0, 0, 1), nil
}

type datosUsuarioPlataforma struct {
	datosColaborador
	Rol string `json:"rol"`
}

// validar: los administradores entran con correo; los colaboradores con documento.
func (d *datosUsuarioPlataforma) validar() (email, documento *string, err error) {
	if d.Rol != "admin" && d.Rol != "colaborador" {
		return nil, nil, invalido("Elige si es administrador o colaborador")
	}
	if d.Rol == "colaborador" {
		email, err = d.datosColaborador.validar()
		doc := d.Documento
		return email, &doc, err
	}
	d.Nombre = strings.TrimSpace(d.Nombre)
	d.Cargo = strings.TrimSpace(d.Cargo)
	d.Area = strings.TrimSpace(d.Area)
	d.Documento = strings.TrimSpace(d.Documento)
	if d.Nombre == "" {
		return nil, nil, invalido("Escribe el nombre del administrador")
	}
	e, err := validarEmail(d.Email)
	if err != nil {
		return nil, nil, invalido("El administrador necesita un correo válido: con él ingresa")
	}
	if d.Documento != "" {
		documento = &d.Documento
	}
	return &e, documento, nil
}

func (s *Servidor) plataformaCrearEmpresa(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ctx := r.Context()
	var p struct {
		Empresa     datosEmpresa           `json:"empresa"`
		Suscripcion datosSuscripcion       `json:"suscripcion"`
		Admin       datosUsuarioPlataforma `json:"admin"`
	}
	if err := leer(r, &p); err != nil {
		return err
	}
	if err := p.Empresa.validar(); err != nil {
		return err
	}
	plan, fin, err := p.Suscripcion.validar(ctx, s)
	if err != nil {
		return err
	}
	p.Admin.Rol = "admin"
	email, documento, err := p.Admin.validar()
	if err != nil {
		return err
	}
	clave, generada, err := claveNueva(p.Admin.Clave)
	if err != nil {
		return err
	}
	hash, err := auth.HashClave(clave)
	if err != nil {
		return err
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	empresaID, err := insertarEmpresa(ctx, tx, p.Empresa)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `insert into suscripciones (empresa_id, plan_id, estado, periodo, inicio, fin)
		values ($1, $2, $3, $4, $5, $6)`, empresaID, plan.ID, p.Suscripcion.Estado, p.Suscripcion.Periodo, s.ahora(), fin); err != nil {
		return err
	}
	if err := insertarPagoManual(ctx, tx, empresaID, plan.ID, &p.Suscripcion, s.sitioPruebas); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `insert into usuarios (empresa_id, rol, nombre, email, documento, cargo, area, clave_hash, clave_provisional)
		values ($1, 'admin', $2, $3, $4, $5, $6, $7, true)`,
		empresaID, p.Admin.Nombre, email, documento, p.Admin.Cargo, p.Admin.Area, hash); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	es, err := s.empresasPlataforma(ctx, empresaID)
	if err != nil {
		return err
	}
	res := map[string]any{"empresa": es[0]}
	if generada {
		res["claveTemporal"] = clave
	}
	responder(w, http.StatusCreated, res)
	return nil
}

// insertarEmpresa crea la empresa con un código de ingreso nuevo.
func insertarEmpresa(ctx context.Context, tx pgx.Tx, e datosEmpresa) (string, error) {
	var codigo string
	// El código es aleatorio; si choca con otro se intenta de nuevo.
	for intento := 0; ; intento++ {
		codigo = auth.CodigoEmpresa()
		var existe bool
		if err := tx.QueryRow(ctx, `select exists(select 1 from empresas where codigo = $1)`, codigo).Scan(&existe); err != nil {
			return "", err
		}
		if !existe || intento > 5 {
			break
		}
	}
	var id string
	err := tx.QueryRow(ctx, `insert into empresas (razon_social, nit, sector, ciudad, direccion, telefono, num_empleados, codigo)
		values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
		e.RazonSocial, e.NIT, e.Sector, e.Ciudad, e.Direccion, e.Telefono, e.NumEmpleados, codigo).Scan(&id)
	return id, err
}

// insertarPagoManual registra un pago recibido por fuera de la pasarela. En el
// servicio de pruebas queda marcado como de prueba.
func insertarPagoManual(ctx context.Context, tx pgx.Tx, empresaID, planID string, d *datosSuscripcion, prueba bool) error {
	if d.Pago == nil {
		return nil
	}
	ref := strings.TrimSpace(d.Pago.Referencia)
	if ref == "" {
		ref = "Registrado por el administrador de la plataforma"
	}
	_, err := tx.Exec(ctx, `insert into pagos (empresa_id, plan_id, periodo, valor, estado, proveedor, referencia, prueba)
		values ($1, $2, $3, $4, 'aprobado', 'manual', $5, $6)`, empresaID, planID, d.Periodo, d.Pago.Valor, ref, prueba)
	return err
}

// claveNueva usa la clave dada o genera una temporal.
func claveNueva(dada string) (clave string, generada bool, err error) {
	if dada == "" {
		return auth.ClaveTemporal(), true, nil
	}
	return dada, false, validarClave(dada)
}

func (s *Servidor) plataformaEditarEmpresa(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	var d datosEmpresa
	if err := leer(r, &d); err != nil {
		return err
	}
	if err := d.validar(); err != nil {
		return err
	}
	tag, err := s.db.Exec(r.Context(), `update empresas set razon_social = $1, nit = $2, sector = $3,
		ciudad = $4, direccion = $5, telefono = $6, num_empleados = $7 where id = $8`,
		d.RazonSocial, d.NIT, d.Sector, d.Ciudad, d.Direccion, d.Telefono, d.NumEmpleados, r.PathValue("id"))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("La empresa")
	}
	return s.plataformaEmpresa(w, r, ses)
}

// plataformaEliminarEmpresa borra la empresa con todo lo suyo (usuarios,
// temas, evaluaciones, resultados y pagos).
func (s *Servidor) plataformaEliminarEmpresa(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	tag, err := s.db.Exec(r.Context(), `delete from empresas where id = $1`, r.PathValue("id"))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("La empresa")
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

func (s *Servidor) plataformaSuscripcion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	id := r.PathValue("id")
	var d datosSuscripcion
	if err := leer(r, &d); err != nil {
		return err
	}
	plan, fin, err := d.validar(ctx, s)
	if err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	tag, err := tx.Exec(ctx, `update suscripciones set plan_id = $1, estado = $2, periodo = $3, fin = $4,
		actualizada = now() where empresa_id = $5`, plan.ID, d.Estado, d.Periodo, fin, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("La empresa")
	}
	if err := insertarPagoManual(ctx, tx, id, plan.ID, &d, s.sitioPruebas); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	return s.plataformaEmpresa(w, r, ses)
}

// ---------------------------------------------------------------------------
// Usuarios de las empresas

func (s *Servidor) plataformaCrearUsuario(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ctx := r.Context()
	empresaID := r.PathValue("id")
	var d datosUsuarioPlataforma
	if err := leer(r, &d); err != nil {
		return err
	}
	email, documento, err := d.validar()
	if err != nil {
		return err
	}
	clave, generada, err := claveNueva(d.Clave)
	if err != nil {
		return err
	}
	var existe bool
	if err := s.db.QueryRow(ctx, `select exists(select 1 from empresas where id = $1)`, empresaID).Scan(&existe); err != nil || !existe {
		return noEncontrado("La empresa")
	}
	hash, err := auth.HashClave(clave)
	if err != nil {
		return err
	}
	var id string
	if err := s.db.QueryRow(ctx, `insert into usuarios (empresa_id, rol, nombre, email, documento, cargo, area, clave_hash, clave_provisional)
		values ($1, $2, $3, $4, $5, $6, $7, $8, true) returning id`,
		empresaID, d.Rol, d.Nombre, email, documento, d.Cargo, d.Area, hash).Scan(&id); err != nil {
		return err
	}
	res := map[string]any{"id": id}
	if generada {
		res["claveTemporal"] = clave
	}
	responder(w, http.StatusCreated, res)
	return nil
}

// otroAdminActivo dice si la empresa del usuario tiene otro administrador activo.
func (s *Servidor) otroAdminActivo(ctx context.Context, usuarioID string) (bool, error) {
	var hay bool
	err := s.db.QueryRow(ctx, `select exists(select 1 from usuarios o join usuarios u on u.empresa_id = o.empresa_id
		where u.id = $1 and o.id <> u.id and o.rol = 'admin' and o.activo)`, usuarioID).Scan(&hay)
	return hay, err
}

func (s *Servidor) plataformaEditarUsuario(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ctx := r.Context()
	id := r.PathValue("id")
	var d datosUsuarioPlataforma
	if err := leer(r, &d); err != nil {
		return err
	}
	var rolActual string
	if err := s.db.QueryRow(ctx, `select rol from usuarios where id = $1`, id).Scan(&rolActual); err != nil {
		return noEncontrado("El usuario")
	}
	if d.Rol == "" {
		d.Rol = rolActual
	}
	email, documento, err := d.validar()
	if err != nil {
		return err
	}
	activo := d.Activo == nil || *d.Activo
	if rolActual == "admin" && (d.Rol != "admin" || !activo) {
		hay, err := s.otroAdminActivo(ctx, id)
		if err != nil {
			return err
		}
		if !hay {
			return invalido("Es el único administrador activo de la empresa. Crea otro antes de cambiarlo.")
		}
	}
	if _, err := s.db.Exec(ctx, `update usuarios set rol = $1, nombre = $2, email = $3, documento = $4,
		cargo = $5, area = $6, activo = $7 where id = $8`,
		d.Rol, d.Nombre, email, documento, d.Cargo, d.Area, activo, id); err != nil {
		return err
	}
	if d.Clave != "" {
		if err := validarClave(d.Clave); err != nil {
			return err
		}
		hash, err := auth.HashClave(d.Clave)
		if err != nil {
			return err
		}
		if _, err := s.db.Exec(ctx, `update usuarios set clave_hash = $1, clave_provisional = true where id = $2`, hash, id); err != nil {
			return err
		}
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

func (s *Servidor) plataformaEliminarUsuario(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ctx := r.Context()
	id := r.PathValue("id")
	var rol string
	if err := s.db.QueryRow(ctx, `select rol from usuarios where id = $1`, id).Scan(&rol); err != nil {
		return noEncontrado("El usuario")
	}
	if rol == "admin" {
		hay, err := s.otroAdminActivo(ctx, id)
		if err != nil {
			return err
		}
		if !hay {
			return invalido("Es el único administrador activo de la empresa. Crea otro antes de eliminarlo, o elimina la empresa.")
		}
	}
	if _, err := s.db.Exec(ctx, `delete from usuarios where id = $1`, id); err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

// plataformaClave pone la clave dada o genera una temporal.
func (s *Servidor) plataformaClave(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	var p struct {
		Clave string `json:"clave"`
	}
	if err := leer(r, &p); err != nil {
		return err
	}
	clave, generada, err := claveNueva(p.Clave)
	if err != nil {
		return err
	}
	hash, err := auth.HashClave(clave)
	if err != nil {
		return err
	}
	tag, err := s.db.Exec(r.Context(), `update usuarios set clave_hash = $1, clave_provisional = true where id = $2`, hash, r.PathValue("id"))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("El usuario")
	}
	res := map[string]any{"ok": true}
	if generada {
		res["claveTemporal"] = clave
	}
	responder(w, http.StatusOK, res)
	return nil
}

// ---------------------------------------------------------------------------
// Pagos y resumen

type PagoPlataforma struct {
	Pago
	EmpresaID string `json:"empresaId"`
	Empresa   string `json:"empresa"`
}

func (s *Servidor) pagosPlataforma(ctx context.Context, limite int) ([]PagoPlataforma, error) {
	filas, err := s.db.Query(ctx, `select `+columnasPago+`, e.id, e.razon_social
		from pagos g join empresas e on e.id = g.empresa_id
		order by g.creado desc limit $1`, limite)
	if err != nil {
		return nil, err
	}
	ps, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (PagoPlataforma, error) {
		var p PagoPlataforma
		err := f.Scan(append(p.destinos(), &p.EmpresaID, &p.Empresa)...)
		return p, err
	})
	if ps == nil {
		ps = []PagoPlataforma{}
	}
	return ps, err
}

func (s *Servidor) plataformaPagos(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ps, err := s.pagosPlataforma(r.Context(), 500)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, ps)
	return nil
}

func (s *Servidor) plataformaResumen(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	ctx := r.Context()
	es, err := s.empresasPlataforma(ctx, "")
	if err != nil {
		return err
	}
	ahora := s.ahora()
	inicioMes := time.Date(ahora.In(bogota).Year(), ahora.In(bogota).Month(), 1, 0, 0, 0, 0, bogota)
	res := struct {
		Empresas       int                 `json:"empresas"`
		EnPrueba       int                 `json:"enPrueba"`
		Activas        int                 `json:"activas"`
		Canceladas     int                 `json:"canceladas"`
		Vencidas       int                 `json:"vencidas"`
		PorVencer      int                 `json:"porVencer"`
		Colaboradores  int                 `json:"colaboradores"`
		Activos        int                 `json:"colaboradoresActivos"`
		Admins         int                 `json:"administradores"`
		Recurrente     int                 `json:"ingresoMensual"`
		IngresosMes    int                 `json:"ingresosMes"`
		IngresosTotal  int                 `json:"ingresosTotal"`
		Practicas7     int                 `json:"practicasSemana"`
		ProximasVencer []EmpresaPlataforma `json:"proximasVencer"`
		Recientes      []EmpresaPlataforma `json:"recientes"`
		UltimosPagos   []PagoPlataforma    `json:"ultimosPagos"`
	}{ProximasVencer: []EmpresaPlataforma{}, Recientes: []EmpresaPlataforma{}}
	planes, err := s.planes(ctx)
	if err != nil {
		return err
	}
	precio := map[string]Plan{}
	for _, p := range planes {
		precio[p.ID] = p
	}
	for _, e := range es {
		res.Empresas++
		res.Colaboradores += e.Colaboradores
		res.Activos += e.Activos
		res.Admins += e.Admins
		switch {
		case !e.Vigente:
			res.Vencidas++
		case e.Estado == "prueba":
			res.EnPrueba++
		case e.Estado == "cancelada":
			res.Canceladas++
		default:
			res.Activas++
			if e.Periodo == "anual" {
				res.Recurrente += precio[e.PlanID].PrecioAnual / 12
			} else {
				res.Recurrente += precio[e.PlanID].PrecioMensual
			}
		}
		if e.Vigente && e.DiasRestantes <= 15 {
			res.PorVencer++
			res.ProximasVencer = append(res.ProximasVencer, e)
		}
		if len(res.Recientes) < 5 {
			res.Recientes = append(res.Recientes, e)
		}
	}
	// Las más urgentes primero.
	for i := 1; i < len(res.ProximasVencer); i++ {
		for j := i; j > 0 && res.ProximasVencer[j].Fin.Before(res.ProximasVencer[j-1].Fin); j-- {
			res.ProximasVencer[j], res.ProximasVencer[j-1] = res.ProximasVencer[j-1], res.ProximasVencer[j]
		}
	}
	if err := s.db.QueryRow(ctx, `select
			coalesce(sum(valor) filter (where creado >= $1), 0)::int,
			coalesce(sum(valor), 0)::int
		from pagos where estado = 'aprobado' and not prueba`, inicioMes).Scan(&res.IngresosMes, &res.IngresosTotal); err != nil {
		return err
	}
	if err := s.db.QueryRow(ctx, `select count(*)::int from practicas where fecha >= $1`,
		ahora.AddDate(0, 0, -7)).Scan(&res.Practicas7); err != nil {
		return err
	}
	if res.UltimosPagos, err = s.pagosPlataforma(ctx, 6); err != nil {
		return err
	}
	responder(w, http.StatusOK, res)
	return nil
}
