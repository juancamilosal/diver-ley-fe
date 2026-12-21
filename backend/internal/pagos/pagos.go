// Package pagos separa el cobro de la suscripción del resto del backend.
//
// Hoy solo existe el proveedor Simulado (aprueba todo, para desarrollo y
// demos). Para cobrar de verdad se agrega otro que cumpla Proveedor, por
// ejemplo con Wompi o Mercado Pago, usando su checkout alojado: así los
// datos de la tarjeta nunca pasan por este servidor.
package pagos

import (
	"context"
	"crypto/rand"
	"encoding/hex"
)

// Cobro es lo que se le pide al proveedor.
type Cobro struct {
	EmpresaID   string
	Descripcion string
	Valor       int // pesos colombianos
}

// Resultado del cobro.
type Resultado struct {
	Estado     string // aprobado, rechazado o pendiente
	Referencia string
}

type Proveedor interface {
	Nombre() string
	Cobrar(ctx context.Context, c Cobro) (Resultado, error)
}

// Simulado aprueba todos los cobros.
type Simulado struct{}

func (Simulado) Nombre() string { return "simulado" }

func (Simulado) Cobrar(_ context.Context, _ Cobro) (Resultado, error) {
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	return Resultado{Estado: "aprobado", Referencia: "SIM-" + hex.EncodeToString(b)}, nil
}
