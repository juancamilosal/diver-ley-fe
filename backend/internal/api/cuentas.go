package api

import (
	"context"
	"errors"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
)

// DiasPrueba que tiene una empresa nueva antes de pagar.
const DiasPrueba = 14

type Plan struct {
	ID               string `json:"id"`
	Nombre           string `json:"nombre"`
	Descripcion      string `json:"descripcion"`
	MaxColaboradores int    `json:"maxColaboradores"`
	PrecioMensual    int    `json:"precioMensual"`
	PrecioAnual      int    `json:"precioAnual"`
}

// precioAnual: se pagan 10 meses y se usan 12.
func precioAnual(mensual int) int { return mensual * 10 }

func valorPeriodo(p Plan, periodo string) int {
	if periodo == "anual" {
		return p.PrecioAnual
	}
	return p.PrecioMensual
}

func (s *Servidor) planes(ctx context.Context) ([]Plan, error) {
	filas, err := s.db.Query(ctx, `select id, nombre, descripcion, max_colaboradores, precio_mensual
		from planes order by orden`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(filas, func(f pgx.CollectableRow) (Plan, error) {
		var p Plan
		err := f.Scan(&p.ID, &p.Nombre, &p.Descripcion, &p.MaxColaboradores, &p.PrecioMensual)
		p.PrecioAnual = precioAnual(p.PrecioMensual)
		return p, err
	})
}

func (s *Servidor) plan(ctx context.Context, id string) (Plan, error) {
	ps, err := s.planes(ctx)
	if err != nil {
		return Plan{}, err
	}
	for _, p := range ps {
		if p.ID == id {
			return p, nil
		}
	}
	return Plan{}, invalido("Elige un plan válido")
}

func (s *Servidor) listarPlanes(w http.ResponseWriter, r *http.Request) {
	ps, err := s.planes(r.Context())
	if err != nil {
		responderError(w, r, err)
		return
	}
	responder(w, http.StatusOK, map[string]any{"planes": ps, "diasPrueba": DiasPrueba})
}

// ---------------------------------------------------------------------------
// Registro de una empresa

type datosEmpresa struct {
	RazonSocial  string `json:"razonSocial"`
	NIT          string `json:"nit"`
	Sector       string `json:"sector"`
	Ciudad       string `json:"ciudad"`
	Direccion    string `json:"direccion"`
	Telefono     string `json:"telefono"`
	NumEmpleados string `json:"numEmpleados"`
}

// El NIT son 9 números, sin dígito de verificación.
var reNIT = regexp.MustCompile(`^[0-9]{9}$`)

func (d *datosEmpresa) validar() error {
	d.RazonSocial = strings.TrimSpace(d.RazonSocial)
	d.NIT = strings.ReplaceAll(strings.TrimSpace(d.NIT), ".", "")
	d.NIT = strings.ReplaceAll(d.NIT, " ", "")
	d.Sector = strings.TrimSpace(d.Sector)
	d.Ciudad = strings.TrimSpace(d.Ciudad)
	d.Direccion = strings.TrimSpace(d.Direccion)
	d.Telefono = strings.TrimSpace(d.Telefono)
	switch {
	case d.RazonSocial == "":
		return invalido("Escribe la razón social de la empresa")
	case !reNIT.MatchString(d.NIT):
		return invalido("El NIT debe tener 9 números, sin dígito de verificación (900123456)")
	case d.Ciudad == "":
		return invalido("Escribe la ciudad de la empresa")
	case d.Telefono == "":
		return invalido("Escribe un teléfono de contacto")
	}
	return nil
}

type datosAdmin struct {
	Nombre string `json:"nombre"`
	Email  string `json:"email"`
	Clave  string `json:"clave"`
	Cargo  string `json:"cargo"`
}

func validarEmail(e string) (string, error) {
	e = strings.ToLower(strings.TrimSpace(e))
	if a, err := mail.ParseAddress(e); err != nil || a.Address != e {
		return "", invalido("El correo no es válido")
	}
	return e, nil
}

func validarClave(c string) error {
	if len(c) < 8 {
		return invalido("La contraseña debe tener al menos 8 caracteres")
	}
	return nil
}

type peticionRegistro struct {
	Empresa    datosEmpresa `json:"empresa"`
	Admin      datosAdmin   `json:"admin"`
	PlanID     string       `json:"planId"`
	Periodo    string       `json:"periodo"`
	PagarAhora bool         `json:"pagarAhora"`
}

func (s *Servidor) registrar(w http.ResponseWriter, r *http.Request) {
	if err := s.registrarEmpresa(w, r); err != nil {
		responderError(w, r, err)
	}
}

func (s *Servidor) registrarEmpresa(w http.ResponseWriter, r *http.Request) error {
	ctx := r.Context()
	var p peticionRegistro
	if err := leer(r, &p); err != nil {
		return err
	}
	if err := p.Empresa.validar(); err != nil {
		return err
	}
	p.Admin.Nombre = strings.TrimSpace(p.Admin.Nombre)
	if p.Admin.Nombre == "" {
		return invalido("Escribe el nombre del administrador")
	}
	email, err := validarEmail(p.Admin.Email)
	if err != nil {
		return err
	}
	if err := validarClave(p.Admin.Clave); err != nil {
		return err
	}
	if p.Periodo != "anual" {
		p.Periodo = "mensual"
	}
	plan, err := s.plan(ctx, p.PlanID)
	if err != nil {
		return err
	}
	hash, err := auth.HashClave(p.Admin.Clave)
	if err != nil {
		return err
	}

	ahora := s.ahora()
	var res resultadoPago
	if p.PagarAhora {
		res, err = s.cobrar(ctx, "", plan, p.Periodo)
		if err != nil {
			return err
		}
		if res.Estado != "aprobado" {
			return fallo(http.StatusPaymentRequired, "El pago no fue aprobado. Revisa el medio de pago e intenta de nuevo.")
		}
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

	estado, fin := "prueba", ahora.AddDate(0, 0, DiasPrueba)
	if p.PagarAhora {
		estado, fin = "activa", finPeriodo(ahora, p.Periodo)
	}
	if _, err := tx.Exec(ctx, `insert into suscripciones (empresa_id, plan_id, estado, periodo, inicio, fin)
		values ($1, $2, $3, $4, $5, $6)`, empresaID, plan.ID, estado, p.Periodo, ahora, fin); err != nil {
		return err
	}
	if p.PagarAhora {
		if _, err := tx.Exec(ctx, `insert into pagos (empresa_id, plan_id, periodo, valor, estado, proveedor, referencia)
			values ($1, $2, $3, $4, $5, $6, $7)`,
			empresaID, plan.ID, p.Periodo, res.Valor, res.Estado, s.pagos.Nombre(), res.Referencia); err != nil {
			return err
		}
	}

	var usuarioID string
	err = tx.QueryRow(ctx, `insert into usuarios (empresa_id, rol, nombre, email, cargo, clave_hash)
		values ($1, 'admin', $2, $3, $4, $5) returning id`,
		empresaID, p.Admin.Nombre, email, strings.TrimSpace(p.Admin.Cargo), hash).Scan(&usuarioID)
	if err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}

	token, err := s.firmador.Emitir(usuarioID, empresaID, auth.RolAdmin, ahora)
	if err != nil {
		return err
	}
	s.ponerCookie(w, token)
	u, err := s.usuarioActual(ctx, usuarioID)
	if err != nil {
		return err
	}
	responder(w, http.StatusCreated, map[string]any{"token": token, "usuario": u})
	return nil
}

func finPeriodo(desde time.Time, periodo string) time.Time {
	if periodo == "anual" {
		return desde.AddDate(1, 0, 0)
	}
	return desde.AddDate(0, 1, 0)
}

type resultadoPago struct {
	Estado     string
	Referencia string
	Valor      int
}

// ---------------------------------------------------------------------------
// Ingreso

// Usuario es lo que la web y la app saben del usuario con sesión.
type Usuario struct {
	ID        string       `json:"id"`
	Rol       string       `json:"rol"`
	Nombre    string       `json:"nombre"`
	Email     *string      `json:"email"`
	Documento *string      `json:"documento"`
	Cargo     string       `json:"cargo"`
	Area      string       `json:"area"`
	Empresa   EmpresaCorta `json:"empresa"`
	// ClaveProvisional: se la puso otra persona; debe crear la suya al ingresar.
	ClaveProvisional bool `json:"claveProvisional"`
}

type EmpresaCorta struct {
	ID          string `json:"id"`
	RazonSocial string `json:"razonSocial"`
	Codigo      string `json:"codigo"`
	// Vigente: la suscripción no ha vencido.
	Vigente bool `json:"vigente"`
}

func (s *Servidor) usuarioActual(ctx context.Context, id string) (Usuario, error) {
	var u Usuario
	var fin *time.Time
	err := s.db.QueryRow(ctx, `select u.id, u.rol, u.nombre, u.email, u.documento, u.cargo, u.area, u.clave_provisional,
			e.id, e.razon_social, e.codigo, s.fin
		from usuarios u
		join empresas e on e.id = u.empresa_id
		left join suscripciones s on s.empresa_id = e.id
		where u.id = $1`, id).Scan(&u.ID, &u.Rol, &u.Nombre, &u.Email, &u.Documento, &u.Cargo, &u.Area, &u.ClaveProvisional,
		&u.Empresa.ID, &u.Empresa.RazonSocial, &u.Empresa.Codigo, &fin)
	u.Empresa.Vigente = fin != nil && s.ahora().Before(*fin)
	return u, err
}

var errCredenciales = fallo(http.StatusUnauthorized, "Los datos de ingreso no coinciden")

func (s *Servidor) iniciarSesion(w http.ResponseWriter, r *http.Request, id, empresaID, rol, hash, clave string, activo bool) error {
	if !auth.ClaveCorrecta(hash, clave) {
		return errCredenciales
	}
	if !activo {
		return fallo(http.StatusForbidden, "Tu usuario está desactivado. Habla con el administrador de tu empresa.")
	}
	token, err := s.firmador.Emitir(id, empresaID, rol, s.ahora())
	if err != nil {
		return err
	}
	s.ponerCookie(w, token)
	u, err := s.usuarioActual(r.Context(), id)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]any{"token": token, "usuario": u})
	return nil
}

// ingresar: con correo y contraseña (administrador o colaborador con correo).
func (s *Servidor) ingresar(w http.ResponseWriter, r *http.Request) {
	err := func() error {
		var p struct {
			Email string `json:"email"`
			Clave string `json:"clave"`
		}
		if err := leer(r, &p); err != nil {
			return err
		}
		var id, empresaID, rol, hash string
		var activo bool
		err := s.db.QueryRow(r.Context(), `select id, empresa_id, rol, clave_hash, activo
			from usuarios where lower(email) = lower($1)`, strings.TrimSpace(p.Email)).
			Scan(&id, &empresaID, &rol, &hash, &activo)
		if errors.Is(err, pgx.ErrNoRows) {
			// No es de ninguna empresa: puede ser el administrador de la plataforma.
			return s.ingresarPlataforma(w, r, strings.TrimSpace(p.Email), p.Clave)
		}
		if err != nil {
			return err
		}
		return s.iniciarSesion(w, r, id, empresaID, rol, hash, p.Clave, activo)
	}()
	if err != nil {
		responderError(w, r, err)
	}
}

// ingresarConCodigo: código de la empresa, documento y contraseña. Es el
// ingreso de los colaboradores (los operarios no siempre tienen correo).
func (s *Servidor) ingresarConCodigo(w http.ResponseWriter, r *http.Request) {
	err := func() error {
		var p struct {
			Codigo    string `json:"codigo"`
			Documento string `json:"documento"`
			Clave     string `json:"clave"`
		}
		if err := leer(r, &p); err != nil {
			return err
		}
		var id, empresaID, rol, hash string
		var activo bool
		err := s.db.QueryRow(r.Context(), `select u.id, u.empresa_id, u.rol, u.clave_hash, u.activo
			from usuarios u join empresas e on e.id = u.empresa_id
			where e.codigo = upper($1) and u.documento = $2`,
			strings.TrimSpace(p.Codigo), strings.TrimSpace(p.Documento)).
			Scan(&id, &empresaID, &rol, &hash, &activo)
		if errors.Is(err, pgx.ErrNoRows) {
			return errCredenciales
		}
		if err != nil {
			return err
		}
		return s.iniciarSesion(w, r, id, empresaID, rol, hash, p.Clave, activo)
	}()
	if err != nil {
		responderError(w, r, err)
	}
}

func (s *Servidor) salir(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name: NombreCookie, Value: "", Path: "/", HttpOnly: true,
		Secure: s.cookieSegura, SameSite: http.SameSiteLaxMode, MaxAge: -1,
	})
	responder(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Servidor) yo(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	u, err := s.usuarioActual(r.Context(), ses.UsuarioID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, u)
	return nil
}

func (s *Servidor) cambiarClave(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	var p struct {
		Actual string `json:"actual"`
		Nueva  string `json:"nueva"`
	}
	if err := leer(r, &p); err != nil {
		return err
	}
	var hash string
	var provisional bool
	if err := s.db.QueryRow(r.Context(), `select clave_hash, clave_provisional from usuarios where id = $1`, ses.UsuarioID).Scan(&hash, &provisional); err != nil {
		return err
	}
	// Con la contraseña provisional no se pide la actual: acaba de ingresar con ella.
	if !provisional && !auth.ClaveCorrecta(hash, p.Actual) {
		return invalido("La contraseña actual no es correcta")
	}
	if err := validarClave(p.Nueva); err != nil {
		return err
	}
	if auth.ClaveCorrecta(hash, p.Nueva) {
		return invalido("Elige una contraseña distinta a la que tienes ahora")
	}
	nuevo, err := auth.HashClave(p.Nueva)
	if err != nil {
		return err
	}
	if _, err := s.db.Exec(r.Context(), `update usuarios set clave_hash = $1, clave_provisional = false where id = $2`, nuevo, ses.UsuarioID); err != nil {
		return err
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}
