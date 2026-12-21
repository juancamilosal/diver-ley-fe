package cobro

import (
	"bytes"
	"testing"
	"time"
)

func TestEnLetras(t *testing.T) {
	casos := map[int]string{
		0:          "cero pesos",
		1:          "un peso",
		16:         "dieciséis pesos",
		21:         "veintiún pesos",
		100:        "cien pesos",
		101:        "ciento un pesos",
		1000:       "mil pesos",
		21000:      "veintiún mil pesos",
		35500:      "treinta y cinco mil quinientos pesos",
		100000:     "cien mil pesos",
		101000:     "ciento un mil pesos",
		149900:     "ciento cuarenta y nueve mil novecientos pesos",
		1000000:    "un millón de pesos",
		1250000:    "un millón doscientos cincuenta mil pesos",
		2000000:    "dos millones de pesos",
		31490000:   "treinta y un millones cuatrocientos noventa mil pesos",
		1000000000: "mil millones de pesos",
	}
	for n, quiero := range casos {
		if got := EnLetras(n); got != quiero {
			t.Errorf("EnLetras(%d) = %q, quería %q", n, got, quiero)
		}
	}
}

func TestPesosYFecha(t *testing.T) {
	if got := Pesos(1250000); got != "$1.250.000" {
		t.Errorf("Pesos: %s", got)
	}
	if got := Pesos(900); got != "$900" {
		t.Errorf("Pesos: %s", got)
	}
	// 3 a. m. en UTC todavía es el día anterior en Bogotá.
	if got := FechaLarga(time.Date(2027, 1, 1, 3, 0, 0, 0, time.UTC)); got != "31 de diciembre de 2026" {
		t.Errorf("FechaLarga: %s", got)
	}
}

func TestPDF(t *testing.T) {
	var b bytes.Buffer
	err := PDF(&b, Cuenta{
		Numero: 7, Fecha: time.Now(),
		Emisor:        Emisor{Nombre: "Persona de Prueba", Documento: "C.C. 1.000.000", Ciudad: "Medellín"},
		ClienteNombre: "Construcciones Andinas S.A.S.", ClienteNIT: "900123456", ClienteCiudad: "Bogotá",
		Concepto: "Suscripción a DiverLey, plan Profesional (anual).", Valor: 1490000, Pago: "Mercado Pago, operación 123.",
	})
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.HasPrefix(b.Bytes(), []byte("%PDF-")) || b.Len() < 2000 {
		t.Fatalf("PDF inválido (%d bytes)", b.Len())
	}
	if got := (Cuenta{Prueba: true}).NombreArchivo(); got != "cuenta-de-cobro-prueba.pdf" {
		t.Errorf("NombreArchivo de prueba: %s", got)
	}
	if err := PDF(&bytes.Buffer{}, Cuenta{Prueba: true, Emisor: Emisor{Nombre: "X", Documento: "1"}, Valor: 1000}); err != nil {
		t.Fatal(err)
	}
	if (Emisor{Nombre: "X"}).Completo() || !(Emisor{Nombre: "X", Documento: "1"}).Completo() {
		t.Fatal("Completo")
	}
}
