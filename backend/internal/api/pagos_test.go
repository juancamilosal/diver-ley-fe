package api_test

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/cobro"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/pagos"
)

// mpFalso imita la API de Mercado Pago: guarda preferencias y pagos.
type mpFalso struct {
	mu     sync.Mutex
	pagos  map[string]map[string]any
	prefer []map[string]any
}

func (f *mpFalso) pagar(id, referencia, estado string, valor float64) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.pagos[id] = map[string]any{"id": json.Number(id), "status": estado, "external_reference": referencia,
		"transaction_amount": valor, "currency_id": "COP", "date_created": time.Now().Format(time.RFC3339Nano)}
}

func (f *mpFalso) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()
	switch {
	case r.Method == "POST" && r.URL.Path == "/checkout/preferences":
		var p map[string]any
		_ = json.NewDecoder(r.Body).Decode(&p)
		f.prefer = append(f.prefer, p)
		_ = json.NewEncoder(w).Encode(map[string]any{"id": "pref", "init_point": "https://mp.test/checkout"})
	case r.URL.Path == "/v1/payments/search":
		res := []any{}
		for _, p := range f.pagos {
			if p["external_reference"] == r.URL.Query().Get("external_reference") {
				res = append(res, p)
			}
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"results": res})
	case strings.HasPrefix(r.URL.Path, "/v1/payments/"):
		p, ok := f.pagos[strings.TrimPrefix(r.URL.Path, "/v1/payments/")]
		if !ok {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		_ = json.NewEncoder(w).Encode(p)
	default:
		w.WriteHeader(http.StatusNotFound)
	}
}

// aviso manda un webhook firmado como lo hace Mercado Pago.
func aviso(t *testing.T, base, id, secreto string) int {
	t.Helper()
	ts := "1766300000"
	manifiesto := "id:" + id + ";request-id:req-" + id + ";ts:" + ts + ";"
	mac := hmac.New(sha256.New, []byte(secreto))
	mac.Write([]byte(manifiesto))
	cuerpo := `{"action":"payment.updated","type":"payment","data":{"id":"` + id + `"}}`
	req, _ := http.NewRequest("POST", base+"/pagos/mercadopago?data.id="+id+"&type=payment", strings.NewReader(cuerpo))
	req.Header.Set("x-request-id", "req-"+id)
	req.Header.Set("x-signature", "ts="+ts+",v1="+hex.EncodeToString(mac.Sum(nil)))
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	return res.StatusCode
}

func TestPagosMercadoPago(t *testing.T) {
	pool := prepararBase(t)
	mp := &mpFalso{pagos: map[string]map[string]any{}}
	apiMP := httptest.NewServer(mp)
	defer apiMP.Close()
	srv := httptest.NewServer(api.Nuevo(api.Opciones{
		DB: pool, Secreto: "prueba", URLPublica: "https://diverley.test/",
		Pagos: pagos.MercadoPago{Token: "TEST-x", Base: apiMP.URL, SecretoAvisos: "secreto",
			URLAvisos: "https://diverley.test/api/pagos/mercadopago"},
		Emisor: cobro.Emisor{Nombre: "Persona de Prueba", Documento: "C.C. 1.000.000"},
	}).Rutas())
	defer srv.Close()
	base := srv.URL + "/api"
	anonimo := &cliente{t: t, base: base}

	if cfg := anonimo.debe(200, "GET", "/pagos/config", nil); cfg["pasarela"] != "mercadopago" || cfg["sitioPruebas"] != false {
		t.Fatalf("config: %v", cfg)
	}
	precios := map[string]float64{}
	for _, p := range anonimo.debe(200, "GET", "/planes", nil)["planes"].([]any) {
		plan := p.(map[string]any)
		precios[plan["id"].(string)] = plan["precioMensual"].(float64)
	}

	// Registro pagando ya: la cuenta queda en prueba hasta que se apruebe el pago.
	datos := registro("900333444", "admin@pagos.co")
	datos["pagarAhora"] = true
	res := anonimo.debe(201, "POST", "/registro", datos)
	admin := &cliente{t: t, base: base, token: res["token"].(string)}
	pago1, _ := res["pagoId"].(string)
	if res["pagoUrl"] != "https://mp.test/checkout" || pago1 == "" || res["pagoEstado"] != "pendiente" {
		t.Fatalf("registro: %v", res)
	}
	pref := mp.prefer[0]
	if pref["external_reference"] != pago1 || pref["notification_url"] != "https://diverley.test/api/pagos/mercadopago" ||
		pref["back_urls"].(map[string]any)["success"] != "https://diverley.test/admin/suscripcion?pago="+pago1 {
		t.Fatalf("preferencia: %v", pref)
	}
	if su := admin.debe(200, "GET", "/admin/suscripcion", nil); su["estado"] != "prueba" {
		t.Fatalf("antes de pagar: %v", su)
	}
	if v := admin.debe(200, "POST", "/admin/pagos/"+pago1+"/verificar", nil); v["pagoEstado"] != "pendiente" {
		t.Fatalf("sin intentos sigue pendiente: %v", v)
	}

	// Primer intento rechazado; el segundo, aprobado.
	mp.pagar("1001", pago1, "rejected", precios["basico"])
	if c := aviso(t, base, "1001", "secreto"); c != 200 {
		t.Fatalf("aviso rechazado: %d", c)
	}
	if c := aviso(t, base, "1001", "otra"); c != 401 {
		t.Fatalf("una firma falsa debía dar 401: %d", c)
	}
	if v := admin.debe(200, "POST", "/admin/pagos/"+pago1+"/verificar", nil); v["pagoEstado"] != "rechazado" {
		t.Fatalf("rechazado: %v", v)
	}
	mp.pagar("1002", pago1, "approved", precios["basico"])
	if c := aviso(t, base, "1002", "secreto"); c != 200 {
		t.Fatalf("aviso aprobado: %d", c)
	}
	su := admin.debe(200, "GET", "/admin/suscripcion", nil)
	fin1 := su["fin"].(string)
	if su["estado"] != "activa" || su["cuentaCobro"] != true {
		t.Fatalf("después de pagar: %v", su)
	}
	// El aviso repetido o uno viejo no vuelven a sumar ni cambian el estado.
	aviso(t, base, "1002", "secreto")
	aviso(t, base, "1001", "secreto")
	su = admin.debe(200, "GET", "/admin/suscripcion", nil)
	p1 := su["pagos"].([]any)[0].(map[string]any)
	if su["fin"] != fin1 || p1["estado"] != "aprobado" || p1["numeroCobro"].(float64) != 1 || p1["idProveedor"] != "1002" {
		t.Fatalf("aviso repetido: %v", su)
	}

	// Pagos que no son de DiverLey se ignoran.
	mp.pagar("2001", "otra-cosa", "approved", 5000)
	mp.pagar("2002", "00000000-0000-0000-0000-000000000000", "approved", 5000)
	if aviso(t, base, "2001", "secreto") != 200 || aviso(t, base, "2002", "secreto") != 200 {
		t.Fatal("los pagos ajenos debían responder 200")
	}

	// Si el valor pagado no coincide, no se activa nada.
	res = admin.debe(200, "POST", "/admin/suscripcion/pagar", map[string]any{"planId": "profesional", "periodo": "anual"})
	pago2 := res["pagoId"].(string)
	if res["pagoUrl"] == nil || res["estado"] != "activa" {
		t.Fatalf("pagar: %v", res)
	}
	mp.pagar("1003", pago2, "approved", 1000)
	if c := aviso(t, base, "1003", "secreto"); c != 500 {
		t.Fatalf("valor distinto debía dar 500: %d", c)
	}
	if su := admin.debe(200, "GET", "/admin/suscripcion", nil); su["plan"].(map[string]any)["id"] != "basico" {
		t.Fatalf("no debía cambiar de plan: %v", su)
	}

	// Renovar el mismo plan suma desde el final, y se confirma al volver
	// de la pasarela (sin aviso).
	res = admin.debe(200, "POST", "/admin/suscripcion/pagar", map[string]any{"planId": "basico", "periodo": "mensual"})
	pago3 := res["pagoId"].(string)
	mp.pagar("1004", pago3, "approved", precios["basico"])
	v := admin.debe(200, "POST", "/admin/pagos/"+pago3+"/verificar", nil)
	f1, _ := time.Parse(time.RFC3339Nano, fin1)
	f2, _ := time.Parse(time.RFC3339Nano, v["fin"].(string))
	if v["pagoEstado"] != "aprobado" || !f2.Equal(f1.AddDate(0, 1, 0)) {
		t.Fatalf("renovación: %v (antes %s)", v, fin1)
	}

	// Cuenta de cobro en PDF, solo de los pagos aprobados de la propia empresa.
	pdf := func(token, ruta string) (int, []byte) {
		req, _ := http.NewRequest("GET", base+ruta, nil)
		req.Header.Set("Authorization", "Bearer "+token)
		r, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer r.Body.Close()
		b, _ := io.ReadAll(r.Body)
		return r.StatusCode, b
	}
	if c, b := pdf(admin.token, "/admin/pagos/"+pago1+"/cuenta-cobro"); c != 200 || !bytes.HasPrefix(b, []byte("%PDF-")) {
		t.Fatalf("cuenta de cobro: %d", c)
	}
	if c, _ := pdf(admin.token, "/admin/pagos/"+pago2+"/cuenta-cobro"); c != 404 {
		t.Fatalf("un pago sin aprobar no tiene cuenta de cobro: %d", c)
	}
	otra := anonimo.debe(201, "POST", "/registro", registro("900555666", "admin@otra.co"))
	otroAdmin := &cliente{t: t, base: base, token: otra["token"].(string)}
	if c, _ := pdf(otroAdmin.token, "/admin/pagos/"+pago1+"/cuenta-cobro"); c != 404 {
		t.Fatalf("otra empresa no debía ver la cuenta de cobro: %d", c)
	}
	otroAdmin.debe(404, "POST", "/admin/pagos/"+pago1+"/verificar", nil)

	// Un reembolso queda marcado, sin tocar la suscripción.
	mp.pagar("1002", pago1, "refunded", precios["basico"])
	aviso(t, base, "1002", "secreto")
	var estado string
	if err := pool.QueryRow(context.Background(), `select estado from pagos where id = $1`, pago1).Scan(&estado); err != nil || estado != "reembolsado" {
		t.Fatalf("reembolso: %s %v", estado, err)
	}
	if su := admin.debe(200, "GET", "/admin/suscripcion", nil); su["estado"] != "activa" {
		t.Fatalf("el reembolso no cambia la suscripción sola: %v", su)
	}
}

func TestRegistroPagandoSimulado(t *testing.T) {
	pool := prepararBase(t)
	srv := httptest.NewServer(api.Nuevo(api.Opciones{DB: pool, Secreto: "prueba"}).Rutas())
	defer srv.Close()
	anonimo := &cliente{t: t, base: srv.URL + "/api"}
	datos := registro("900777888", "admin@sim.co")
	datos["pagarAhora"] = true
	res := anonimo.debe(201, "POST", "/registro", datos)
	if res["pagoUrl"] != nil || res["pagoEstado"] != "aprobado" {
		t.Fatalf("registro simulado: %v", res)
	}
	admin := &cliente{t: t, base: anonimo.base, token: res["token"].(string)}
	su := admin.debe(200, "GET", "/admin/suscripcion", nil)
	if su["estado"] != "activa" || su["pasarela"] != "simulado" || su["cuentaCobro"] != false {
		t.Fatalf("suscripción: %v", su)
	}
}

// El servicio de pruebas comparte la base con producción: sus pagos quedan
// marcados, no toman número de cuenta de cobro y producción no los procesa.
func TestPagosDePruebaCompartenBase(t *testing.T) {
	pool := prepararBase(t)
	mpPrueba := &mpFalso{pagos: map[string]map[string]any{}}
	mpReal := &mpFalso{pagos: map[string]map[string]any{}}
	apiPrueba, apiReal := httptest.NewServer(mpPrueba), httptest.NewServer(mpReal)
	defer apiPrueba.Close()
	defer apiReal.Close()
	emisor := cobro.Emisor{Nombre: "Persona de Prueba", Documento: "C.C. 1.000.000"}
	servicio := func(base string, prueba bool) string {
		srv := httptest.NewServer(api.Nuevo(api.Opciones{
			DB: pool, Secreto: "prueba", URLPublica: "https://diverley.test", Emisor: emisor, SitioPruebas: prueba,
			Pagos: pagos.MercadoPago{Token: "TEST-x", Base: base},
		}).Rutas())
		t.Cleanup(srv.Close)
		return srv.URL + "/api"
	}
	basePrueba, baseReal := servicio(apiPrueba.URL, true), servicio(apiReal.URL, false)

	// La misma empresa entra por los dos servicios (misma base, mismo secreto).
	res := (&cliente{t: t, base: basePrueba}).debe(201, "POST", "/registro", registro("900121212", "admin@comparte.co"))
	enPrueba := &cliente{t: t, base: basePrueba, token: res["token"].(string)}
	enReal := &cliente{t: t, base: baseReal, token: res["token"].(string)}
	var precio float64
	for _, p := range enPrueba.debe(200, "GET", "/planes", nil)["planes"].([]any) {
		if p.(map[string]any)["id"] == "basico" {
			precio = p.(map[string]any)["precioMensual"].(float64)
		}
	}

	// Pago de prueba aprobado en el servicio de pruebas.
	pagoPrueba := enPrueba.debe(200, "POST", "/admin/suscripcion/pagar", map[string]any{"planId": "basico", "periodo": "mensual"})["pagoId"].(string)
	mpPrueba.pagar("7001", pagoPrueba, "approved", precio)
	if aviso(t, basePrueba, "7001", "") != 200 {
		t.Fatal("aviso de prueba")
	}

	// Un pago real pendiente en producción.
	pagoReal := enReal.debe(200, "POST", "/admin/suscripcion/pagar", map[string]any{"planId": "basico", "periodo": "mensual"})["pagoId"].(string)

	// Producción no toca el pago de prueba aunque su Mercado Pago lo nombre, y
	// el de pruebas no toca el real.
	mpReal.pagar("8001", pagoPrueba, "refunded", precio)
	mpPrueba.pagar("7002", pagoReal, "approved", precio)
	if aviso(t, baseReal, "8001", "") != 200 || aviso(t, basePrueba, "7002", "") != 200 {
		t.Fatal("los avisos ajenos deben responder 200")
	}

	su := enReal.debe(200, "GET", "/admin/suscripcion", nil)
	estados := map[string]map[string]any{}
	for _, p := range su["pagos"].([]any) {
		estados[p.(map[string]any)["id"].(string)] = p.(map[string]any)
	}
	if p := estados[pagoPrueba]; p["estado"] != "aprobado" || p["prueba"] != true || p["numeroCobro"] != nil {
		t.Fatalf("pago de prueba: %v", p)
	}
	if p := estados[pagoReal]; p["estado"] != "pendiente" || p["prueba"] != false {
		t.Fatalf("pago real: %v", p)
	}

	// El pago real aprobado sí toma el primer número de cuenta de cobro.
	mpReal.pagar("8002", pagoReal, "approved", precio)
	aviso(t, baseReal, "8002", "")
	var numero *int
	if err := pool.QueryRow(context.Background(), `select numero_cobro from pagos where id = $1`, pagoReal).Scan(&numero); err != nil || numero == nil || *numero != 1 {
		t.Fatalf("número del pago real: %v %v", numero, err)
	}

	// La cuenta de cobro del pago de prueba existe, marcada como de prueba.
	req, _ := http.NewRequest("GET", basePrueba+"/admin/pagos/"+pagoPrueba+"/cuenta-cobro", nil)
	req.Header.Set("Authorization", "Bearer "+enPrueba.token)
	r, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	r.Body.Close()
	if r.StatusCode != 200 || !strings.Contains(r.Header.Get("Content-Disposition"), "cuenta-de-cobro-prueba.pdf") {
		t.Fatalf("cuenta de cobro de prueba: %d %s", r.StatusCode, r.Header.Get("Content-Disposition"))
	}
}
