package api

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
)

type Empresa struct {
	ID           string    `json:"id"`
	RazonSocial  string    `json:"razonSocial"`
	NIT          string    `json:"nit"`
	Sector       string    `json:"sector"`
	Ciudad       string    `json:"ciudad"`
	Direccion    string    `json:"direccion"`
	Telefono     string    `json:"telefono"`
	NumEmpleados string    `json:"numEmpleados"`
	Codigo       string    `json:"codigo"`
	Creada       time.Time `json:"creada"`
}

func (s *Servidor) verEmpresa(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	var e Empresa
	err := s.db.QueryRow(r.Context(), `select id, razon_social, nit, sector, ciudad, direccion, telefono,
		num_empleados, codigo, creada from empresas where id = $1`, ses.EmpresaID).
		Scan(&e.ID, &e.RazonSocial, &e.NIT, &e.Sector, &e.Ciudad, &e.Direccion, &e.Telefono,
			&e.NumEmpleados, &e.Codigo, &e.Creada)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, e)
	return nil
}

func (s *Servidor) editarEmpresa(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	var d datosEmpresa
	if err := leer(r, &d); err != nil {
		return err
	}
	if err := d.validar(); err != nil {
		return err
	}
	_, err := s.db.Exec(r.Context(), `update empresas set razon_social = $1, nit = $2, sector = $3,
		ciudad = $4, direccion = $5, telefono = $6, num_empleados = $7 where id = $8`,
		d.RazonSocial, d.NIT, d.Sector, d.Ciudad, d.Direccion, d.Telefono, d.NumEmpleados, ses.EmpresaID)
	if err != nil {
		return err
	}
	return s.verEmpresa(w, r, ses)
}

// ---------------------------------------------------------------------------
// Suscripción

type Suscripcion struct {
	Plan     Plan      `json:"plan"`
	Estado   string    `json:"estado"`
	Periodo  string    `json:"periodo"`
	Inicio   time.Time `json:"inicio"`
	Fin      time.Time `json:"fin"`
	Vigente  bool      `json:"vigente"`
	DiasRest int       `json:"diasRestantes"`
	Usados   int       `json:"colaboradoresActivos"`
	Pagos    []Pago    `json:"pagos"`
	Planes   []Plan    `json:"planes"`
	// Pasarela activa: "simulado" o "mercadopago".
	Pasarela string `json:"pasarela"`
	// CuentaCobro: los pagos aprobados tienen cuenta de cobro en PDF.
	CuentaCobro bool `json:"cuentaCobro"`
}

type Pago struct {
	ID         string    `json:"id"`
	PlanID     string    `json:"planId"`
	Periodo    string    `json:"periodo"`
	Valor      int       `json:"valor"`
	Estado     string    `json:"estado"`
	Proveedor  string    `json:"proveedor"`
	Referencia string    `json:"referencia"`
	Creado     time.Time `json:"creado"`
	// Detalle del proveedor, por ejemplo "rejected cc_rejected_insufficient_amount".
	Detalle     string `json:"detalle"`
	IDProveedor string `json:"idProveedor"`
	NumeroCobro *int   `json:"numeroCobro"`
	// Prueba: lo hizo el servicio de pruebas; no es un pago real.
	Prueba bool `json:"prueba"`
}

// columnasPago y escanearPago leen un pago igual en todas las consultas.
const columnasPago = `g.id, g.plan_id, g.periodo, g.valor, g.estado, g.proveedor, g.referencia, g.creado,
	g.detalle, coalesce(g.id_proveedor, ''), g.numero_cobro, g.prueba`

func (p *Pago) destinos() []any {
	return []any{&p.ID, &p.PlanID, &p.Periodo, &p.Valor, &p.Estado, &p.Proveedor, &p.Referencia, &p.Creado,
		&p.Detalle, &p.IDProveedor, &p.NumeroCobro, &p.Prueba}
}

func (s *Servidor) colaboradoresActivos(ctx context.Context, q interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}, empresaID string) (int, error) {
	var n int
	err := q.QueryRow(ctx, `select count(*) from usuarios
		where empresa_id = $1 and rol = 'colaborador' and activo`, empresaID).Scan(&n)
	return n, err
}

func (s *Servidor) suscripcion(ctx context.Context, empresaID string) (Suscripcion, error) {
	var su Suscripcion
	var planID string
	err := s.db.QueryRow(ctx, `select plan_id, estado, periodo, inicio, fin from suscripciones
		where empresa_id = $1`, empresaID).Scan(&planID, &su.Estado, &su.Periodo, &su.Inicio, &su.Fin)
	if err != nil {
		return su, err
	}
	if su.Plan, err = s.plan(ctx, planID); err != nil {
		return su, err
	}
	ahora := s.ahora()
	su.Vigente = ahora.Before(su.Fin)
	if su.Vigente {
		su.DiasRest = int(su.Fin.Sub(ahora).Hours()/24) + 1
	}
	if su.Usados, err = s.colaboradoresActivos(ctx, s.db, empresaID); err != nil {
		return su, err
	}
	// Un pago pendiente sin intento en la pasarela (abrió la página y no
	// pagó) deja de mostrarse al día siguiente.
	filas, err := s.db.Query(ctx, `select `+columnasPago+` from pagos g where g.empresa_id = $1
		and not (g.estado = 'pendiente' and g.id_proveedor is null and g.creado < now() - interval '1 day')
		order by g.creado desc limit 50`, empresaID)
	if err != nil {
		return su, err
	}
	su.Pagos, err = pgx.CollectRows(filas, func(f pgx.CollectableRow) (Pago, error) {
		var p Pago
		err := f.Scan(p.destinos()...)
		return p, err
	})
	if err != nil {
		return su, err
	}
	su.Planes, err = s.planes(ctx)
	su.Pasarela = s.pagos.Nombre()
	su.CuentaCobro = s.emisor.Completo()
	return su, err
}

func (s *Servidor) verSuscripcion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	s.sincronizarPendientes(r.Context(), ses.EmpresaID)
	su, err := s.suscripcion(r.Context(), ses.EmpresaID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, su)
	return nil
}

// pagarSuscripcion renueva el plan actual o cambia a otro. Con Mercado Pago
// devuelve la página de pago y el plan se activa cuando se aprueba (ver
// aplicarPago).
func (s *Servidor) pagarSuscripcion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	var p struct {
		PlanID  string `json:"planId"`
		Periodo string `json:"periodo"`
	}
	if err := leer(r, &p); err != nil {
		return err
	}
	if p.Periodo != "anual" {
		p.Periodo = "mensual"
	}
	plan, err := s.plan(ctx, p.PlanID)
	if err != nil {
		return err
	}
	actual, err := s.suscripcion(ctx, ses.EmpresaID)
	if err != nil {
		return err
	}
	if actual.Usados > plan.MaxColaboradores {
		return invalido(fmt.Sprintf("Tienes %d colaboradores activos y el plan %s permite %d. Desactiva algunos antes de cambiar.",
			actual.Usados, plan.Nombre, plan.MaxColaboradores))
	}
	ini, err := s.iniciarPago(ctx, ses.EmpresaID, plan, p.Periodo)
	if err != nil {
		slog.Error("no se pudo iniciar el pago", "empresa", ses.EmpresaID, "error", err)
		return fallo(http.StatusBadGateway, "No pudimos abrir la página de pago. Intenta de nuevo en unos minutos.")
	}
	su, err := s.suscripcion(ctx, ses.EmpresaID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, respuestaPago{Suscripcion: su, PagoID: ini.ID, PagoEstado: ini.Estado, PagoURL: ini.URL})
	return nil
}

// cancelarSuscripcion: no se renueva, pero sigue funcionando hasta el fin
// del periodo pagado.
func (s *Servidor) cancelarSuscripcion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	if _, err := s.db.Exec(r.Context(), `update suscripciones set estado = 'cancelada', actualizada = now()
		where empresa_id = $1`, ses.EmpresaID); err != nil {
		return err
	}
	return s.verSuscripcion(w, r, ses)
}
