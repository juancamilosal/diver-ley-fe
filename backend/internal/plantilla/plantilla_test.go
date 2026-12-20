package plantilla

import "testing"

func TestTemasDeEjemplo(t *testing.T) {
	temas, err := Temas()
	if err != nil {
		t.Fatal(err)
	}
	lecciones, preguntas := 0, 0
	for _, tm := range temas {
		for _, l := range tm.Lecciones {
			lecciones++
			for _, p := range l.Preguntas {
				preguntas++
				if err := p.Validar(); err != nil {
					t.Errorf("%s / %s: %v", tm.Titulo, l.Titulo, err)
				}
			}
		}
	}
	if len(temas) != 7 || lecciones != 14 || preguntas != 74 {
		t.Fatalf("contenido: %d temas, %d lecciones, %d preguntas", len(temas), lecciones, preguntas)
	}
	// Las cuatro preguntas interactivas, una de cada tipo nuevo.
	tipos := map[string]int{}
	for _, tm := range temas {
		for _, l := range tm.Lecciones {
			for _, p := range l.Preguntas {
				tipos[p.Tipo]++
			}
		}
	}
	for _, tipo := range []string{"multiple", "arrastrar", "emparejar", "clasificar"} {
		if tipos[tipo] != 1 {
			t.Errorf("debería haber una pregunta de tipo %s y hay %d", tipo, tipos[tipo])
		}
	}
	ev, err := EvaluacionEjemplo()
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range ev.Preguntas {
		if err := p.Validar(); err != nil {
			t.Errorf("simulacro: %v", err)
		}
	}
}
