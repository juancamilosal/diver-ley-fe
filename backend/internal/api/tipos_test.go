package api_test

import (
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
)

// Los ocho tipos de pregunta se guardan en temas y evaluaciones, llegan sin
// clave a quien presenta y se califican en el servidor.
func TestTiposDePregunta(t *testing.T) {
	pool := prepararBase(t)
	srv := httptest.NewServer(api.Nuevo(api.Opciones{DB: pool, Secreto: "prueba"}).Rutas())
	defer srv.Close()
	anonimo := &cliente{t: t, base: srv.URL + "/api"}
	datos := anonimo.debe(201, "POST", "/registro", registro("900333444-5", "admin@tipos.co"))
	admin := &cliente{t: t, base: anonimo.base, token: datos["token"].(string)}
	codigo := datos["usuario"].(map[string]any)["empresa"].(map[string]any)["codigo"].(string)

	preguntas := []any{
		map[string]any{"tipo": "opcion", "tema": "A", "enunciado": "Una", "opciones": []string{"sí", "no", "quizá"}, "correcta": 0},
		map[string]any{"tipo": "vf", "tema": "A", "enunciado": "Es falso", "correcta": 1},
		map[string]any{"tipo": "completar", "tema": "A", "enunciado": "El ciclo ___", "opciones": []string{"PHVA", "ABC"}, "correcta": 0},
		map[string]any{"tipo": "ordenar", "tema": "B", "enunciado": "Ordena", "opciones": []string{"uno", "dos", "tres", "cuatro"}},
		map[string]any{"tipo": "multiple", "tema": "B", "enunciado": "Marca las vocales", "opciones": []string{"a", "b", "e", "z"}, "correctas": []int{0, 2}},
		map[string]any{"tipo": "arrastrar", "tema": "B", "enunciado": "Se reporta en ___ días y se investiga en ___", "opciones": []string{"2", "15", "30"}, "correctas": []int{0, 1}},
		map[string]any{"tipo": "emparejar", "tema": "C", "enunciado": "Relaciona", "opciones": []string{"blanca", "negra", "verde"}, "grupos": []string{"aprovechables", "no aprovechables", "orgánicos"}},
		map[string]any{"tipo": "clasificar", "tema": "C", "enunciado": "Clasifica", "opciones": []string{"cartón", "servilleta", "botella"}, "grupos": []string{"blanca", "negra"}, "correctas": []int{0, 1, 0}},
	}
	// La respuesta correcta de cada pregunta, dicha con textos.
	clave := map[string]any{
		"Una": "sí", "Es falso": "Falso", "El ciclo ___": "PHVA",
		"Ordena":            []string{"uno", "dos", "tres", "cuatro"},
		"Marca las vocales": []string{"a", "e"},
		"Se reporta en ___ días y se investiga en ___": []string{"2", "15"},
		"Relaciona": map[string]string{"blanca": "aprovechables", "negra": "no aprovechables", "verde": "orgánicos"},
		"Clasifica": map[string]string{"cartón": "blanca", "servilleta": "negra", "botella": "blanca"},
	}

	// En un tema: se guardan y vuelven con su clave para el administrador.
	sinTema := make([]any, len(preguntas))
	for i, p := range preguntas {
		q := map[string]any{}
		for k, v := range p.(map[string]any) {
			if k != "tema" {
				q[k] = v
			}
		}
		sinTema[i] = q
	}
	tema := admin.debe(201, "POST", "/admin/temas", map[string]any{
		"titulo": "Todos los tipos", "tipo": "norma", "publicado": true,
		"lecciones": []any{map[string]any{"titulo": "Una de cada una", "preguntas": sinTema}},
	})
	guardadas := tema["lecciones"].([]any)[0].(map[string]any)["preguntas"].([]any)
	if len(guardadas) != 8 {
		t.Fatalf("se guardaron %d preguntas", len(guardadas))
	}
	multiple := guardadas[4].(map[string]any)
	if multiple["tipo"] != "multiple" || len(multiple["correctas"].([]any)) != 2 {
		t.Fatalf("selección múltiple: %v", multiple)
	}
	if g := guardadas[7].(map[string]any); len(g["grupos"].([]any)) != 2 || len(g["correctas"].([]any)) != 3 {
		t.Fatalf("clasificar: %v", g)
	}
	// Preguntas mal armadas no se guardan.
	for _, mala := range []map[string]any{
		{"tipo": "multiple", "enunciado": "x", "opciones": []string{"a", "b", "c"}},
		{"tipo": "arrastrar", "enunciado": "sin espacios", "opciones": []string{"a", "b"}, "correctas": []int{0}},
		{"tipo": "emparejar", "enunciado": "x", "opciones": []string{"a", "b"}, "grupos": []string{"A"}},
		{"tipo": "clasificar", "enunciado": "x", "opciones": []string{"a", "b"}, "grupos": []string{"X", "Y"}, "correctas": []int{0, 5}},
	} {
		admin.debe(400, "POST", "/admin/temas", map[string]any{
			"titulo": "Malo", "tipo": "norma",
			"lecciones": []any{map[string]any{"titulo": "L", "preguntas": []any{mala}}},
		})
	}

	// En una evaluación.
	ev := admin.debe(201, "POST", "/admin/evaluaciones", map[string]any{
		"titulo": "Todos los tipos", "duracionMin": 10, "puntajeMinimo": 100, "intentosMax": 2, "publicada": true,
		"preguntas": preguntas,
	})
	evID := ev["id"].(string)
	col := admin.debe(201, "POST", "/admin/colaboradores", map[string]any{"nombre": "Luz Mora", "documento": "1010101010", "clave": "Clave1234"})
	_ = col
	sesion := anonimo.debe(200, "POST", "/auth/ingresar-codigo", map[string]any{"codigo": codigo, "documento": "1010101010", "clave": "Clave1234"})
	colab := &cliente{t: t, base: anonimo.base, token: sesion["token"].(string)}

	indice := func(lista []any, texto string) int {
		for i, o := range lista {
			if o == texto {
				return i
			}
		}
		t.Fatalf("no está %q en %v", texto, lista)
		return -1
	}
	// responder arma la respuesta correcta (o una equivocada) con lo que ve el colaborador.
	responder := func(visibles []any, bien bool) map[string]any {
		r := map[string]any{}
		for _, v := range visibles {
			p := v.(map[string]any)
			opciones, _ := p["opciones"].([]any)
			grupos, _ := p["grupos"].([]any)
			var resp []int
			switch c := clave[p["enunciado"].(string)].(type) {
			case string:
				resp = []int{indice(opciones, c)}
			case []string:
				for _, texto := range c {
					resp = append(resp, indice(opciones, texto))
				}
			case map[string]string:
				for _, o := range opciones {
					resp = append(resp, indice(grupos, c[o.(string)]))
				}
			}
			if !bien {
				// Se daña cada respuesta: otra opción, o la lista al revés.
				if len(resp) == 1 {
					resp[0] = (resp[0] + 1) % len(opciones)
				} else if p["tipo"] == "multiple" {
					resp = resp[:1]
				} else {
					resp[0], resp[len(resp)-1] = resp[len(resp)-1], resp[0]
					if p["tipo"] == "clasificar" {
						resp = []int{1, 1, 1}
					}
				}
			}
			r[p["id"].(string)] = resp
		}
		return r
	}

	inicio := colab.debe(200, "POST", "/app/evaluaciones/"+evID+"/iniciar", nil)
	visibles := inicio["preguntas"].([]any)
	crudo, _ := json.Marshal(visibles)
	if strings.Contains(string(crudo), "correcta") || strings.Contains(string(crudo), "explicacion") {
		t.Fatalf("la evaluación en curso no debe traer la clave: %s", crudo)
	}
	if len(visibles) != 8 {
		t.Fatalf("llegaron %d preguntas", len(visibles))
	}
	for _, v := range visibles {
		p := v.(map[string]any)
		if p["tipo"] == "ordenar" {
			o := p["opciones"].([]any)
			if o[0] == "uno" && o[1] == "dos" && o[2] == "tres" && o[3] == "cuatro" {
				t.Fatal("ordenar llegó ya ordenada")
			}
		}
	}
	// Primer intento con todo mal: 0 %.
	rev := colab.debe(200, "POST", "/app/intentos/"+inicio["intentoId"].(string)+"/enviar", map[string]any{"respuestas": responder(visibles, false)})
	if cal := rev["calificacion"].(map[string]any); cal["aciertos"].(float64) != 0 {
		t.Fatalf("todo mal debería dar 0 aciertos: %v", cal)
	}
	// Segundo intento con todo bien: 100 %, y la revisión trae la clave.
	inicio = colab.debe(200, "POST", "/app/evaluaciones/"+evID+"/iniciar", nil)
	visibles = inicio["preguntas"].([]any)
	rev = colab.debe(200, "POST", "/app/intentos/"+inicio["intentoId"].(string)+"/enviar", map[string]any{"respuestas": responder(visibles, true)})
	cal := rev["calificacion"].(map[string]any)
	if cal["puntaje"].(float64) != 100 || cal["aprobado"] != true || len(cal["porTema"].([]any)) != 3 {
		t.Fatalf("todo bien debería dar 100: %v", cal)
	}
	for _, v := range rev["preguntas"].([]any) {
		p := v.(map[string]any)
		if p["acerto"] != true || p["respuesta"] == nil || p["tipo"] == "" {
			t.Fatalf("revisión: %v", p)
		}
	}
	// Resultados del administrador: 8 preguntas, cada una con 2 respuestas y 1 acierto.
	res := admin.debe(200, "GET", "/admin/evaluaciones/"+evID+"/resultados", nil)
	porPregunta := res["preguntas"].([]any)
	if len(porPregunta) != 8 {
		t.Fatalf("resultados: %v", porPregunta)
	}
	for _, v := range porPregunta {
		p := v.(map[string]any)
		if p["respuestas"].(float64) != 2 || p["aciertos"].(float64) != 1 || p["tipo"] == "" {
			t.Fatalf("resultado por pregunta: %v", p)
		}
	}
}
