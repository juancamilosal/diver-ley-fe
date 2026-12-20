package api_test

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/db"
)

// Las pruebas de la API necesitan una base PostgreSQL vacía para pruebas:
// DATABASE_URL_PRUEBA=postgres://... go test ./...
// La base se borra al empezar.
func prepararBase(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("DATABASE_URL_PRUEBA")
	if url == "" {
		t.Skip("sin DATABASE_URL_PRUEBA: se omiten las pruebas con base de datos")
	}
	ctx := context.Background()
	pool, err := db.Conectar(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `drop schema public cascade; create schema public`); err != nil {
		t.Fatal(err)
	}
	if err := db.Migrar(ctx, pool); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pool.Close)
	return pool
}

type cliente struct {
	t     *testing.T
	base  string
	token string
}

func (c *cliente) pedir(metodo, ruta string, cuerpo any) (int, map[string]any) {
	c.t.Helper()
	var r io.Reader
	if cuerpo != nil {
		b, _ := json.Marshal(cuerpo)
		r = bytes.NewReader(b)
	}
	req, _ := http.NewRequest(metodo, c.base+ruta, r)
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	var datos map[string]any
	_ = json.NewDecoder(res.Body).Decode(&datos)
	return res.StatusCode, datos
}

func (c *cliente) debe(estado int, metodo, ruta string, cuerpo any) map[string]any {
	c.t.Helper()
	got, datos := c.pedir(metodo, ruta, cuerpo)
	if got != estado {
		c.t.Fatalf("%s %s: estado %d (quería %d): %v", metodo, ruta, got, estado, datos)
	}
	return datos
}

func registro(nit, email string) map[string]any {
	return map[string]any{
		"empresa": map[string]any{"razonSocial": "Empresa " + nit, "nit": nit, "sector": "Construcción",
			"ciudad": "Medellín", "telefono": "3001234567", "numEmpleados": "11 a 50"},
		"admin":   map[string]any{"nombre": "Admin", "email": email, "clave": "clave-segura"},
		"planId":  "basico",
		"periodo": "mensual",
	}
}

func TestFlujoCompleto(t *testing.T) {
	pool := prepararBase(t)
	srv := httptest.NewServer(api.Nuevo(api.Opciones{DB: pool, Secreto: "prueba"}).Rutas())
	defer srv.Close()
	anonimo := &cliente{t: t, base: srv.URL + "/api"}

	// Registro de la empresa: queda en prueba gratis.
	datos := anonimo.debe(201, "POST", "/registro", registro("900111222", "admin@uno.co"))
	admin := &cliente{t: t, base: anonimo.base, token: datos["token"].(string)}
	usuario := datos["usuario"].(map[string]any)
	codigo := usuario["empresa"].(map[string]any)["codigo"].(string)
	if usuario["rol"] != "admin" || len(codigo) != 6 {
		t.Fatalf("usuario inesperado: %v", usuario)
	}
	anonimo.debe(409, "POST", "/registro", registro("900111222", "otro@uno.co"))
	anonimo.debe(400, "POST", "/registro", registro("abc", "x@uno.co"))
	anonimo.debe(400, "POST", "/registro", registro("900111222-3", "x@uno.co"))
	anonimo.debe(400, "POST", "/registro", registro("90011122", "x@uno.co"))
	su := admin.debe(200, "GET", "/admin/suscripcion", nil)
	if su["estado"] != "prueba" || su["vigente"] != true {
		t.Fatalf("suscripción: %v", su)
	}

	// Colaborador con clave temporal.
	datos = admin.debe(201, "POST", "/admin/colaboradores", map[string]any{
		"nombre": "Ana Ruiz", "documento": "1020304050", "cargo": "Operaria", "area": "Planta"})
	clave := datos["claveTemporal"].(string)
	colabID := datos["colaborador"].(map[string]any)["id"].(string)
	admin.debe(409, "POST", "/admin/colaboradores", map[string]any{"nombre": "Otra", "documento": "1020304050"})

	// Tema con dos lecciones.
	tema := admin.debe(201, "POST", "/admin/temas", map[string]any{
		"titulo": "Trabajo en alturas", "norma": "Res. 4272 de 2021", "tipo": "norma", "publicado": true,
		"lecciones": []any{
			map[string]any{"titulo": "Lo básico", "preguntas": []any{
				map[string]any{"tipo": "vf", "enunciado": "El arnés es obligatorio", "correcta": 0, "explicacion": "Sí", "fuente": "Res. 4272"},
				map[string]any{"tipo": "opcion", "enunciado": "¿Desde qué altura?", "opciones": []string{"2 m", "5 m"}, "correcta": 0},
			}},
			map[string]any{"titulo": "Rescate", "preguntas": []any{
				map[string]any{"tipo": "ordenar", "enunciado": "Ordena", "opciones": []string{"Uno", "Dos", "Tres"}},
			}},
		},
	})
	if tema["totalPreguntas"].(float64) != 3 {
		t.Fatalf("tema: %v", tema)
	}

	// El colaborador entra con el código de la empresa.
	anonimo.debe(401, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1020304050", "clave": "mala"})
	datos = anonimo.debe(200, "POST", "/auth/ingresar-codigo", map[string]any{
		"codigo": strings.ToLower(codigo), "documento": "1020304050", "clave": clave})
	colab := &cliente{t: t, base: anonimo.base, token: datos["token"].(string)}

	// La contraseña que puso el administrador es provisional: crea la suya sin la actual.
	if yo := colab.debe(200, "GET", "/yo", nil); yo["claveProvisional"] != true {
		t.Fatalf("debería tener contraseña provisional: %v", yo)
	}
	colab.debe(400, "PUT", "/yo/clave", map[string]any{"nueva": "corta"})
	colab.debe(400, "PUT", "/yo/clave", map[string]any{"nueva": clave})
	colab.debe(200, "PUT", "/yo/clave", map[string]any{"nueva": "mi-clave-propia"})
	if yo := colab.debe(200, "GET", "/yo", nil); yo["claveProvisional"] != false {
		t.Fatalf("ya creó su contraseña: %v", yo)
	}
	// Desde ahí sí se pide la actual.
	colab.debe(400, "PUT", "/yo/clave", map[string]any{"nueva": "otra-clave-mas"})
	colab.debe(400, "PUT", "/yo/clave", map[string]any{"actual": "mala", "nueva": "otra-clave-mas"})
	anonimo.debe(401, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1020304050", "clave": clave})
	anonimo.debe(200, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1020304050", "clave": "mi-clave-propia"})
	// Si el administrador la restablece, vuelve a ser provisional.
	admin.debe(200, "POST", "/admin/colaboradores/"+colabID+"/clave", nil)
	if yo := colab.debe(200, "GET", "/yo", nil); yo["claveProvisional"] != true {
		t.Fatalf("restablecida debería ser provisional: %v", yo)
	}
	colab.debe(200, "PUT", "/yo/clave", map[string]any{"nueva": "mi-clave-propia"})

	// Permisos por rol.
	colab.debe(403, "GET", "/admin/colaboradores", nil)
	admin.debe(403, "GET", "/app/ruta", nil)

	ruta := colab.debe(200, "GET", "/app/ruta", nil)
	lecciones := ruta["temas"].([]any)[0].(map[string]any)["lecciones"].([]any)
	l1 := lecciones[0].(map[string]any)
	l2 := lecciones[1].(map[string]any)
	if l1["estado"] != "actual" || l2["estado"] != "bloqueada" {
		t.Fatalf("estados: %v %v", l1, l2)
	}
	colab.debe(403, "GET", "/app/lecciones/"+l2["id"].(string), nil)
	colab.debe(200, "GET", "/app/lecciones/"+l1["id"].(string), nil)
	fin := colab.debe(200, "POST", "/app/lecciones/"+l1["id"].(string)+"/completar", map[string]any{"aciertosPrimeraVez": 2})
	if fin["xp"].(float64) != 14 || fin["progreso"].(map[string]any)["racha"].(float64) != 1 {
		t.Fatalf("fin de lección: %v", fin)
	}
	ruta = colab.debe(200, "GET", "/app/ruta", nil)
	if ruta["temas"].([]any)[0].(map[string]any)["lecciones"].([]any)[1].(map[string]any)["estado"] != "actual" {
		t.Fatal("la segunda lección debería quedar desbloqueada")
	}
	fin = colab.debe(200, "POST", "/app/lecciones/"+l2["id"].(string)+"/completar", map[string]any{"aciertosPrimeraVez": 1})
	if fin["temaCompleto"] != true {
		t.Fatalf("el tema debería quedar completo: %v", fin)
	}

	// Evaluación: el colaborador no recibe las respuestas correctas.
	ev := admin.debe(201, "POST", "/admin/evaluaciones", map[string]any{
		"titulo": "Evaluación de alturas", "duracionMin": 5, "puntajeMinimo": 50, "intentosMax": 1, "publicada": true,
		"preguntas": []any{
			map[string]any{"tema": "Alturas", "enunciado": "¿Qué se usa?", "opciones": []string{"Arnés", "Nada"}, "correcta": 0},
			map[string]any{"tema": "Alturas", "enunciado": "¿Quién autoriza?", "opciones": []string{"Coordinador", "Nadie"}, "correcta": 0},
		},
	})
	evID := ev["id"].(string)
	inicio := colab.debe(200, "POST", "/app/evaluaciones/"+evID+"/iniciar", nil)
	crudo, _ := json.Marshal(inicio["preguntas"])
	if strings.Contains(string(crudo), "correcta") {
		t.Fatal("las preguntas en curso no deben traer la respuesta correcta")
	}
	// Volver a iniciar retoma el mismo intento.
	otra := colab.debe(200, "POST", "/app/evaluaciones/"+evID+"/iniciar", nil)
	if otra["intentoId"] != inicio["intentoId"] {
		t.Fatal("debería retomar el intento en curso")
	}
	respuestas := map[string]int{}
	for _, p := range inicio["preguntas"].([]any) {
		p := p.(map[string]any)
		for i, o := range p["opciones"].([]any) {
			if o == "Arnés" || o == "Coordinador" {
				respuestas[p["id"].(string)] = i
			}
		}
	}
	rev := colab.debe(200, "POST", "/app/intentos/"+inicio["intentoId"].(string)+"/enviar", map[string]any{"respuestas": respuestas})
	cal := rev["calificacion"].(map[string]any)
	if cal["puntaje"].(float64) != 100 || cal["aprobado"] != true {
		t.Fatalf("calificación: %v", cal)
	}
	colab.debe(409, "POST", "/app/intentos/"+inicio["intentoId"].(string)+"/enviar", map[string]any{"respuestas": respuestas})
	colab.debe(409, "POST", "/app/evaluaciones/"+evID+"/iniciar", nil)

	// Métricas del administrador.
	detalle := admin.debe(200, "GET", "/admin/colaboradores/"+colabID, nil)
	if detalle["avance"].(float64) != 100 || detalle["promedioEvaluaciones"].(float64) != 100 {
		t.Fatalf("detalle: %v", detalle)
	}
	resumen := admin.debe(200, "GET", "/admin/resumen", nil)
	if resumen["totales"].(map[string]any)["colaboradores"].(float64) != 1 {
		t.Fatalf("resumen: %v", resumen["totales"])
	}
	res := admin.debe(200, "GET", "/admin/evaluaciones/"+evID+"/resultados", nil)
	if len(res["preguntas"].([]any)) != 2 {
		t.Fatalf("resultados: %v", res)
	}
	perfil := colab.debe(200, "GET", "/app/perfil", nil)
	if len(perfil["certificados"].([]any)) != 1 || perfil["posicion"].(float64) != 1 {
		t.Fatalf("perfil: %v", perfil)
	}

	// Otra empresa no ve nada de la primera.
	datos = anonimo.debe(201, "POST", "/registro", registro("800999888", "admin@dos.co"))
	otroAdmin := &cliente{t: t, base: anonimo.base, token: datos["token"].(string)}
	otroAdmin.debe(404, "GET", "/admin/colaboradores/"+colabID, nil)
	otroAdmin.debe(404, "GET", "/admin/temas/"+tema["id"].(string), nil)
	otroAdmin.debe(404, "DELETE", "/admin/evaluaciones/"+evID, nil)

	// Editar el tema conserva el avance de la lección que sigue.
	tema = admin.debe(200, "GET", "/admin/temas/"+tema["id"].(string), nil)
	ls := tema["lecciones"].([]any)
	ls[0].(map[string]any)["titulo"] = "Lo básico (v2)"
	admin.debe(200, "PUT", "/admin/temas/"+tema["id"].(string), tema)
	detalle = admin.debe(200, "GET", "/admin/colaboradores/"+colabID, nil)
	if detalle["leccionesCompletadas"].(float64) != 2 {
		t.Fatalf("se perdió el avance al editar: %v", detalle["leccionesCompletadas"])
	}

	// Plan pagado: queda activo.
	su = admin.debe(200, "POST", "/admin/suscripcion/pagar", map[string]any{"planId": "profesional", "periodo": "anual"})
	if su["estado"] != "activa" || su["plan"].(map[string]any)["id"] != "profesional" || len(su["pagos"].([]any)) != 1 {
		t.Fatalf("pago: %v", su)
	}

	// Con la suscripción vencida el colaborador no puede estudiar.
	if _, err := pool.Exec(context.Background(), `update suscripciones set fin = now() - interval '1 day'`); err != nil {
		t.Fatal(err)
	}
	colab.debe(402, "GET", "/app/ruta", nil)

	// Desactivado no puede entrar; eliminado desaparece.
	admin.debe(200, "PUT", "/admin/colaboradores/"+colabID, map[string]any{
		"nombre": "Ana Ruiz", "documento": "1020304050", "activo": false})
	colab.debe(401, "GET", "/yo", nil)
	admin.debe(200, "DELETE", "/admin/colaboradores/"+colabID, nil)
	admin.debe(404, "GET", "/admin/colaboradores/"+colabID, nil)
}
