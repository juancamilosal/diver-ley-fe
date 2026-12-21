// Package api expone la API HTTP que usan la web (Next.js) y la app móvil.
package api

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/cobro"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/pagos"
)

// NombreCookie es la cookie de sesión de la web. La app móvil manda el
// mismo token en "Authorization: Bearer".
const NombreCookie = "diverley_sesion"

type Servidor struct {
	db           *pgxpool.Pool
	firmador     *auth.Firmador
	pagos        pagos.Proveedor
	urlPublica   string
	emisor       cobro.Emisor
	sitioPruebas bool
	cookieSegura bool
	confiarProxy bool
	ahora        func() time.Time
	limite       *limitador
}

type Opciones struct {
	DB      *pgxpool.Pool
	Secreto string
	Pagos   pagos.Proveedor
	// URLPublica de la web, sin "/" al final (para volver de la pasarela).
	URLPublica string
	// Emisor de las cuentas de cobro; sin nombre y documento no se emiten.
	Emisor cobro.Emisor
	// SitioPruebas: despliegue de desarrollo, con pagos de prueba.
	SitioPruebas bool
	CookieSegura bool
	// ConfiarProxy: leer la IP de X-Forwarded-For (solo detrás de un proxy propio).
	ConfiarProxy bool
	Ahora        func() time.Time
}

func Nuevo(o Opciones) *Servidor {
	if o.Pagos == nil {
		o.Pagos = pagos.Simulado{}
	}
	if o.Ahora == nil {
		o.Ahora = time.Now
	}
	return &Servidor{
		db:           o.DB,
		firmador:     auth.NuevoFirmador(o.Secreto),
		pagos:        o.Pagos,
		urlPublica:   strings.TrimRight(o.URLPublica, "/"),
		emisor:       o.Emisor,
		sitioPruebas: o.SitioPruebas,
		cookieSegura: o.CookieSegura,
		confiarProxy: o.ConfiarProxy,
		ahora:        o.Ahora,
		limite:       &limitador{intentos: map[string][]time.Time{}},
	}
}

// Rutas arma el enrutador con todas las rutas de la API.
func (s *Servidor) Rutas() http.Handler {
	m := http.NewServeMux()

	m.HandleFunc("GET /api/salud", func(w http.ResponseWriter, r *http.Request) {
		responder(w, http.StatusOK, map[string]string{"estado": "ok"})
	})

	// Públicas.
	m.HandleFunc("GET /api/planes", s.listarPlanes)
	m.Handle("POST /api/registro", s.limitar(http.HandlerFunc(s.registrar)))
	m.Handle("POST /api/auth/ingresar", s.limitar(http.HandlerFunc(s.ingresar)))
	m.Handle("POST /api/auth/ingresar-codigo", s.limitar(http.HandlerFunc(s.ingresarConCodigo)))
	m.HandleFunc("POST /api/auth/salir", s.salir)
	m.HandleFunc("GET /api/pagos/config", s.configPagos)
	m.HandleFunc("POST /api/pagos/mercadopago", s.avisoMercadoPago)

	// Cualquier usuario con sesión.
	m.Handle("GET /api/yo", s.conSesion(s.yo))
	m.Handle("PUT /api/yo/clave", s.conSesion(s.cambiarClave))

	// Administrador de la empresa.
	admin := func(patron string, h manejador) { m.Handle(patron, s.soloAdmin(h)) }
	admin("GET /api/admin/resumen", s.resumen)
	admin("GET /api/admin/empresa", s.verEmpresa)
	admin("PUT /api/admin/empresa", s.editarEmpresa)
	admin("GET /api/admin/suscripcion", s.verSuscripcion)
	admin("POST /api/admin/suscripcion/pagar", s.pagarSuscripcion)
	admin("POST /api/admin/suscripcion/cancelar", s.cancelarSuscripcion)
	admin("POST /api/admin/pagos/{id}/verificar", s.verificarPago)
	admin("GET /api/admin/pagos/{id}/cuenta-cobro", s.cuentaDeCobroEmpresa)
	admin("GET /api/admin/colaboradores", s.listarColaboradores)
	admin("POST /api/admin/colaboradores", s.crearColaborador)
	admin("GET /api/admin/colaboradores/{id}", s.verColaborador)
	admin("PUT /api/admin/colaboradores/{id}", s.editarColaborador)
	admin("DELETE /api/admin/colaboradores/{id}", s.eliminarColaborador)
	admin("POST /api/admin/colaboradores/{id}/clave", s.restablecerClave)
	admin("GET /api/admin/temas", s.listarTemas)
	admin("POST /api/admin/temas", s.crearTema)
	admin("POST /api/admin/temas/importar-ejemplo", s.importarEjemplo)
	admin("GET /api/admin/temas/{id}", s.verTema)
	admin("PUT /api/admin/temas/{id}", s.editarTema)
	admin("DELETE /api/admin/temas/{id}", s.eliminarTema)
	admin("GET /api/admin/evaluaciones", s.listarEvaluaciones)
	admin("POST /api/admin/evaluaciones", s.crearEvaluacion)
	admin("POST /api/admin/evaluaciones/importar-ejemplo", s.importarEvaluacionEjemplo)
	admin("GET /api/admin/evaluaciones/{id}", s.verEvaluacion)
	admin("PUT /api/admin/evaluaciones/{id}", s.editarEvaluacion)
	admin("DELETE /api/admin/evaluaciones/{id}", s.eliminarEvaluacion)
	admin("GET /api/admin/evaluaciones/{id}/resultados", s.resultadosEvaluacion)

	// Colaborador (web y app móvil).
	colab := func(patron string, h manejador) { m.Handle(patron, s.soloColaborador(h)) }
	colab("GET /api/app/ruta", s.ruta)
	colab("GET /api/app/lecciones/{id}", s.verLeccion)
	colab("POST /api/app/lecciones/{id}/completar", s.completarLeccion)
	colab("GET /api/app/evaluaciones", s.misEvaluaciones)
	colab("POST /api/app/evaluaciones/{id}/iniciar", s.iniciarEvaluacion)
	colab("POST /api/app/intentos/{id}/enviar", s.enviarIntento)
	colab("GET /api/app/intentos/{id}", s.verIntento)
	colab("GET /api/app/ranking", s.ranking)
	colab("GET /api/app/perfil", s.perfil)

	// Administrador de la plataforma (todas las empresas).
	s.rutasPlataforma(m)

	return registrar(m)
}

// ---------------------------------------------------------------------------
// Respuestas y errores

type errorAPI struct {
	estado  int
	mensaje string
}

func (e *errorAPI) Error() string { return e.mensaje }

func fallo(estado int, mensaje string) error { return &errorAPI{estado, mensaje} }

func noEncontrado(que string) error { return fallo(http.StatusNotFound, que+" no existe") }

func invalido(mensaje string) error { return fallo(http.StatusBadRequest, mensaje) }

func responder(w http.ResponseWriter, estado int, datos any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(estado)
	_ = json.NewEncoder(w).Encode(datos)
}

func responderError(w http.ResponseWriter, r *http.Request, err error) {
	var e *errorAPI
	if errors.As(err, &e) {
		responder(w, e.estado, map[string]string{"error": e.mensaje})
		return
	}
	if errors.Is(err, pgx.ErrNoRows) {
		responder(w, http.StatusNotFound, map[string]string{"error": "No se encontró"})
		return
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		responder(w, http.StatusConflict, map[string]string{"error": mensajeDuplicado(pgErr)})
		return
	}
	slog.Error("error en la API", "ruta", r.URL.Path, "metodo", r.Method, "error", err)
	responder(w, http.StatusInternalServerError, map[string]string{"error": "Algo falló en el servidor. Intenta de nuevo."})
}

func mensajeDuplicado(e *pgconn.PgError) string {
	switch {
	case strings.Contains(e.ConstraintName, "email"):
		return "Ya existe un usuario con ese correo"
	case strings.Contains(e.ConstraintName, "nit"):
		return "Ya hay una empresa registrada con ese NIT"
	case strings.Contains(e.ConstraintName, "documento"):
		return "Ya hay un colaborador con ese documento en la empresa"
	}
	return "Ese registro ya existe"
}

// leer decodifica el cuerpo JSON (máximo 2 MB).
func leer(r *http.Request, destino any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, 2<<20)
	dec := json.NewDecoder(r.Body)
	if err := dec.Decode(destino); err != nil {
		return invalido("El cuerpo de la petición no es JSON válido")
	}
	return nil
}

// ---------------------------------------------------------------------------
// Sesión y permisos

type manejador func(w http.ResponseWriter, r *http.Request, s *auth.Sesion) error

func tokenDe(r *http.Request) string {
	if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
		return strings.TrimPrefix(h, "Bearer ")
	}
	if c, err := r.Cookie(NombreCookie); err == nil {
		return c.Value
	}
	return ""
}

// sesionValida valida el token y que el usuario siga activo.
func (s *Servidor) sesionValida(ctx context.Context, r *http.Request) (*auth.Sesion, error) {
	ses, err := s.firmador.Validar(tokenDe(r))
	if err != nil {
		return nil, fallo(http.StatusUnauthorized, "Tu sesión terminó. Ingresa de nuevo.")
	}
	var activo bool
	var rol string
	err = s.db.QueryRow(ctx, `select activo, rol from usuarios where id = $1`, ses.UsuarioID).Scan(&activo, &rol)
	if err != nil || !activo {
		return nil, fallo(http.StatusUnauthorized, "Tu usuario ya no está activo")
	}
	ses.Rol = rol
	return ses, nil
}

func (s *Servidor) conSesion(h manejador) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		ses, err := s.sesionValida(r.Context(), r)
		if err == nil {
			err = h(w, r, ses)
		}
		if err != nil {
			responderError(w, r, err)
		}
	})
}

func (s *Servidor) soloAdmin(h manejador) http.Handler {
	return s.conSesion(func(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
		if ses.Rol != auth.RolAdmin {
			return fallo(http.StatusForbidden, "Solo el administrador de la empresa puede hacer esto")
		}
		return h(w, r, ses)
	})
}

// soloColaborador exige además que la suscripción de la empresa esté vigente.
func (s *Servidor) soloColaborador(h manejador) http.Handler {
	return s.conSesion(func(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
		if ses.Rol != auth.RolColaborador {
			return fallo(http.StatusForbidden, "Esta sección es para los colaboradores")
		}
		vigente, err := s.suscripcionVigente(r.Context(), ses.EmpresaID)
		if err != nil {
			return err
		}
		if !vigente {
			return fallo(http.StatusPaymentRequired, "La suscripción de tu empresa venció. Avísale a tu administrador.")
		}
		return h(w, r, ses)
	})
}

func (s *Servidor) suscripcionVigente(ctx context.Context, empresaID string) (bool, error) {
	var fin time.Time
	err := s.db.QueryRow(ctx, `select fin from suscripciones where empresa_id = $1`, empresaID).Scan(&fin)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return s.ahora().Before(fin), nil
}

func (s *Servidor) ponerCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     NombreCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   s.cookieSegura,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(auth.DuracionSesion.Seconds()),
	})
}

// ---------------------------------------------------------------------------
// Límite de intentos por IP (ingreso y registro)

type limitador struct {
	mu       sync.Mutex
	intentos map[string][]time.Time
}

const (
	maxIntentos   = 20
	ventanaLimite = 10 * time.Minute
)

func ipDe(r *http.Request, confiarProxy bool) string {
	if f := r.Header.Get("X-Forwarded-For"); confiarProxy && f != "" {
		return strings.TrimSpace(strings.Split(f, ",")[0])
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func (l *limitador) permitir(ip string, ahora time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	var recientes []time.Time
	for _, t := range l.intentos[ip] {
		if ahora.Sub(t) < ventanaLimite {
			recientes = append(recientes, t)
		}
	}
	if len(recientes) >= maxIntentos {
		l.intentos[ip] = recientes
		return false
	}
	l.intentos[ip] = append(recientes, ahora)
	return true
}

func (s *Servidor) limitar(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.limite.permitir(ipDe(r, s.confiarProxy), s.ahora()) {
			responder(w, http.StatusTooManyRequests, map[string]string{
				"error": "Demasiados intentos. Espera unos minutos y vuelve a intentar.",
			})
			return
		}
		h.ServeHTTP(w, r)
	})
}

// registrar escribe en el log cada petición.
func registrar(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		inicio := time.Now()
		rw := &registroRespuesta{ResponseWriter: w, estado: 200}
		h.ServeHTTP(rw, r)
		slog.Info("petición", "metodo", r.Method, "ruta", r.URL.Path, "estado", rw.estado, "ms", time.Since(inicio).Milliseconds())
	})
}

type registroRespuesta struct {
	http.ResponseWriter
	estado int
}

func (r *registroRespuesta) WriteHeader(c int) {
	r.estado = c
	r.ResponseWriter.WriteHeader(c)
}
