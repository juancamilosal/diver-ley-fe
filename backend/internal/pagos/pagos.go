// Package pagos separa el cobro de la suscripción del resto del backend.
//
// Hay dos proveedores:
//   - Simulado: aprueba todo al instante (desarrollo y demos).
//   - MercadoPago: Checkout Pro. El cliente paga en la página de Mercado Pago
//     (tarjeta, PSE o efectivo) y los datos de la tarjeta nunca pasan por
//     este servidor. El pago se confirma consultando la API de Mercado Pago,
//     nunca con lo que diga el navegador.
package pagos

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"time"
)

// Estados de un pago, iguales a los de la tabla pagos.
const (
	Aprobado    = "aprobado"
	Pendiente   = "pendiente"
	Rechazado   = "rechazado"
	Reembolsado = "reembolsado"
)

// Cobro es lo que se le pide al proveedor.
type Cobro struct {
	// PagoID es el id del pago en nuestra base. Viaja como referencia externa
	// y así se sabe a qué pago corresponde lo que avise el proveedor.
	PagoID      string
	EmpresaID   string
	Descripcion string
	Valor       int // pesos colombianos
	// Volver es la página a la que el proveedor devuelve al cliente.
	Volver string
}

// Inicio es la respuesta al crear el cobro.
type Inicio struct {
	Estado     string // aprobado (al instante) o pendiente
	Referencia string // id del cobro en el proveedor
	// URL de la página de pago, si el cliente debe pagar allá.
	URL string
}

// Consulta es un pago tal como lo reporta el proveedor.
type Consulta struct {
	ID         string // id del pago en el proveedor
	Estado     string
	Detalle    string // estado original del proveedor, para el historial
	Referencia string // nuestro PagoID
	Valor      int
	Moneda     string
	Fecha      time.Time
}

type Proveedor interface {
	Nombre() string
	Iniciar(ctx context.Context, c Cobro) (Inicio, error)
	// Consultar trae un pago por su id en el proveedor.
	Consultar(ctx context.Context, id string) (Consulta, error)
	// Buscar trae los pagos hechos para uno de nuestros PagoID.
	Buscar(ctx context.Context, pagoID string) ([]Consulta, error)
	// AvisoValido revisa la firma de un aviso (webhook) del proveedor.
	AvisoValido(r *http.Request, id string) bool
}

// Elegir escoge, entre varios intentos de pago para un mismo cobro, el que
// decide su estado: uno aprobado si lo hay; si no, el más reciente.
func Elegir(cs []Consulta) (Consulta, bool) {
	if len(cs) == 0 {
		return Consulta{}, false
	}
	elegido := cs[0]
	for _, c := range cs {
		if c.Estado == Aprobado {
			return c, true
		}
		if c.Fecha.After(elegido.Fecha) {
			elegido = c
		}
	}
	return elegido, true
}

// Simulado aprueba todos los cobros al instante.
type Simulado struct{}

func (Simulado) Nombre() string { return "simulado" }

func (Simulado) Iniciar(_ context.Context, _ Cobro) (Inicio, error) {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return Inicio{Estado: Aprobado, Referencia: "SIM-" + hex.EncodeToString(b)}, nil
}

func (Simulado) Consultar(_ context.Context, id string) (Consulta, error) {
	return Consulta{}, ErrNoConsulta
}

func (Simulado) Buscar(_ context.Context, _ string) ([]Consulta, error) { return nil, nil }

func (Simulado) AvisoValido(_ *http.Request, _ string) bool { return false }
