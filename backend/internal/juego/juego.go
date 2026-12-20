// Package juego tiene las reglas de la dinámica de estudio: XP, racha,
// niveles y calificación. Son las mismas de la app móvil (diver_ley).
package juego

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

// Zona horaria de Colombia: los días de la racha y la semana de la liga
// se cuentan con la hora local.
var Bogota = func() *time.Location {
	loc, err := time.LoadLocation("America/Bogota")
	if err != nil {
		return time.FixedZone("COT", -5*3600)
	}
	return loc
}()

// MetaDiaria son los XP que hay que ganar cada día.
const MetaDiaria = 30

// XPLeccion: 5 por terminar, 2 por cada acierto al primer intento y 5 más
// si no hubo errores.
func XPLeccion(aciertosPrimeraVez, total int) int {
	if aciertosPrimeraVez < 0 {
		aciertosPrimeraVez = 0
	}
	if aciertosPrimeraVez > total {
		aciertosPrimeraVez = total
	}
	xp := 5 + aciertosPrimeraVez*2
	if aciertosPrimeraVez == total {
		xp += 5
	}
	return xp
}

// XPEvaluacion: 2 por acierto y 10 más si aprueba.
func XPEvaluacion(aciertos int, aprobado bool) int {
	xp := aciertos * 2
	if aprobado {
		xp += 10
	}
	return xp
}

// Dia devuelve la fecha (sin hora) en Bogotá.
func Dia(t time.Time) time.Time {
	l := t.In(Bogota)
	return time.Date(l.Year(), l.Month(), l.Day(), 0, 0, 0, 0, time.UTC)
}

// soloFecha toma una fecha guardada sin hora (columna date) tal cual.
func soloFecha(t time.Time) time.Time {
	return time.Date(t.Year(), t.Month(), t.Day(), 0, 0, 0, 0, time.UTC)
}

func diasEntre(desde, hasta time.Time) int {
	return int(hasta.Sub(desde).Hours() / 24)
}

// NuevaRacha calcula la racha después de practicar en "ahora".
// ultima es el último día de práctica, sin hora (nil si nunca practicó).
func NuevaRacha(racha int, ultima *time.Time, ahora time.Time) int {
	hoy := Dia(ahora)
	if ultima == nil {
		return 1
	}
	switch d := diasEntre(soloFecha(*ultima), hoy); {
	case d <= 0:
		if racha == 0 {
			return 1
		}
		return racha
	case d == 1:
		return racha + 1
	default:
		return 1
	}
}

// RachaActual es la racha que se muestra: se pierde si pasó más de un día
// sin practicar.
func RachaActual(racha int, ultima *time.Time, ahora time.Time) int {
	if ultima == nil {
		return 0
	}
	if diasEntre(soloFecha(*ultima), Dia(ahora)) <= 1 {
		return racha
	}
	return 0
}

// InicioSemana es el lunes a medianoche (Bogotá) de la semana de "t".
func InicioSemana(t time.Time) time.Time {
	l := t.In(Bogota)
	dias := (int(l.Weekday()) + 6) % 7 // lunes = 0
	return time.Date(l.Year(), l.Month(), l.Day()-dias, 0, 0, 0, 0, Bogota)
}

// InicioDia es la medianoche (Bogotá) del día de "t".
func InicioDia(t time.Time) time.Time {
	l := t.In(Bogota)
	return time.Date(l.Year(), l.Month(), l.Day(), 0, 0, 0, 0, Bogota)
}

// Nivel de preparación según el puntaje, como en el simulacro de la app.
func Nivel(puntaje int) string {
	switch {
	case puntaje >= 85:
		return "preparado"
	case puntaje >= 60:
		return "por_reforzar"
	default:
		return "critico"
	}
}

// Puntaje de 0 a 100.
func Puntaje(aciertos, total int) int {
	if total == 0 {
		return 0
	}
	return (aciertos*100 + total/2) / total
}

// Tipos de pregunta de las lecciones.
const (
	TipoOpcion    = "opcion"
	TipoVF        = "vf"
	TipoCompletar = "completar"
	TipoOrdenar   = "ordenar"
)

// Pregunta de una lección.
type Pregunta struct {
	ID          string   `json:"id"`
	Tipo        string   `json:"tipo"`
	Enunciado   string   `json:"enunciado"`
	Opciones    []string `json:"opciones"`
	Correcta    int      `json:"correcta"`
	Explicacion string   `json:"explicacion"`
	Fuente      string   `json:"fuente"`
}

// Normalizar limpia los textos y deja verdadero o falso con sus dos opciones.
func (p *Pregunta) Normalizar() {
	p.Enunciado = strings.TrimSpace(p.Enunciado)
	p.Explicacion = strings.TrimSpace(p.Explicacion)
	p.Fuente = strings.TrimSpace(p.Fuente)
	for i := range p.Opciones {
		p.Opciones[i] = strings.TrimSpace(p.Opciones[i])
	}
	switch p.Tipo {
	case TipoVF:
		p.Opciones = []string{"Verdadero", "Falso"}
	case TipoOrdenar:
		p.Correcta = -1
	}
}

// Validar revisa que la pregunta se pueda responder.
func (p Pregunta) Validar() error {
	if p.Enunciado == "" {
		return errors.New("falta el enunciado")
	}
	switch p.Tipo {
	case TipoVF:
		if p.Correcta != 0 && p.Correcta != 1 {
			return errors.New("elige si es verdadero o falso")
		}
	case TipoOpcion, TipoCompletar:
		if len(p.Opciones) < 2 {
			return errors.New("necesita al menos 2 opciones")
		}
		if p.Correcta < 0 || p.Correcta >= len(p.Opciones) {
			return errors.New("marca la opción correcta")
		}
		if p.Tipo == TipoCompletar && !strings.Contains(p.Enunciado, "___") {
			return errors.New("el enunciado de completar debe llevar ___ donde va la palabra")
		}
	case TipoOrdenar:
		if len(p.Opciones) < 3 {
			return errors.New("ordenar necesita al menos 3 pasos")
		}
	default:
		return fmt.Errorf("tipo de pregunta desconocido: %q", p.Tipo)
	}
	for _, o := range p.Opciones {
		if o == "" {
			return errors.New("hay una opción vacía")
		}
	}
	return nil
}

// PreguntaEvaluacion es de opción múltiple, como las del simulacro.
type PreguntaEvaluacion struct {
	ID          string   `json:"id"`
	Tema        string   `json:"tema"`
	Enunciado   string   `json:"enunciado"`
	Opciones    []string `json:"opciones"`
	Correcta    int      `json:"correcta"`
	Explicacion string   `json:"explicacion"`
	Fuente      string   `json:"fuente"`
}

func (p PreguntaEvaluacion) Validar() error {
	if strings.TrimSpace(p.Enunciado) == "" {
		return errors.New("falta el enunciado")
	}
	if len(p.Opciones) < 2 {
		return errors.New("necesita al menos 2 opciones")
	}
	for _, o := range p.Opciones {
		if strings.TrimSpace(o) == "" {
			return errors.New("hay una opción vacía")
		}
	}
	if p.Correcta < 0 || p.Correcta >= len(p.Opciones) {
		return errors.New("marca la opción correcta")
	}
	return nil
}

// TemaResultado son los aciertos de un tema dentro de una evaluación.
type TemaResultado struct {
	Tema     string `json:"tema"`
	Aciertos int    `json:"aciertos"`
	Total    int    `json:"total"`
}

// Calificacion es el resultado de una evaluación.
type Calificacion struct {
	Aciertos int             `json:"aciertos"`
	Total    int             `json:"total"`
	Puntaje  int             `json:"puntaje"`
	Aprobado bool            `json:"aprobado"`
	Nivel    string          `json:"nivel"`
	PorTema  []TemaResultado `json:"porTema"`
}

// Calificar compara las respuestas (pregunta → índice de opción) con las
// correctas. Las preguntas sin responder cuentan como falladas.
func Calificar(preguntas []PreguntaEvaluacion, respuestas map[string]int, minimo int) Calificacion {
	c := Calificacion{Total: len(preguntas)}
	indice := map[string]int{}
	for _, p := range preguntas {
		tema := p.Tema
		if tema == "" {
			tema = "General"
		}
		i, ok := indice[tema]
		if !ok {
			i = len(c.PorTema)
			indice[tema] = i
			c.PorTema = append(c.PorTema, TemaResultado{Tema: tema})
		}
		c.PorTema[i].Total++
		if r, ok := respuestas[p.ID]; ok && r == p.Correcta {
			c.Aciertos++
			c.PorTema[i].Aciertos++
		}
	}
	c.Puntaje = Puntaje(c.Aciertos, c.Total)
	c.Aprobado = c.Puntaje >= minimo
	c.Nivel = Nivel(c.Puntaje)
	return c
}
