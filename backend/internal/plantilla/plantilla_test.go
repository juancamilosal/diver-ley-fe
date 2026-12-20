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
	tiposSimulacro := map[string]int{}
	for _, p := range ev.Preguntas {
		if err := p.Validar(); err != nil {
			t.Errorf("simulacro: %q: %v", p.Enunciado, err)
		}
		if p.Tema == "" {
			t.Errorf("simulacro: %q no tiene tema", p.Enunciado)
		}
		tiposSimulacro[p.Tipo]++
	}
	// El simulacro trae los 8 tipos de pregunta.
	if len(ev.Preguntas) != 23 || len(tiposSimulacro) != 8 {
		t.Fatalf("simulacro: %d preguntas de %d tipos: %v", len(ev.Preguntas), len(tiposSimulacro), tiposSimulacro)
	}
}
