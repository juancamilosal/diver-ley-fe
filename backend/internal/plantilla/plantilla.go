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

	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
)

//go:embed unidades.json
var unidadesJSON []byte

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
	return temas, nil
}

// Evaluacion de ejemplo, armada con las preguntas del simulacro de auditoría.
type Evaluacion struct {
	Titulo      string
	Descripcion string
	Preguntas   []juego.PreguntaEvaluacion
}

func EvaluacionEjemplo() (Evaluacion, error) {
	var datos struct {
		Preguntas []struct {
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
	ev := Evaluacion{
		Titulo:      "Simulacro de auditoría SST",
		Descripcion: "Preguntas como las haría un auditor. Sin pistas y con tiempo.",
	}
	for _, p := range datos.Preguntas {
		ev.Preguntas = append(ev.Preguntas, juego.PreguntaEvaluacion{
			Tema:        p.Tema,
			Enunciado:   p.Pregunta,
			Opciones:    p.Opciones,
			Correcta:    p.Correcta,
			Explicacion: p.Explicacion,
			Fuente:      p.Fuente,
		})
	}
	return ev, nil
}
