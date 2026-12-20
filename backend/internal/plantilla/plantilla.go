// Package plantilla trae el contenido de ejemplo de la app móvil
// (assets/contenido de diver_ley) para que una empresa nueva pueda
// importarlo y no empiece en blanco.
//
// Las preguntas son de ejemplo: un profesional SST con licencia debe
// revisarlas antes de usarlas con trabajadores.
package plantilla

import (
	_ "embed"
	"encoding/json"
	"fmt"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
)

//go:embed unidades.json
var unidadesJSON []byte

//go:embed interactivas.json
var interactivasJSON []byte

//go:embed simulacro.json
var simulacroJSON []byte

type Leccion struct {
	Titulo    string
	Preguntas []juego.Pregunta
}

type Tema struct {
	Titulo      string
	Norma       string
	Descripcion string
	Tipo        string
	Lecciones   []Leccion
}

type preguntaJSON struct {
	Tipo        string   `json:"tipo"`
	Enunciado   string   `json:"enunciado"`
	Opciones    []string `json:"opciones"`
	Pasos       []string `json:"pasos"`
	Correcta    int      `json:"correcta"`
	Respuesta   *bool    `json:"respuesta"`
	Explicacion string   `json:"explicacion"`
	Fuente      string   `json:"fuente"`
}

// Temas devuelve las unidades de ejemplo con el formato de la web.
func Temas() ([]Tema, error) {
	var datos struct {
		Unidades []struct {
			Titulo      string `json:"titulo"`
			Norma       string `json:"norma"`
			Descripcion string `json:"descripcion"`
			Tipo        string `json:"tipo"`
			Lecciones   []struct {
				Titulo    string         `json:"titulo"`
				Preguntas []preguntaJSON `json:"preguntas"`
			} `json:"lecciones"`
		} `json:"unidades"`
	}
	if err := json.Unmarshal(unidadesJSON, &datos); err != nil {
		return nil, err
	}
	var temas []Tema
	for _, u := range datos.Unidades {
		t := Tema{Titulo: u.Titulo, Norma: u.Norma, Descripcion: u.Descripcion, Tipo: u.Tipo}
		for _, l := range u.Lecciones {
			lec := Leccion{Titulo: l.Titulo}
			for _, p := range l.Preguntas {
				q := juego.Pregunta{
					Tipo:        p.Tipo,
					Enunciado:   p.Enunciado,
					Opciones:    p.Opciones,
					Correcta:    p.Correcta,
					Explicacion: p.Explicacion,
					Fuente:      p.Fuente,
				}
				switch p.Tipo {
				case juego.TipoVF:
					q.Correcta = 1
					if p.Respuesta != nil && *p.Respuesta {
						q.Correcta = 0
					}
				case juego.TipoOrdenar:
					q.Opciones = p.Pasos
				}
				q.Normalizar()
				lec.Preguntas = append(lec.Preguntas, q)
			}
			t.Lecciones = append(t.Lecciones, lec)
		}
		temas = append(temas, t)
	}
	return temas, agregarInteractivas(temas)
}

// agregarInteractivas pone al final de su lección las preguntas de los
// tipos que solo tiene la web.
func agregarInteractivas(temas []Tema) error {
	var datos struct {
		Preguntas []struct {
			Tema    string `json:"tema"`
			Leccion string `json:"leccion"`
			juego.Pregunta
		} `json:"preguntas"`
	}
	if err := json.Unmarshal(interactivasJSON, &datos); err != nil {
		return err
	}
	for _, p := range datos.Preguntas {
		puesta := false
		for i := range temas {
			for j := range temas[i].Lecciones {
				if temas[i].Titulo == p.Tema && temas[i].Lecciones[j].Titulo == p.Leccion {
					q := p.Pregunta
					q.Tema = ""
					q.Normalizar()
					temas[i].Lecciones[j].Preguntas = append(temas[i].Lecciones[j].Preguntas, q)
					puesta = true
				}
			}
		}
		if !puesta {
			return fmt.Errorf("interactivas.json: no existe la lección %q de %q", p.Leccion, p.Tema)
		}
	}
	return nil
}

// Evaluacion de ejemplo, armada con las preguntas del simulacro de auditoría.
type Evaluacion struct {
	Titulo      string
	Descripcion string
	Preguntas   []juego.PreguntaEvaluacion
}

//go:embed simulacro_interactivas.json
var simulacroInteractivasJSON []byte

// EvaluacionEjemplo arma el simulacro con las preguntas de la app móvil y
// cambia algunas por los otros tipos de pregunta, para que tenga de todos.
func EvaluacionEjemplo() (Evaluacion, error) {
	var datos struct {
		Preguntas []struct {
			ID          string   `json:"id"`
			Tema        string   `json:"tema"`
			Pregunta    string   `json:"pregunta"`
			Opciones    []string `json:"opciones"`
			Correcta    int      `json:"correcta"`
			Explicacion string   `json:"explicacion"`
			Fuente      string   `json:"fuente"`
		} `json:"preguntas"`
	}
	if err := json.Unmarshal(simulacroJSON, &datos); err != nil {
		return Evaluacion{}, err
	}
	var web struct {
		Preguntas []struct {
			Reemplaza string `json:"reemplaza"`
			Despues   string `json:"despues"`
			juego.Pregunta
		} `json:"preguntas"`
	}
	if err := json.Unmarshal(simulacroInteractivasJSON, &web); err != nil {
		return Evaluacion{}, err
	}
	reemplazos := map[string]juego.PreguntaEvaluacion{}
	despues := map[string][]juego.PreguntaEvaluacion{}
	for _, w := range web.Preguntas {
		q := w.Pregunta
		q.Normalizar()
		switch {
		case w.Reemplaza != "":
			reemplazos[w.Reemplaza] = q
		case w.Despues != "":
			despues[w.Despues] = append(despues[w.Despues], q)
		default:
			return Evaluacion{}, fmt.Errorf("simulacro_interactivas.json: %q no dice dónde va", q.Enunciado)
		}
	}
	ev := Evaluacion{
		Titulo:      "Simulacro de auditoría SST",
		Descripcion: "Preguntas como las haría un auditor, de varios tipos. Sin pistas y con tiempo.",
	}
	usadas := 0
	for _, p := range datos.Preguntas {
		if q, ok := reemplazos[p.ID]; ok {
			ev.Preguntas = append(ev.Preguntas, q)
			usadas++
		} else {
			ev.Preguntas = append(ev.Preguntas, juego.PreguntaEvaluacion{
				Tipo:        juego.TipoOpcion,
				Tema:        p.Tema,
				Enunciado:   p.Pregunta,
				Opciones:    p.Opciones,
				Correcta:    p.Correcta,
				Explicacion: p.Explicacion,
				Fuente:      p.Fuente,
			})
		}
		if qs, ok := despues[p.ID]; ok {
			ev.Preguntas = append(ev.Preguntas, qs...)
			usadas += len(qs)
		}
	}
	if usadas != len(web.Preguntas) {
		return Evaluacion{}, fmt.Errorf("simulacro_interactivas.json: %d preguntas apuntan a una pregunta que no existe", len(web.Preguntas)-usadas)
	}
	return ev, nil
}
