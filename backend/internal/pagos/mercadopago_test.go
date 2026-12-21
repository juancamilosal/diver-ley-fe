package pagos

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestMercadoPago(t *testing.T) {
	var recibida preferencia
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if a := r.Header.Get("Authorization"); a != "Bearer TEST-token" && a != "Bearer APP_USR-token" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		switch {
		case r.Method == "POST" && r.URL.Path == "/checkout/preferences":
			recibida = preferencia{}
			_ = json.NewDecoder(r.Body).Decode(&recibida)
			_, _ = w.Write([]byte(`{"id":"pref-1","init_point":"https://www.mercadopago.com.co/checkout/v1/redirect?pref_id=pref-1","sandbox_init_point":"https://sandbox.mercadopago.com.co/checkout/v1/redirect?pref_id=pref-1"}`))
		case r.URL.Path == "/v1/payments/123":
			_, _ = w.Write([]byte(`{"id":123,"status":"approved","status_detail":"accredited","external_reference":"pago-1",
				"transaction_amount":120000,"currency_id":"COP","date_approved":"2026-12-21T10:00:00.000-05:00"}`))
		case r.URL.Path == "/v1/payments/search":
			if r.URL.Query().Get("external_reference") != "pago-1" {
				t.Errorf("búsqueda: %s", r.URL.RawQuery)
			}
			_, _ = w.Write([]byte(`{"results":[
				{"id":122,"status":"rejected","external_reference":"pago-1","transaction_amount":120000,"date_created":"2026-12-21T09:00:00.000-05:00"},
				{"id":124,"status":"in_process","external_reference":"otro","transaction_amount":5}]}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer api.Close()

	mp := MercadoPago{Token: "TEST-token", Base: api.URL, URLAvisos: "https://diverley.co/api/pagos/mercadopago", TextoExtracto: "DIVERLEY"}
	ctx := context.Background()

	ini, err := mp.Iniciar(ctx, Cobro{PagoID: "pago-1", Descripcion: "Plan", Valor: 120000, Volver: "https://diverley.co/admin/suscripcion?pago=pago-1"})
	if err != nil {
		t.Fatal(err)
	}
	// Con llave TEST- se paga en el checkout de pruebas.
	if ini.Estado != Pendiente || ini.Referencia != "pref-1" || !strings.Contains(ini.URL, "sandbox.") {
		t.Fatalf("inicio: %+v", ini)
	}
	if recibida.ExternalReference != "pago-1" || recibida.Items[0].UnitPrice != 120000 || recibida.Items[0].CurrencyID != "COP" ||
		recibida.AutoReturn != "approved" || recibida.NotificationURL == "" || recibida.StatementDesc != "DIVERLEY" {
		t.Fatalf("preferencia: %+v", recibida)
	}

	// En local (http) no hay aviso ni regreso automático: se confirma al volver.
	local := mp
	local.URLAvisos = "http://localhost:3000/api/pagos/mercadopago"
	if _, err := local.Iniciar(ctx, Cobro{PagoID: "pago-2", Descripcion: "Plan", Valor: 1, Volver: "http://localhost:3000/admin/suscripcion?pago=pago-2"}); err != nil {
		t.Fatal(err)
	}
	if recibida.NotificationURL != "" || recibida.AutoReturn != "" || recibida.BackURLs["success"] == "" {
		t.Fatalf("preferencia local: %+v", recibida)
	}

	// Con llave de producción (o de un vendedor de prueba), el checkout normal.
	real := mp
	real.Token = "APP_USR-token"
	if ini, err := real.Iniciar(ctx, Cobro{PagoID: "pago-3", Descripcion: "Plan", Valor: 1}); err != nil || strings.Contains(ini.URL, "sandbox.") {
		t.Fatalf("checkout normal: %+v %v", ini, err)
	}

	c, err := mp.Consultar(ctx, "123")
	if err != nil {
		t.Fatal(err)
	}
	if c.ID != "123" || c.Estado != Aprobado || c.Referencia != "pago-1" || c.Valor != 120000 || c.Moneda != "COP" || c.Fecha.IsZero() {
		t.Fatalf("consulta: %+v", c)
	}

	cs, err := mp.Buscar(ctx, "pago-1")
	if err != nil {
		t.Fatal(err)
	}
	if len(cs) != 1 || cs[0].Estado != Rechazado {
		t.Fatalf("búsqueda: %+v", cs)
	}

	if _, err := (MercadoPago{Token: "malo", Base: api.URL}).Consultar(ctx, "123"); err == nil {
		t.Fatal("con un token malo debía fallar")
	}
}

func TestAvisoValido(t *testing.T) {
	mp := MercadoPago{SecretoAvisos: "secreto"}
	firmar := func(manifiesto string) string {
		mac := hmac.New(sha256.New, []byte("secreto"))
		mac.Write([]byte(manifiesto))
		return hex.EncodeToString(mac.Sum(nil))
	}
	r := httptest.NewRequest("POST", "/api/pagos/mercadopago?data.id=123&type=payment", nil)
	r.Header.Set("x-request-id", "req-1")
	r.Header.Set("x-signature", "ts=1704908010,v1="+firmar("id:123;request-id:req-1;ts:1704908010;"))
	if !mp.AvisoValido(r, "123") {
		t.Fatal("la firma correcta debía pasar")
	}
	if mp.AvisoValido(r, "999") {
		t.Fatal("con otro id no debía pasar")
	}
	r.Header.Set("x-signature", "ts=1704908010,v1=abc")
	if mp.AvisoValido(r, "123") {
		t.Fatal("una firma falsa no debía pasar")
	}
	if !(MercadoPago{}).AvisoValido(r, "123") {
		t.Fatal("sin clave secreta se acepta (el pago se consulta en la API)")
	}
}

func TestElegir(t *testing.T) {
	ahora := time.Now()
	c, _ := Elegir([]Consulta{{Estado: Rechazado, Fecha: ahora}, {Estado: Aprobado, Fecha: ahora.Add(-time.Hour)}})
	if c.Estado != Aprobado {
		t.Fatalf("debía elegir el aprobado: %+v", c)
	}
	c, _ = Elegir([]Consulta{{Estado: Rechazado, Fecha: ahora.Add(-time.Hour)}, {Estado: Pendiente, Fecha: ahora}})
	if c.Estado != Pendiente {
		t.Fatalf("debía elegir el más reciente: %+v", c)
	}
	if _, ok := Elegir(nil); ok {
		t.Fatal("sin pagos no hay elegido")
	}
}
