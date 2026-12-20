package api_test

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
)

// El administrador de la plataforma ve y administra todas las empresas; las
// empresas no pueden entrar a su panel y su sesión no sirve en el de ellas.
func TestPlataforma(t *testing.T) {
	pool := prepararBase(t)
	s := api.Nuevo(api.Opciones{DB: pool, Secreto: "prueba"})
	ctx := context.Background()
	if err := s.AsegurarAdminPlataforma(ctx, "dueno@diverley.test", "clave-primera"); err != nil {
		t.Fatal(err)
	}
	if err := s.AsegurarAdminPlataforma(ctx, "Dueno@Diverley.test", "clave-segunda"); err != nil {
		t.Fatal(err)
	}
	if err := s.AsegurarAdminPlataforma(ctx, "dueno@diverley.test", "corta"); err == nil {
		t.Fatal("aceptó una clave corta")
	}
	srv := httptest.NewServer(s.Rutas())
	defer srv.Close()
	anonimo := &cliente{t: t, base: srv.URL + "/api"}

	// Una empresa que se registra sola.
	datos := anonimo.debe(201, "POST", "/registro", registro("900555666-1", "admin@cinco.co"))
	adminEmpresa := &cliente{t: t, base: anonimo.base, token: datos["token"].(string)}
	empresaRegistrada := datos["usuario"].(map[string]any)["empresa"].(map[string]any)["id"].(string)

	// Ingreso: la clave vieja ya no sirve; la nueva sí.
	anonimo.debe(401, "POST", "/auth/ingresar", map[string]any{"email": "dueno@diverley.test", "clave": "clave-primera"})
	datos = anonimo.debe(200, "POST", "/auth/ingresar", map[string]any{"email": "dueno@diverley.test", "clave": "clave-segunda"})
	if datos["usuario"].(map[string]any)["rol"] != "plataforma" {
		t.Fatalf("rol: %v", datos["usuario"])
	}
	dueno := &cliente{t: t, base: anonimo.base, token: datos["token"].(string)}
	dueno.debe(200, "GET", "/plataforma/yo", nil)

	// Cada uno en lo suyo.
	adminEmpresa.debe(403, "GET", "/plataforma/empresas", nil)
	anonimo.debe(401, "GET", "/plataforma/empresas", nil)
	dueno.debe(401, "GET", "/admin/resumen", nil)
	dueno.debe(401, "GET", "/app/ruta", nil)

	// Crear una empresa con su administrador (clave generada) y un pago a mano.
	nueva := dueno.debe(201, "POST", "/plataforma/empresas", map[string]any{
		"empresa":     map[string]any{"razonSocial": "Obras del Norte", "nit": "901222333-4", "ciudad": "Bogotá", "telefono": "6011234567"},
		"suscripcion": map[string]any{"planId": "profesional", "estado": "activa", "periodo": "anual", "fin": "2099-12-31", "pago": map[string]any{"valor": 1000000, "referencia": "Transferencia 123"}},
		"admin":       map[string]any{"nombre": "Marta Díaz", "email": "marta@norte.co"},
	})
	empresaID := nueva["empresa"].(map[string]any)["id"].(string)
	claveMarta := nueva["claveTemporal"].(string)
	codigo := nueva["empresa"].(map[string]any)["codigo"].(string)
	anonimo.debe(200, "POST", "/auth/ingresar", map[string]any{"email": "marta@norte.co", "clave": claveMarta})
	dueno.debe(409, "POST", "/plataforma/empresas", map[string]any{
		"empresa":     map[string]any{"razonSocial": "Copia", "nit": "901222333-4", "ciudad": "Cali", "telefono": "1"},
		"suscripcion": map[string]any{"planId": "basico", "estado": "prueba", "fin": "2099-01-01"},
		"admin":       map[string]any{"nombre": "X", "email": "x@copia.co"},
	})
	dueno.debe(400, "POST", "/plataforma/empresas", map[string]any{
		"empresa":     map[string]any{"razonSocial": "Sin fecha", "nit": "901000000-1", "ciudad": "Cali", "telefono": "1"},
		"suscripcion": map[string]any{"planId": "basico", "estado": "prueba"},
		"admin":       map[string]any{"nombre": "X", "email": "x@sinfecha.co"},
	})

	// Usuarios de la empresa: colaborador y segundo administrador.
	col := dueno.debe(201, "POST", "/plataforma/empresas/"+empresaID+"/usuarios", map[string]any{
		"rol": "colaborador", "nombre": "Pedro Gil", "documento": "1030405060", "cargo": "Oficial", "clave": "pedro-clave"})
	colID := col["id"].(string)
	anonimo.debe(200, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1030405060", "clave": "pedro-clave"})
	dueno.debe(409, "POST", "/plataforma/empresas/"+empresaID+"/usuarios", map[string]any{"rol": "colaborador", "nombre": "Otro", "documento": "1030405060"})
	dueno.debe(400, "POST", "/plataforma/empresas/"+empresaID+"/usuarios", map[string]any{"rol": "admin", "nombre": "Sin correo"})
	dueno.debe(404, "POST", "/plataforma/empresas/00000000-0000-0000-0000-000000000000/usuarios", map[string]any{"rol": "colaborador", "nombre": "A", "documento": "1"})

	det := dueno.debe(200, "GET", "/plataforma/empresas/"+empresaID, nil)
	admins := det["administradores"].([]any)
	if len(admins) != 1 || len(det["colaboradores"].([]any)) != 1 || det["suscripcion"].(map[string]any)["estado"] != "activa" {
		t.Fatalf("detalle: %v", det)
	}
	martaID := admins[0].(map[string]any)["id"].(string)
	if len(det["suscripcion"].(map[string]any)["pagos"].([]any)) != 1 {
		t.Fatalf("pagos: %v", det["suscripcion"])
	}

	// El único administrador no se puede quitar ni desactivar.
	dueno.debe(400, "DELETE", "/plataforma/usuarios/"+martaID, nil)
	dueno.debe(400, "PUT", "/plataforma/usuarios/"+martaID, map[string]any{"nombre": "Marta Díaz", "email": "marta@norte.co", "activo": false})

	// Editar, cambiar clave, desactivar y eliminar.
	dueno.debe(200, "PUT", "/plataforma/usuarios/"+colID, map[string]any{
		"nombre": "Pedro Gil Ruiz", "documento": "1030405060", "area": "Obra", "activo": false})
	anonimo.debe(403, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1030405060", "clave": "pedro-clave"})
	dueno.debe(200, "PUT", "/plataforma/usuarios/"+colID, map[string]any{"nombre": "Pedro Gil Ruiz", "documento": "1030405060", "activo": true})
	nuevaClave := dueno.debe(200, "POST", "/plataforma/usuarios/"+colID+"/clave", map[string]any{})["claveTemporal"].(string)
	anonimo.debe(200, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1030405060", "clave": nuevaClave})

	// Búsqueda en todas las empresas.
	todos := dueno.pedirLista("/plataforma/usuarios?q=pedro")
	if len(todos) != 1 || todos[0]["empresa"] != "Obras del Norte" {
		t.Fatalf("búsqueda: %v", todos)
	}
	if len(dueno.pedirLista("/plataforma/usuarios?rol=admin")) != 2 {
		t.Fatal("deberían ser 2 administradores en total")
	}

	// Suscripción a mano: la empresa registrada pasa a vencida.
	dueno.debe(200, "PUT", "/plataforma/empresas/"+empresaRegistrada+"/suscripcion", map[string]any{
		"planId": "basico", "estado": "cancelada", "periodo": "mensual", "fin": "2000-01-01"})
	dueno.debe(400, "PUT", "/plataforma/empresas/"+empresaRegistrada+"/suscripcion", map[string]any{
		"planId": "nada", "estado": "activa", "fin": "2099-01-01"})
	res := dueno.debe(200, "GET", "/plataforma/resumen", nil)
	if res["empresas"].(float64) != 2 || res["vencidas"].(float64) != 1 || res["activas"].(float64) != 1 ||
		res["ingresosTotal"].(float64) != 1000000 || res["colaboradores"].(float64) != 1 {
		t.Fatalf("resumen: %v", res)
	}
	if len(dueno.pedirLista("/plataforma/pagos")) != 1 || len(dueno.pedirLista("/plataforma/empresas")) != 2 {
		t.Fatal("listados incompletos")
	}

	// Editar y eliminar la empresa con todo lo suyo.
	dueno.debe(200, "PUT", "/plataforma/empresas/"+empresaID, map[string]any{"razonSocial": "Obras del Norte S.A.S.", "nit": "901222333-4", "ciudad": "Bogotá", "telefono": "6011234567"})
	dueno.debe(200, "DELETE", "/plataforma/empresas/"+empresaID, nil)
	dueno.debe(404, "GET", "/plataforma/empresas/"+empresaID, nil)
	anonimo.debe(401, "POST", "/auth/ingresar", map[string]any{"email": "marta@norte.co", "clave": claveMarta})
}

// pedirLista hace un GET que responde una lista.
func (c *cliente) pedirLista(ruta string) []map[string]any {
	c.t.Helper()
	req, _ := http.NewRequest("GET", c.base+ruta, nil)
	req.Header.Set("Authorization", "Bearer "+c.token)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	var lista []map[string]any
	if err := json.NewDecoder(res.Body).Decode(&lista); err != nil || res.StatusCode != 200 {
		c.t.Fatalf("GET %s: estado %d, %v", ruta, res.StatusCode, err)
	}
	return lista
}
