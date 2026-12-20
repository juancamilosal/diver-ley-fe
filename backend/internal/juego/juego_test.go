package juego

import (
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
	c := Calificar(ps, map[string]int{"a": 0, "b": 0, "c": 2}, 70)
	if c.Aciertos != 2 || c.Total != 4 || c.Puntaje != 50 || c.Aprobado || c.Nivel != "critico" {
		t.Fatalf("calificación inesperada: %+v", c)
	}
	if len(c.PorTema) != 3 || c.PorTema[0].Tema != "Alturas" || c.PorTema[0].Aciertos != 1 || c.PorTema[2].Tema != "General" {
		t.Fatalf("por tema inesperado: %+v", c.PorTema)
	}
	if c := Calificar(ps, map[string]int{"a": 0, "b": 1, "c": 2, "d": 0}, 70); !c.Aprobado || c.Nivel != "preparado" {
		t.Fatalf("todo bien debería aprobar: %+v", c)
	}
}

func TestValidarPregunta(t *testing.T) {
	ok := []Pregunta{
		{Tipo: TipoOpcion, Enunciado: "¿?", Opciones: []string{"a", "b"}, Correcta: 1},
		{Tipo: TipoVF, Enunciado: "Es así", Correcta: 0},
		{Tipo: TipoCompletar, Enunciado: "El ciclo ___", Opciones: []string{"PHVA", "ABC"}, Correcta: 0},
		{Tipo: TipoOrdenar, Enunciado: "Ordena", Opciones: []string{"1", "2", "3"}},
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
	}
	for _, p := range mal {
		p.Normalizar()
		if p.Validar() == nil {
			t.Errorf("debería fallar: %+v", p)
		}
	}
}
