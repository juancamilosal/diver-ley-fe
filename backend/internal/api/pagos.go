package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/cobro"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/pagos"
)

// Flujo de un pago:
//  1. iniciarPago guarda el pago como pendiente y le pide el cobro al
//     proveedor. Con Mercado Pago devuelve la página de pago; con el
//     simulado queda aprobado al instante.
//  2. Mercado Pago avisa (webhook) y, al volver, la web pide verificar. En
//     los dos casos se consulta el pago en la API de Mercado Pago.
//  3. aplicarPago, una sola vez por pago, extiende la suscripción.

var reUUID = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// errPagoAjeno: el aviso es de un pago que no es de DiverLey (la cuenta de
// Mercado Pago puede recibir otros pagos) o de otro proveedor.
var errPagoAjeno = errors.New("pago ajeno")

type inicioPago struct {
	ID     string
	Estado string
	URL    string
}

func (s *Servidor) iniciarPago(ctx context.Context, empresaID string, plan Plan, periodo string) (inicioPago, error) {
	valor := valorPeriodo(plan, periodo)
	var id string
	if err := s.db.QueryRow(ctx, `insert into pagos (empresa_id, plan_id, periodo, valor, estado, proveedor, referencia, prueba)
		values ($1, $2, $3, $4, 'pendiente', $5, '', $6) returning id`,
		empresaID, plan.ID, periodo, valor, s.pagos.Nombre(), s.sitioPruebas).Scan(&id); err != nil {
		return inicioPago{}, err
	}
	volver := ""
	if s.urlPublica != "" {
		volver = s.urlPublica + "/admin/suscripcion?pago=" + id
	}
	nombrePeriodo := "1 mes"
	if periodo == "anual" {
		nombrePeriodo = "1 año"
	}
	ini, err := s.pagos.Iniciar(ctx, pagos.Cobro{
		PagoID:      id,
		EmpresaID:   empresaID,
		Descripcion: fmt.Sprintf("DiverLey plan %s, %s", plan.Nombre, nombrePeriodo),
		Valor:       valor,
		Volver:      volver,
	})
	if err != nil {
		_, _ = s.db.Exec(ctx, `update pagos set estado = 'rechazado', detalle = 'No se pudo crear el cobro',
			actualizado = now() where id = $1`, id)
		return inicioPago{}, fmt.Errorf("cobro: %w", err)
	}
	if _, err := s.db.Exec(ctx, `update pagos set referencia = $1 where id = $2`, ini.Referencia, id); err != nil {
		return inicioPago{}, err
	}
	if ini.Estado == pagos.Aprobado {
		err := s.aplicarPago(ctx, pagos.Consulta{ID: ini.Referencia, Estado: pagos.Aprobado, Referencia: id,
			Valor: valor, Moneda: "COP", Fecha: s.ahora()})
		if err != nil {
			return inicioPago{}, err
		}
	}
	return inicioPago{ID: id, Estado: ini.Estado, URL: ini.URL}, nil
}

// aplicarPago guarda lo que el proveedor dice de un pago. Si quedó aprobado,
// extiende la suscripción una sola vez, aunque el aviso llegue repetido.
func (s *Servidor) aplicarPago(ctx context.Context, c pagos.Consulta) error {
	if !reUUID.MatchString(c.Referencia) {
		return errPagoAjeno
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	var empresaID, planID, periodo, estado, proveedor string
	var valor int
	var prueba bool
	err = tx.QueryRow(ctx, `select empresa_id, plan_id, periodo, valor, estado, proveedor, prueba
		from pagos where id = $1 for update`, c.Referencia).Scan(&empresaID, &planID, &periodo, &valor, &estado, &proveedor, &prueba)
	// Cada servicio procesa solo sus pagos: el de pruebas los de prueba y
	// producción los reales (comparten la base).
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && (proveedor != s.pagos.Nombre() || prueba != s.sitioPruebas)) {
		return errPagoAjeno
	}
	if err != nil {
		return err
	}
	detalle := c.Detalle
	if detalle == "" {
		detalle = c.Estado
	}

	switch {
	case estado == pagos.Aprobado && c.Estado == pagos.Reembolsado:
		// La suscripción no se toca sola: el dueño decide en el panel.
		slog.Warn("pago reembolsado: revisar la suscripción", "pago", c.Referencia, "empresa", empresaID)
		if _, err := tx.Exec(ctx, `update pagos set estado = 'reembolsado', detalle = $1, actualizado = now()
			where id = $2`, detalle, c.Referencia); err != nil {
			return err
		}
	case estado == pagos.Aprobado || estado == pagos.Reembolsado:
		// Ya se aplicó. Otro intento (por ejemplo uno rechazado antes) no lo cambia.
		return nil
	case c.Estado == pagos.Aprobado:
		if c.Valor != valor || (c.Moneda != "" && c.Moneda != "COP") {
			slog.Error("el valor pagado no coincide con el cobro", "pago", c.Referencia,
				"pagado", c.Valor, "moneda", c.Moneda, "cobro", valor)
			if _, err := tx.Exec(ctx, `update pagos set detalle = $1, id_proveedor = $2, actualizado = now() where id = $3`,
				fmt.Sprintf("Revisar: se pagaron %d %s y el cobro era %d", c.Valor, c.Moneda, valor), c.ID, c.Referencia); err != nil {
				return err
			}
			if err := tx.Commit(ctx); err != nil {
				return err
			}
			return fmt.Errorf("el valor pagado (%d %s) no coincide con el cobro (%d)", c.Valor, c.Moneda, valor)
		}
		var suPlan, suEstado string
		var suFin time.Time
		if err := tx.QueryRow(ctx, `select plan_id, estado, fin from suscripciones where empresa_id = $1 for update`,
			empresaID).Scan(&suPlan, &suEstado, &suFin); err != nil {
			return err
		}
		// Renovar el mismo plan vigente suma desde el final; cambiar de plan
		// o pagar después de la prueba empieza hoy.
		ahora := s.ahora()
		inicio := ahora
		if planID == suPlan && suEstado != "prueba" && suFin.After(ahora) {
			inicio = suFin
		}
		fin := finPeriodo(inicio, periodo)
		if _, err := tx.Exec(ctx, `update suscripciones set plan_id = $1, estado = 'activa', periodo = $2,
			inicio = least(inicio, $3), fin = $4, actualizada = now() where empresa_id = $5`,
			planID, periodo, ahora, fin, empresaID); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `update pagos set estado = 'aprobado', id_proveedor = $1, detalle = $2,
			periodo_inicio = $3, periodo_fin = $4, actualizado = now() where id = $5`,
			c.ID, detalle, inicio, fin, c.Referencia); err != nil {
			return err
		}
	default:
		if _, err := tx.Exec(ctx, `update pagos set estado = $1, id_proveedor = $2, detalle = $3, actualizado = now()
			where id = $4`, c.Estado, c.ID, detalle, c.Referencia); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

// sincronizarPago pregunta al proveedor por un pago pendiente.
func (s *Servidor) sincronizarPago(ctx context.Context, pagoID string) error {
	cs, err := s.pagos.Buscar(ctx, pagoID)
	if err != nil {
		return err
	}
	c, ok := pagos.Elegir(cs)
	if !ok {
		return nil // todavía no ha intentado pagar
	}
	c.Referencia = pagoID
	return s.aplicarPago(ctx, c)
}

// sincronizarPendientes revisa los pagos pendientes recientes de la empresa,
// por si un aviso de Mercado Pago no llegó.
func (s *Servidor) sincronizarPendientes(ctx context.Context, empresaID string) {
	if s.pagos.Nombre() == (pagos.Simulado{}).Nombre() {
		return
	}
	filas, err := s.db.Query(ctx, `select id from pagos where empresa_id = $1 and estado = 'pendiente'
		and proveedor = $2 and prueba = $3 and creado > now() - interval '3 days' order by creado desc limit 3`,
		empresaID, s.pagos.Nombre(), s.sitioPruebas)
	if err != nil {
		slog.Error("pagos pendientes", "error", err)
		return
	}
	ids, err := pgx.CollectRows(filas, pgx.RowTo[string])
	if err != nil {
		slog.Error("pagos pendientes", "error", err)
		return
	}
	ctx, cancelar := context.WithTimeout(ctx, 8*time.Second)
	defer cancelar()
	for _, id := range ids {
		if err := s.sincronizarPago(ctx, id); err != nil {
			slog.Error("no se pudo revisar el pago", "pago", id, "error", err)
		}
	}
}

// verificarPago: la web lo llama al volver de Mercado Pago.
func (s *Servidor) verificarPago(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	id := r.PathValue("id")
	if !reUUID.MatchString(id) {
		return noEncontrado("El pago")
	}
	var estado, proveedor string
	var prueba bool
	err := s.db.QueryRow(ctx, `select estado, proveedor, prueba from pagos where id = $1 and empresa_id = $2`,
		id, ses.EmpresaID).Scan(&estado, &proveedor, &prueba)
	if errors.Is(err, pgx.ErrNoRows) {
		return noEncontrado("El pago")
	}
	if err != nil {
		return err
	}
	if estado == pagos.Pendiente && proveedor == s.pagos.Nombre() && prueba == s.sitioPruebas {
		if err := s.sincronizarPago(ctx, id); err != nil {
			slog.Error("no se pudo verificar el pago", "pago", id, "error", err)
		}
		if err := s.db.QueryRow(ctx, `select estado from pagos where id = $1`, id).Scan(&estado); err != nil {
			return err
		}
	}
	su, err := s.suscripcion(ctx, ses.EmpresaID)
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, respuestaPago{Suscripcion: su, PagoID: id, PagoEstado: estado})
	return nil
}

type respuestaPago struct {
	Suscripcion
	PagoID     string `json:"pagoId,omitempty"`
	PagoEstado string `json:"pagoEstado,omitempty"`
	PagoURL    string `json:"pagoUrl,omitempty"`
}

// avisoMercadoPago recibe los webhooks de Mercado Pago. Nunca confía en el
// contenido del aviso: solo usa el id para consultar el pago en la API.
func (s *Servidor) avisoMercadoPago(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	tipo, id := q.Get("type"), q.Get("data.id")
	if tipo == "" { // formato antiguo (IPN)
		tipo, id = q.Get("topic"), q.Get("id")
	}
	if id == "" {
		var cuerpo struct {
			Type string `json:"type"`
			Data struct {
				ID json.Number `json:"id"`
			} `json:"data"`
		}
		dec := json.NewDecoder(io.LimitReader(r.Body, 64<<10))
		dec.UseNumber()
		if err := dec.Decode(&cuerpo); err == nil {
			tipo, id = cuerpo.Type, strings.Trim(cuerpo.Data.ID.String(), `"`)
		}
	}
	if tipo != "payment" || id == "" {
		w.WriteHeader(http.StatusOK)
		return
	}
	if !s.pagos.AvisoValido(r, id) {
		slog.Warn("aviso de Mercado Pago con firma inválida", "id", id)
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	ctx, cancelar := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancelar()
	c, err := s.pagos.Consultar(ctx, id)
	if errors.Is(err, pagos.ErrNoConsulta) {
		w.WriteHeader(http.StatusOK)
		return
	}
	if err == nil {
		err = s.aplicarPago(ctx, c)
	}
	switch {
	case err == nil, errors.Is(err, errPagoAjeno):
		w.WriteHeader(http.StatusOK)
	default:
		// Mercado Pago reintenta si no recibe 200.
		slog.Error("no se pudo procesar el aviso de Mercado Pago", "id", id, "error", err)
		w.WriteHeader(http.StatusInternalServerError)
	}
}

// configPagos le dice a la web qué pasarela está activa y si es el sitio de
// pruebas (para mostrar el aviso de que los pagos no son reales).
func (s *Servidor) configPagos(w http.ResponseWriter, _ *http.Request) {
	responder(w, http.StatusOK, map[string]any{"pasarela": s.pagos.Nombre(), "sitioPruebas": s.sitioPruebas})
}

// ---------------------------------------------------------------------------
// Cuenta de cobro

func (s *Servidor) cuentaDeCobro(ctx context.Context, pagoID, empresaID string) (cobro.Cuenta, error) {
	var c cobro.Cuenta
	if !s.emisor.Completo() {
		return c, noEncontrado("La cuenta de cobro")
	}
	if !reUUID.MatchString(pagoID) {
		return c, noEncontrado("El pago")
	}
	var numero *int
	var prueba bool
	var planNombre, periodo, proveedor, referencia, idProveedor string
	var inicio, fin *time.Time
	q := `select g.numero_cobro, g.prueba, g.valor, g.actualizado, g.periodo, g.proveedor, g.referencia,
			coalesce(g.id_proveedor, ''), g.periodo_inicio, g.periodo_fin, p.nombre,
			e.razon_social, e.nit, e.ciudad, e.direccion
		from pagos g join empresas e on e.id = g.empresa_id join planes p on p.id = g.plan_id
		where g.id = $1 and g.estado in ('aprobado', 'reembolsado')`
	args := []any{pagoID}
	if empresaID != "" {
		q += ` and g.empresa_id = $2`
		args = append(args, empresaID)
	}
	err := s.db.QueryRow(ctx, q, args...).Scan(&numero, &prueba, &c.Valor, &c.Fecha, &periodo, &proveedor, &referencia,
		&idProveedor, &inicio, &fin, &planNombre, &c.ClienteNombre, &c.ClienteNIT, &c.ClienteCiudad, &c.ClienteDireccion)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && numero == nil && !prueba) {
		return c, noEncontrado("La cuenta de cobro")
	}
	if err != nil {
		return c, err
	}
	// Un pago de prueba tiene una cuenta de cobro marcada como de prueba, sin número.
	c.Prueba = prueba
	if numero != nil {
		c.Numero = *numero
	}
	c.Emisor = s.emisor
	c.Concepto = fmt.Sprintf("Suscripción a DiverLey, plan %s (%s)", planNombre, periodo)
	if inicio != nil && fin != nil {
		c.Concepto += fmt.Sprintf(", del %s al %s", cobro.FechaLarga(*inicio), cobro.FechaLarga(*fin))
	}
	c.Concepto += "."
	c.Detalle = "Plan " + planNombre + ", 1 mes"
	if periodo == "anual" {
		c.Detalle = "Plan " + planNombre + ", 1 año"
	}
	switch proveedor {
	case "mercadopago":
		c.Pago = "Pagado el " + cobro.FechaLarga(c.Fecha) + " por Mercado Pago"
		if idProveedor != "" {
			c.Pago += ", operación " + idProveedor
		}
		c.Pago += "."
	case "manual":
		c.Pago = "Pago registrado el " + cobro.FechaLarga(c.Fecha) + ": " + referencia + "."
	default:
		c.Pago = "Pago de prueba (" + proveedor + ")."
	}
	return c, nil
}

func (s *Servidor) enviarCuentaDeCobro(w http.ResponseWriter, r *http.Request, empresaID string) error {
	c, err := s.cuentaDeCobro(r.Context(), r.PathValue("id"), empresaID)
	if err != nil {
		return err
	}
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", `inline; filename="`+c.NombreArchivo()+`"`)
	w.Header().Set("Cache-Control", "private, no-store")
	return cobro.PDF(w, c)
}

func (s *Servidor) cuentaDeCobroEmpresa(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	return s.enviarCuentaDeCobro(w, r, ses.EmpresaID)
}

func (s *Servidor) cuentaDeCobroPlataforma(w http.ResponseWriter, r *http.Request, _ *auth.Sesion) error {
	return s.enviarCuentaDeCobro(w, r, "")
}
