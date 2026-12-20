// Package juego tiene las reglas de la dinámica de estudio: XP, racha,
// niveles y calificación. Son las mismas de la app móvil (diver_ley).
package juego

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"sort"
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
	TipoOpcion     = "opcion"
	TipoVF         = "vf"
	TipoCompletar  = "completar"
	TipoOrdenar    = "ordenar"
	TipoMultiple   = "multiple"
	TipoArrastrar  = "arrastrar"
	TipoEmparejar  = "emparejar"
	TipoClasificar = "clasificar"
)

// Pregunta de una lección.
type Pregunta struct {
	ID        string   `json:"id"`
	Tipo      string   `json:"tipo"`
	Tema      string   `json:"tema,omitempty"`
	Enunciado string   `json:"enunciado"`
	Opciones  []string `json:"opciones"`
	// Índice de la opción correcta en opcion, vf y completar; -1 en los demás.
	Correcta int `json:"correcta"`
	// Clave de los tipos con varias respuestas:
	//   multiple:   índices de las opciones correctas.
	//   ordenar:    para cada paso, en el orden correcto, su índice en Opciones.
	//   arrastrar:  para cada espacio (___) del enunciado, el índice de su palabra.
	//   emparejar:  para cada opción, el índice de su pareja en Grupos.
	//   clasificar: para cada opción, el índice de su grupo en Grupos.
	Correctas []int `json:"correctas"`
	// Parejas (emparejar) o nombres de los grupos (clasificar).
	Grupos      []string `json:"grupos"`
	Explicacion string   `json:"explicacion"`
	Fuente      string   `json:"fuente"`
}

// PreguntaEvaluacion es una pregunta de evaluación: la misma de las
// lecciones, con el tema al que pertenece.
type PreguntaEvaluacion = Pregunta

// Respuesta es lo que marcó el colaborador, con la misma forma de la clave:
// un índice en opcion, vf y completar, y una lista en los demás tipos.
type Respuesta []int

// UnmarshalJSON acepta también un número suelto, como se guardaban las
// respuestas cuando solo había preguntas de una opción.
func (r *Respuesta) UnmarshalJSON(b []byte) error {
	var n int
	if err := json.Unmarshal(b, &n); err == nil {
		*r = Respuesta{n}
		return nil
	}
	var l []int
	if err := json.Unmarshal(b, &l); err != nil {
		return err
	}
	*r = l
	return nil
}

const espacio = "___"

// Espacios cuenta los espacios por llenar del enunciado.
func (p Pregunta) Espacios() int { return strings.Count(p.Enunciado, espacio) }

func identidad(n int) []int {
	l := make([]int, n)
	for i := range l {
		l[i] = i
	}
	return l
}

// Normalizar limpia los textos y deja cada tipo con su forma: verdadero o
// falso con sus dos opciones, y ordenar y emparejar con la clave en orden.
func (p *Pregunta) Normalizar() {
	if p.Tipo == "" {
		p.Tipo = TipoOpcion
	}
	p.Tema = strings.TrimSpace(p.Tema)
	p.Enunciado = strings.TrimSpace(p.Enunciado)
	p.Explicacion = strings.TrimSpace(p.Explicacion)
	p.Fuente = strings.TrimSpace(p.Fuente)
	for i := range p.Opciones {
		p.Opciones[i] = strings.TrimSpace(p.Opciones[i])
	}
	for i := range p.Grupos {
		p.Grupos[i] = strings.TrimSpace(p.Grupos[i])
	}
	switch p.Tipo {
	case TipoVF:
		p.Opciones = []string{"Verdadero", "Falso"}
		p.Correctas, p.Grupos = nil, nil
	case TipoOpcion, TipoCompletar:
		p.Correctas, p.Grupos = nil, nil
	case TipoMultiple:
		p.Correcta, p.Grupos = -1, nil
		sort.Ints(p.Correctas)
		p.Correctas = slices.Compact(p.Correctas)
	case TipoOrdenar:
		p.Correcta, p.Grupos = -1, nil
		if len(p.Correctas) != len(p.Opciones) {
			p.Correctas = identidad(len(p.Opciones))
		}
	case TipoArrastrar:
		p.Correcta, p.Grupos = -1, nil
	case TipoEmparejar:
		p.Correcta = -1
		if len(p.Correctas) != len(p.Opciones) {
			p.Correctas = identidad(len(p.Opciones))
		}
	case TipoClasificar:
		p.Correcta = -1
	}
	if p.Opciones == nil {
		p.Opciones = []string{}
	}
	if p.Correctas == nil {
		p.Correctas = []int{}
	}
	if p.Grupos == nil {
		p.Grupos = []string{}
	}
}

func enRango(l []int, n int) bool {
	for _, v := range l {
		if v < 0 || v >= n {
			return false
		}
	}
	return true
}

// Validar revisa que la pregunta se pueda responder.
func (p Pregunta) Validar() error {
	if p.Enunciado == "" {
		return errors.New("falta el enunciado")
	}
	if len(p.Opciones) > 12 {
		return errors.New("admite máximo 12 opciones")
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
		if p.Tipo == TipoCompletar && !strings.Contains(p.Enunciado, espacio) {
			return errors.New("el enunciado de completar debe llevar ___ donde va la palabra")
		}
	case TipoMultiple:
		if len(p.Opciones) < 3 {
			return errors.New("selección múltiple necesita al menos 3 opciones")
		}
		if len(p.Correctas) == 0 || !enRango(p.Correctas, len(p.Opciones)) {
			return errors.New("marca las opciones correctas")
		}
	case TipoOrdenar:
		if len(p.Opciones) < 3 {
			return errors.New("ordenar necesita al menos 3 pasos")
		}
		if len(p.Correctas) != len(p.Opciones) || !enRango(p.Correctas, len(p.Opciones)) {
			return errors.New("el orden de los pasos no es válido")
		}
	case TipoArrastrar:
		n := p.Espacios()
		if n == 0 {
			return errors.New("el enunciado debe llevar ___ en cada espacio por llenar")
		}
		if n > 6 {
			return errors.New("admite máximo 6 espacios")
		}
		if len(p.Opciones) < 2 || len(p.Opciones) < n {
			return errors.New("necesita una palabra por cada espacio y al menos 2 palabras")
		}
		if len(p.Correctas) != n || !enRango(p.Correctas, len(p.Opciones)) {
			return errors.New("indica la palabra correcta de cada espacio")
		}
	case TipoEmparejar:
		if len(p.Opciones) < 2 || len(p.Opciones) > 6 {
			return errors.New("relacionar necesita entre 2 y 6 parejas")
		}
		if len(p.Grupos) != len(p.Opciones) {
			return errors.New("cada concepto necesita su pareja")
		}
		if len(p.Correctas) != len(p.Opciones) || !enRango(p.Correctas, len(p.Grupos)) {
			return errors.New("las parejas no son válidas")
		}
	case TipoClasificar:
		if len(p.Grupos) < 2 || len(p.Grupos) > 4 {
			return errors.New("clasificar necesita entre 2 y 4 grupos")
		}
		if len(p.Opciones) < 2 {
			return errors.New("clasificar necesita al menos 2 elementos")
		}
		if len(p.Correctas) != len(p.Opciones) || !enRango(p.Correctas, len(p.Grupos)) {
			return errors.New("indica el grupo de cada elemento")
		}
	default:
		return fmt.Errorf("tipo de pregunta desconocido: %q", p.Tipo)
	}
	for _, o := range p.Opciones {
		if o == "" {
			return errors.New("hay una opción vacía")
		}
	}
	for _, g := range p.Grupos {
		if g == "" {
			return errors.New("hay un grupo o una pareja sin texto")
		}
	}
	return nil
}

// Acierta dice si la respuesta coincide con la clave. Ordenar, arrastrar y
// relacionar comparan los textos, por si dos opciones dicen lo mismo.
func (p Pregunta) Acierta(r Respuesta) bool {
	switch p.Tipo {
	case "", TipoOpcion, TipoVF, TipoCompletar:
		return len(r) == 1 && r[0] == p.Correcta
	case TipoMultiple:
		marcadas := slices.Clone([]int(r))
		sort.Ints(marcadas)
		return slices.Equal(slices.Compact(marcadas), p.Correctas)
	case TipoOrdenar, TipoArrastrar:
		return mismosTextos(p.Opciones, r, p.Correctas)
	case TipoEmparejar:
		return mismosTextos(p.Grupos, r, p.Correctas)
	case TipoClasificar:
		return len(p.Correctas) > 0 && slices.Equal([]int(r), p.Correctas)
	}
	return false
}

func mismosTextos(textos []string, r, clave []int) bool {
	if len(clave) == 0 || len(r) != len(clave) || !enRango(r, len(textos)) || !enRango(clave, len(textos)) {
		return false
	}
	for i := range clave {
		if textos[r[i]] != textos[clave[i]] {
			return false
		}
	}
	return true
}

// Presentar devuelve la pregunta como se le muestra a quien la responde:
// con las opciones revueltas y la clave ajustada al nuevo orden. barajar
// recibe un tamaño y devuelve una permutación (rand.Perm).
func (p Pregunta) Presentar(barajar func(int) []int) Pregunta {
	q := p
	q.Opciones = slices.Clone(p.Opciones)
	q.Correctas = slices.Clone(p.Correctas)
	q.Grupos = slices.Clone(p.Grupos)
	// nuevo[i] es la posición nueva de la opción que estaba en i.
	mezclar := func(textos []string) (salida []string, nuevo []int) {
		orden := barajar(len(textos))
		salida, nuevo = make([]string, len(textos)), make([]int, len(textos))
		for pos, viejo := range orden {
			salida[pos] = textos[viejo]
			nuevo[viejo] = pos
		}
		return
	}
	switch p.Tipo {
	case "", TipoOpcion, TipoCompletar:
		var nuevo []int
		q.Opciones, nuevo = mezclar(p.Opciones)
		if p.Correcta >= 0 && p.Correcta < len(nuevo) {
			q.Correcta = nuevo[p.Correcta]
		}
	case TipoMultiple, TipoArrastrar:
		var nuevo []int
		q.Opciones, nuevo = mezclar(p.Opciones)
		for i, c := range p.Correctas {
			q.Correctas[i] = nuevo[c]
		}
		if p.Tipo == TipoMultiple {
			sort.Ints(q.Correctas)
		}
	case TipoOrdenar:
		// Nunca se muestra ya ordenada.
		for intento := 0; intento < 8; intento++ {
			var nuevo []int
			q.Opciones, nuevo = mezclar(p.Opciones)
			for i, c := range p.Correctas {
				q.Correctas[i] = nuevo[c]
			}
			if !q.Acierta(identidad(len(q.Opciones))) {
				break
			}
		}
	case TipoEmparejar:
		var nuevo []int
		q.Grupos, nuevo = mezclar(p.Grupos)
		for i, c := range p.Correctas {
			q.Correctas[i] = nuevo[c]
		}
	case TipoClasificar:
		orden := barajar(len(p.Opciones))
		for pos, viejo := range orden {
			q.Opciones[pos] = p.Opciones[viejo]
			q.Correctas[pos] = p.Correctas[viejo]
		}
	}
	return q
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

// Calificar compara las respuestas (por id de pregunta) con las correctas. Las preguntas sin responder cuentan como falladas.
func Calificar(preguntas []PreguntaEvaluacion, respuestas map[string]Respuesta, minimo int) Calificacion {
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
		if r, ok := respuestas[p.ID]; ok && p.Acierta(r) {
			c.Aciertos++
			c.PorTema[i].Aciertos++
		}
	}
	c.Puntaje = Puntaje(c.Aciertos, c.Total)
	c.Aprobado = c.Puntaje >= minimo
	c.Nivel = Nivel(c.Puntaje)
	return c
}
