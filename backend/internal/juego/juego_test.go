package juego

import (
	"encoding/json"
	"sort"
	"strings"
	"testing"
	"time"
)

func TestXPLeccion(t *testing.T) {
	casos := []struct{ aciertos, total, xp int }{
		{5, 5, 20}, // 5 + 10 + 5 sin errores
		{4, 5, 13},
		{0, 5, 5},
		{9, 5, 20}, // no pasa del total
		{-1, 5, 5},
	}
	for _, c := range casos {
		if got := XPLeccion(c.aciertos, c.total); got != c.xp {
			t.Errorf("XPLeccion(%d, %d) = %d; quiero %d", c.aciertos, c.total, got, c.xp)
		}
	}
}

func fecha(s string) *time.Time {
	t, _ := time.Parse("2006-01-02", s)
	return &t
}

func bogota(s string) time.Time {
	t, _ := time.ParseInLocation("2006-01-02 15:04", s, Bogota)
	return t
}

func TestRacha(t *testing.T) {
	if got := NuevaRacha(0, nil, bogota("2026-12-10 08:00")); got != 1 {
		t.Errorf("primera práctica: %d", got)
	}
	if got := NuevaRacha(3, fecha("2026-12-09"), bogota("2026-12-10 08:00")); got != 4 {
		t.Errorf("día siguiente: %d", got)
	}
	if got := NuevaRacha(3, fecha("2026-12-10"), bogota("2026-12-10 20:00")); got != 3 {
		t.Errorf("mismo día: %d", got)
	}
	if got := NuevaRacha(3, fecha("2026-12-07"), bogota("2026-12-10 08:00")); got != 1 {
		t.Errorf("después de días sin practicar: %d", got)
	}
	// 11 p. m. en Bogotá ya es el día siguiente en UTC: cuenta la hora local.
	if got := NuevaRacha(2, fecha("2026-12-09"), bogota("2026-12-09 23:30")); got != 2 {
		t.Errorf("de noche en Bogotá: %d", got)
	}
	if got := RachaActual(5, fecha("2026-12-09"), bogota("2026-12-10 12:00")); got != 5 {
		t.Errorf("racha de ayer sigue: %d", got)
	}
	if got := RachaActual(5, fecha("2026-12-08"), bogota("2026-12-10 12:00")); got != 0 {
		t.Errorf("racha perdida: %d", got)
	}
}

func TestInicioSemana(t *testing.T) {
	// 20 dic 2026 es domingo: la semana empezó el lunes 14.
	got := InicioSemana(bogota("2026-12-20 10:00"))
	if got.Format("2006-01-02 15:04") != "2026-12-14 00:00" {
		t.Errorf("inicio de semana: %s", got)
	}
}

func TestCalificar(t *testing.T) {
	ps := []PreguntaEvaluacion{
		{ID: "a", Tema: "Alturas", Opciones: []string{"x", "y"}, Correcta: 0},
		{ID: "b", Tema: "Alturas", Opciones: []string{"x", "y"}, Correcta: 1},
		{ID: "c", Tema: "Emergencias", Opciones: []string{"x", "y", "z"}, Correcta: 2},
		{ID: "d", Opciones: []string{"x", "y"}, Correcta: 0},
	}
	c := Calificar(ps, map[string]Respuesta{"a": {0}, "b": {0}, "c": {2}}, 70)
	if c.Aciertos != 2 || c.Total != 4 || c.Puntaje != 50 || c.Aprobado || c.Nivel != "critico" {
		t.Fatalf("calificación inesperada: %+v", c)
	}
	if len(c.PorTema) != 3 || c.PorTema[0].Tema != "Alturas" || c.PorTema[0].Aciertos != 1 || c.PorTema[2].Tema != "General" {
		t.Fatalf("por tema inesperado: %+v", c.PorTema)
	}
	if c := Calificar(ps, map[string]Respuesta{"a": {0}, "b": {1}, "c": {2}, "d": {0}}, 70); !c.Aprobado || c.Nivel != "preparado" {
		t.Fatalf("todo bien debería aprobar: %+v", c)
	}
}

func TestValidarPregunta(t *testing.T) {
	ok := []Pregunta{
		{Tipo: TipoOpcion, Enunciado: "¿?", Opciones: []string{"a", "b"}, Correcta: 1},
		{Tipo: TipoVF, Enunciado: "Es así", Correcta: 0},
		{Tipo: TipoCompletar, Enunciado: "El ciclo ___", Opciones: []string{"PHVA", "ABC"}, Correcta: 0},
		{Tipo: TipoOrdenar, Enunciado: "Ordena", Opciones: []string{"1", "2", "3"}},
		{Tipo: TipoMultiple, Enunciado: "¿Cuáles?", Opciones: []string{"a", "b", "c"}, Correctas: []int{2, 0, 2}},
		{Tipo: TipoArrastrar, Enunciado: "El ___ va antes del ___", Opciones: []string{"permiso", "trabajo", "casco"}, Correctas: []int{0, 1}},
		{Tipo: TipoEmparejar, Enunciado: "Relaciona", Opciones: []string{"a", "b"}, Grupos: []string{"A", "B"}},
		{Tipo: TipoClasificar, Enunciado: "Clasifica", Opciones: []string{"a", "b", "c"}, Grupos: []string{"X", "Y"}, Correctas: []int{0, 1, 0}},
		{Enunciado: "Sin tipo es de una opción", Opciones: []string{"a", "b"}, Correcta: 0},
	}
	for _, p := range ok {
		p.Normalizar()
		if err := p.Validar(); err != nil {
			t.Errorf("%s debería ser válida: %v", p.Tipo, err)
		}
	}
	mal := []Pregunta{
		{Tipo: TipoOpcion, Enunciado: "", Opciones: []string{"a", "b"}},
		{Tipo: TipoOpcion, Enunciado: "x", Opciones: []string{"a", "b"}, Correcta: 2},
		{Tipo: TipoCompletar, Enunciado: "sin hueco", Opciones: []string{"a", "b"}},
		{Tipo: TipoOrdenar, Enunciado: "x", Opciones: []string{"1", "2"}},
		{Tipo: "otro", Enunciado: "x"},
		{Tipo: TipoMultiple, Enunciado: "x", Opciones: []string{"a", "b", "c"}},
		{Tipo: TipoMultiple, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Correctas: []int{3}},
		{Tipo: TipoArrastrar, Enunciado: "sin espacios", Opciones: []string{"a", "b"}, Correctas: []int{0}},
		{Tipo: TipoArrastrar, Enunciado: "___ y ___", Opciones: []string{"a", "b"}, Correctas: []int{0}},
		{Tipo: TipoEmparejar, Enunciado: "x", Opciones: []string{"a", "b"}, Grupos: []string{"A"}},
		{Tipo: TipoClasificar, Enunciado: "x", Opciones: []string{"a", "b"}, Grupos: []string{"X", "Y"}, Correctas: []int{0, 2}},
		{Tipo: TipoClasificar, Enunciado: "x", Opciones: []string{"a", "b"}, Grupos: []string{"X"}, Correctas: []int{0, 0}},
	}
	for _, p := range mal {
		p.Normalizar()
		if p.Validar() == nil {
			t.Errorf("debería fallar: %+v", p)
		}
	}
}

func TestAcierta(t *testing.T) {
	multiple := Pregunta{Tipo: TipoMultiple, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Correctas: []int{0, 2}}
	ordenar := Pregunta{Tipo: TipoOrdenar, Enunciado: "x", Opciones: []string{"uno", "dos", "tres"}}
	arrastrar := Pregunta{Tipo: TipoArrastrar, Enunciado: "___ y ___", Opciones: []string{"a", "b", "a"}, Correctas: []int{0, 1}}
	emparejar := Pregunta{Tipo: TipoEmparejar, Enunciado: "x", Opciones: []string{"a", "b"}, Grupos: []string{"A", "B"}}
	clasificar := Pregunta{Tipo: TipoClasificar, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Grupos: []string{"X", "Y"}, Correctas: []int{0, 1, 0}}
	casos := []struct {
		p    Pregunta
		r    Respuesta
		bien bool
	}{
		{multiple, Respuesta{2, 0}, true},
		{multiple, Respuesta{0}, false},
		{multiple, Respuesta{0, 1, 2}, false},
		{multiple, nil, false},
		{ordenar, Respuesta{0, 1, 2}, true},
		{ordenar, Respuesta{1, 0, 2}, false},
		{ordenar, Respuesta{0, 1}, false},
		{ordenar, Respuesta{0, 1, 7}, false},
		{arrastrar, Respuesta{0, 1}, true},
		{arrastrar, Respuesta{2, 1}, true}, // la otra ficha con el mismo texto también vale
		{arrastrar, Respuesta{1, 0}, false},
		{arrastrar, Respuesta{-1, 1}, false},
		{emparejar, Respuesta{0, 1}, true},
		{emparejar, Respuesta{1, 0}, false},
		{clasificar, Respuesta{0, 1, 0}, true},
		{clasificar, Respuesta{0, 0, 0}, false},
		{Pregunta{Opciones: []string{"a", "b"}, Correcta: 1}, Respuesta{1}, true},
	}
	for _, c := range casos {
		c.p.Normalizar()
		if got := c.p.Acierta(c.r); got != c.bien {
			t.Errorf("%s con %v: quería %v", c.p.Tipo, c.r, c.bien)
		}
	}
}

// Al presentar una pregunta se revuelven las opciones, pero la clave debe
// seguir señalando las mismas respuestas.
func TestPresentar(t *testing.T) {
	invertir := func(n int) []int {
		l := make([]int, n)
		for i := range l {
			l[i] = n - 1 - i
		}
		return l
	}
	ps := []Pregunta{
		{Tipo: TipoOpcion, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Correcta: 0},
		{Tipo: TipoMultiple, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Correctas: []int{0, 1}},
		{Tipo: TipoOrdenar, Enunciado: "x", Opciones: []string{"uno", "dos", "tres"}},
		{Tipo: TipoArrastrar, Enunciado: "___ y ___", Opciones: []string{"a", "b", "c"}, Correctas: []int{2, 0}},
		{Tipo: TipoEmparejar, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Grupos: []string{"A", "B", "C"}},
		{Tipo: TipoClasificar, Enunciado: "x", Opciones: []string{"a", "b", "c"}, Grupos: []string{"X", "Y"}, Correctas: []int{0, 1, 1}},
	}
	// La respuesta correcta, dicha con textos, para compararla después de revolver.
	textos := func(p Pregunta) string {
		switch p.Tipo {
		case TipoOpcion:
			return p.Opciones[p.Correcta]
		case TipoMultiple:
			s := []string{}
			for _, c := range p.Correctas {
				s = append(s, p.Opciones[c])
			}
			sort.Strings(s)
			return strings.Join(s, ",")
		case TipoOrdenar, TipoArrastrar:
			s := []string{}
			for _, c := range p.Correctas {
				s = append(s, p.Opciones[c])
			}
			return strings.Join(s, ",")
		case TipoEmparejar, TipoClasificar:
			s := []string{}
			for i, c := range p.Correctas {
				s = append(s, p.Opciones[i]+"="+p.Grupos[c])
			}
			sort.Strings(s)
			return strings.Join(s, ",")
		}
		return ""
	}
	for _, p := range ps {
		p.Normalizar()
		q := p.Presentar(invertir)
		if textos(p) != textos(q) {
			t.Errorf("%s: la clave cambió al presentar: %q → %q", p.Tipo, textos(p), textos(q))
		}
		if err := q.Validar(); err != nil {
			t.Errorf("%s presentada no es válida: %v", p.Tipo, err)
		}
		if len(p.Correctas) > 0 && &p.Correctas[0] == &q.Correctas[0] {
			t.Errorf("%s: presentar no debe tocar la pregunta original", p.Tipo)
		}
	}
	// Ordenar nunca se muestra ya en orden.
	ord := Pregunta{Tipo: TipoOrdenar, Enunciado: "x", Opciones: []string{"uno", "dos", "tres"}}
	ord.Normalizar()
	veces := 0
	q := ord.Presentar(func(n int) []int {
		veces++
		if veces == 1 {
			return identidad(n)
		}
		return invertir(n)
	})
	if q.Opciones[0] == "uno" {
		t.Errorf("ordenar salió ya ordenada: %v", q.Opciones)
	}
	// Una respuesta guardada como número suelto se sigue leyendo.
	var r map[string]Respuesta
	if err := json.Unmarshal([]byte(`{"a": 2, "b": [1, 0]}`), &r); err != nil || len(r["a"]) != 1 || r["a"][0] != 2 || len(r["b"]) != 2 {
		t.Errorf("respuestas: %v %v", r, err)
	}
}
