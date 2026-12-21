package cobro

import "strings"

var (
	especiales = [30]string{"", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve",
		"diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
		"veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete",
		"veintiocho", "veintinueve"}
	decenas = [10]string{"", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"}
	cientos = [10]string{"", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos",
		"setecientos", "ochocientos", "novecientos"}
)

// hasta999 escribe 1..999 con "un" en vez de "uno", porque siempre va antes
// de "mil", "millones" o "pesos".
func hasta999(n int) string {
	if n == 100 {
		return "cien"
	}
	var p []string
	if c := n / 100; c > 0 {
		p = append(p, cientos[c])
	}
	switch r := n % 100; {
	case r == 0:
	case r < 30:
		p = append(p, especiales[r])
	case r%10 == 0:
		p = append(p, decenas[r/10])
	default:
		p = append(p, decenas[r/10]+" y "+especiales[r%10])
	}
	return strings.Join(p, " ")
}

// hastaMillon escribe 0..999.999.
func hastaMillon(n int) string {
	var p []string
	switch m := n / 1000; {
	case m == 1:
		p = append(p, "mil")
	case m > 1:
		p = append(p, hasta999(m)+" mil")
	}
	if r := n % 1000; r > 0 {
		p = append(p, hasta999(r))
	}
	return strings.Join(p, " ")
}

// EnLetras escribe un valor en pesos, por ejemplo 1250000 →
// "un millón doscientos cincuenta mil pesos".
func EnLetras(n int) string {
	switch {
	case n <= 0:
		return "cero pesos"
	case n == 1:
		return "un peso"
	}
	var p []string
	millones, resto := n/1_000_000, n%1_000_000
	switch {
	case millones == 1:
		p = append(p, "un millón")
	case millones > 1:
		p = append(p, hastaMillon(millones)+" millones")
	}
	if resto > 0 {
		p = append(p, hastaMillon(resto))
	}
	texto := strings.Join(p, " ")
	if resto == 0 {
		return texto + " de pesos"
	}
	return texto + " pesos"
}
