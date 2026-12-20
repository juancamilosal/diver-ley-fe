package api

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/pagos"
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
	filas, err := s.db.Query(ctx, `select id, plan_id, periodo, valor, estado, proveedor, referencia, creado
		from pagos where empresa_id = $1 order by creado desc limit 50`, empresaID)
	if err != nil {
		return su, err
	}
	su.Pagos, err = pgx.CollectRows(filas, func(f pgx.CollectableRow) (Pago, error) {
		var p Pago
		err := f.Scan(&p.ID, &p.PlanID, &p.Periodo, &p.Valor, &p.Estado, &p.Proveedor, &p.Referencia, &p.Creado)
		return p, err
	})
	if err != nil {
		return su, err
	}
	su.Planes, err = s.planes(ctx)
	return su, err
}

func (s *Servidor) verSuscripcion(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	su, err := s.suscripcion(r.Context(), ses.EmpresaID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, su)
	return nil
}

func (s *Servidor) cobrar(ctx context.Context, empresaID string, plan Plan, periodo string) (resultadoPago, error) {
	valor := valorPeriodo(plan, periodo)
	res, err := s.pagos.Cobrar(ctx, pagos.Cobro{
		EmpresaID:   empresaID,
		Descripcion: fmt.Sprintf("Diver_Ley plan %s (%s)", plan.Nombre, periodo),
		Valor:       valor,
	})
	if err != nil {
		return resultadoPago{}, fmt.Errorf("cobro: %w", err)
	}
	return resultadoPago{Estado: res.Estado, Referencia: res.Referencia, Valor: valor}, nil
}

// pagarSuscripcion renueva el plan actual o cambia a otro.
// Si es el mismo plan y sigue vigente, el periodo nuevo empieza al final del
// actual; si cambia de plan, empieza hoy.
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
	res, err := s.cobrar(ctx, ses.EmpresaID, plan, p.Periodo)
	if err != nil {
		return err
	}
	ahora := s.ahora()
	if _, err := s.db.Exec(ctx, `insert into pagos (empresa_id, plan_id, periodo, valor, estado, proveedor, referencia)
		values ($1, $2, $3, $4, $5, $6, $7)`,
		ses.EmpresaID, plan.ID, p.Periodo, res.Valor, res.Estado, s.pagos.Nombre(), res.Referencia); err != nil {
		return err
	}
	if res.Estado != "aprobado" {
		return fallo(http.StatusPaymentRequired, "El pago no fue aprobado")
	}
	inicio := ahora
	if plan.ID == actual.Plan.ID && actual.Estado != "prueba" && actual.Vigente {
		inicio = actual.Fin
	}
	if _, err := s.db.Exec(ctx, `update suscripciones set plan_id = $1, estado = 'activa', periodo = $2,
		inicio = least(inicio, $3), fin = $4, actualizada = now() where empresa_id = $5`,
		plan.ID, p.Periodo, ahora, finPeriodo(inicio, p.Periodo), ses.EmpresaID); err != nil {
		return err
	}
	return s.verSuscripcion(w, r, ses)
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
