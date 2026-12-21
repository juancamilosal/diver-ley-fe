// Package cobro arma la cuenta de cobro en PDF de cada pago aprobado.
//
// La cuenta de cobro la emite una persona natural no obligada a facturar.
// No es una factura electrónica: con ella la empresa que paga hace su
// documento soporte ante la DIAN.
package cobro

import (
	"bytes"
	_ "embed"
	"fmt"
	"io"
	"strconv"
	"strings"
	"time"

	"github.com/go-pdf/fpdf"
)

//go:embed logo.png
var logo []byte

// Emisor es quien cobra. Sus datos vienen de las variables de entorno
// COBRO_* y nunca del repositorio.
type Emisor struct {
	Nombre    string
	Documento string // por ejemplo "C.C. 1.020.304.050"
	Ciudad    string
	Direccion string
	Telefono  string
	Correo    string
	Nota      string
}

// NotaPorDefecto va al final si no se configura otra.
const NotaPorDefecto = "Persona natural no responsable de IVA. Este documento no es una factura electrónica."

// Completo dice si hay datos suficientes para emitir cuentas de cobro.
func (e Emisor) Completo() bool {
	return strings.TrimSpace(e.Nombre) != "" && strings.TrimSpace(e.Documento) != ""
}

// Cuenta es una cuenta de cobro.
type Cuenta struct {
	Numero int
	// Prueba: pago hecho en el servicio de pruebas. El PDF dice que no tiene validez.
	Prueba bool
	Fecha  time.Time
	Emisor Emisor

	ClienteNombre    string
	ClienteNIT       string
	ClienteCiudad    string
	ClienteDireccion string

	Concepto string
	// Detalle es la línea corta de la tabla, por ejemplo "Plan Profesional, 1 mes".
	Detalle string
	Valor   int
	// Pago dice cómo se pagó, por ejemplo "Mercado Pago, operación 123".
	Pago string
}

var bogota = func() *time.Location {
	l, err := time.LoadLocation("America/Bogota")
	if err != nil {
		return time.FixedZone("COT", -5*3600)
	}
	return l
}()

var meses = [...]string{"enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
	"septiembre", "octubre", "noviembre", "diciembre"}

// FechaLarga: "21 de diciembre de 2026".
func FechaLarga(t time.Time) string {
	t = t.In(bogota)
	return fmt.Sprintf("%d de %s de %d", t.Day(), meses[t.Month()-1], t.Year())
}

// Pesos: "$1.250.000".
func Pesos(n int) string {
	s := strconv.Itoa(n)
	var b strings.Builder
	for i, c := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			b.WriteByte('.')
		}
		b.WriteRune(c)
	}
	return "$" + b.String()
}

// Numero: "0007".
func Numero(n int) string { return fmt.Sprintf("%04d", n) }

// numero de la cuenta: "0007" o "PRUEBA".
func (c Cuenta) numero() string {
	if c.Prueba {
		return "PRUEBA"
	}
	return Numero(c.Numero)
}

// NombreArchivo: "cuenta-de-cobro-0007.pdf" o "cuenta-de-cobro-prueba.pdf".
func (c Cuenta) NombreArchivo() string {
	return "cuenta-de-cobro-" + strings.ToLower(c.numero()) + ".pdf"
}

// Colores de la marca.
var (
	navy      = [3]int{0x0b, 0x21, 0x49}
	verde     = [3]int{0x0a, 0x8a, 0x43}
	textoSuav = [3]int{0x5b, 0x66, 0x7a}
	borde     = [3]int{0xdd, 0xe2, 0xea}
	fondo     = [3]int{0xf3, 0xf6, 0xfa}
)

// PDF escribe la cuenta de cobro.
func PDF(w io.Writer, c Cuenta) error {
	pdf := fpdf.New("P", "mm", "Letter", "")
	pdf.SetMargins(22, 20, 22)
	pdf.SetAutoPageBreak(true, 20)
	pdf.SetTitle("Cuenta de cobro "+c.numero(), true)
	pdf.SetAuthor(c.Emisor.Nombre, true)
	pdf.SetCreator("DiverLey", true)
	pdf.AddPage()
	tr := pdf.UnicodeTranslatorFromDescriptor("")
	ancho, _ := pdf.GetPageSize()
	izq, _, der, _ := pdf.GetMargins()
	util := ancho - izq - der

	color := func(c [3]int) { pdf.SetTextColor(c[0], c[1], c[2]) }
	texto := func(estilo string, tam float64, col [3]int) {
		pdf.SetFont("Helvetica", estilo, tam)
		color(col)
	}

	// Encabezado: logo y número.
	pdf.RegisterImageOptionsReader("logo", fpdf.ImageOptions{ImageType: "PNG"}, bytes.NewReader(logo))
	pdf.ImageOptions("logo", izq, 18, 16, 16, false, fpdf.ImageOptions{ImageType: "PNG"}, 0, "")
	pdf.SetXY(izq+19, 21)
	texto("B", 20, navy)
	pdf.CellFormat(pdf.GetStringWidth("Diver"), 10, "Diver", "", 0, "L", false, 0, "")
	color(verde)
	pdf.CellFormat(20, 10, "Ley", "", 0, "L", false, 0, "")

	pdf.SetXY(izq, 19)
	texto("B", 15, navy)
	pdf.CellFormat(util, 7, tr("CUENTA DE COBRO"), "", 2, "R", false, 0, "")
	texto("", 11, textoSuav)
	pdf.CellFormat(util, 6, tr("N.º "+c.numero()), "", 2, "R", false, 0, "")

	pdf.SetY(40)
	pdf.SetDrawColor(verde[0], verde[1], verde[2])
	pdf.SetLineWidth(0.8)
	pdf.Line(izq, 40, ancho-der, 40)
	pdf.SetLineWidth(0.2)
	pdf.SetDrawColor(borde[0], borde[1], borde[2])

	pdf.SetY(46)
	if c.Prueba {
		// Franja visible: un pago de prueba no es un cobro real.
		pdf.SetFillColor(0xfb, 0xbc, 0x05)
		pdf.Rect(izq, 44, util, 9, "F")
		pdf.SetXY(izq, 44)
		texto("B", 10.5, navy)
		pdf.CellFormat(util, 9, tr("DOCUMENTO DE PRUEBA · SIN VALIDEZ · NO SE COBRÓ NADA"), "", 1, "C", false, 0, "")
		pdf.SetY(57)
	}
	lugar := FechaLarga(c.Fecha)
	if c.Emisor.Ciudad != "" {
		lugar = c.Emisor.Ciudad + ", " + lugar
	}
	texto("", 10.5, textoSuav)
	pdf.CellFormat(util, 6, tr(lugar), "", 1, "L", false, 0, "")
	pdf.Ln(4)

	etiqueta := func(s string) {
		texto("B", 8.5, verde)
		pdf.CellFormat(util, 5, tr(s), "", 1, "L", false, 0, "")
	}
	linea := func(estilo string, tam float64, s string) {
		if strings.TrimSpace(s) == "" {
			return
		}
		texto(estilo, tam, navy)
		pdf.MultiCell(util, tam*0.5, tr(s), "", "L", false)
	}

	etiqueta("LA EMPRESA")
	linea("B", 13, c.ClienteNombre)
	linea("", 10.5, "NIT "+c.ClienteNIT)
	linea("", 10.5, strings.Trim(strings.Join([]string{c.ClienteDireccion, c.ClienteCiudad}, ", "), ", "))
	pdf.Ln(5)

	etiqueta("DEBE A")
	linea("B", 13, c.Emisor.Nombre)
	linea("", 10.5, c.Emisor.Documento)
	contacto := []string{}
	for _, s := range []string{c.Emisor.Direccion, c.Emisor.Ciudad, c.Emisor.Telefono, c.Emisor.Correo} {
		if strings.TrimSpace(s) != "" {
			contacto = append(contacto, s)
		}
	}
	linea("", 10.5, strings.Join(contacto, " · "))
	pdf.Ln(6)

	// Valor destacado.
	y := pdf.GetY()
	pdf.SetFillColor(fondo[0], fondo[1], fondo[2])
	pdf.Rect(izq, y, util, 26, "F")
	pdf.SetXY(izq+6, y+4)
	texto("B", 8.5, verde)
	pdf.CellFormat(util-12, 5, "LA SUMA DE", "", 2, "L", false, 0, "")
	texto("B", 22, navy)
	pdf.CellFormat(util-12, 10, Pesos(c.Valor), "", 2, "L", false, 0, "")
	texto("", 10, textoSuav)
	letras := EnLetras(c.Valor)
	pdf.CellFormat(util-12, 5, tr("("+strings.ToUpper(letras[:1])+letras[1:]+" m/cte)"), "", 2, "L", false, 0, "")
	pdf.SetXY(izq, y+32)

	etiqueta("POR CONCEPTO DE")
	linea("", 11, c.Concepto)
	pdf.Ln(4)

	// Detalle.
	texto("B", 9.5, textoSuav)
	pdf.CellFormat(util-40, 8, "Detalle", "B", 0, "L", false, 0, "")
	pdf.CellFormat(40, 8, "Valor", "B", 1, "R", false, 0, "")
	texto("", 10.5, navy)
	x0, y0 := pdf.GetXY()
	detalle := c.Detalle
	if detalle == "" {
		detalle = c.Concepto
	}
	pdf.MultiCell(util-40, 6, tr(detalle), "", "L", false)
	y1 := pdf.GetY()
	pdf.SetXY(x0+util-40, y0)
	pdf.CellFormat(40, 6, Pesos(c.Valor), "", 0, "R", false, 0, "")
	pdf.SetY(y1 + 1)
	pdf.Line(izq, pdf.GetY(), ancho-der, pdf.GetY())
	texto("B", 11, navy)
	pdf.CellFormat(util-40, 9, "Total", "", 0, "R", false, 0, "")
	pdf.CellFormat(40, 9, Pesos(c.Valor), "", 1, "R", false, 0, "")
	pdf.Ln(3)

	if c.Pago != "" {
		texto("", 10, textoSuav)
		pdf.MultiCell(util, 5, tr(c.Pago), "", "L", false)
		pdf.Ln(2)
	}
	nota := c.Emisor.Nota
	if strings.TrimSpace(nota) == "" {
		nota = NotaPorDefecto
	}
	texto("I", 9.5, textoSuav)
	pdf.MultiCell(util, 5, tr(nota), "", "L", false)

	// Firma.
	pdf.Ln(20)
	yf := pdf.GetY()
	pdf.SetDrawColor(navy[0], navy[1], navy[2])
	pdf.Line(izq, yf, izq+75, yf)
	pdf.SetY(yf + 2)
	texto("B", 10.5, navy)
	pdf.CellFormat(75, 5, tr(c.Emisor.Nombre), "", 1, "L", false, 0, "")
	texto("", 9.5, textoSuav)
	pdf.CellFormat(75, 5, tr(c.Emisor.Documento), "", 1, "L", false, 0, "")

	pdf.SetFooterFunc(func() {
		pdf.SetY(-14)
		texto("", 8, textoSuav)
		pdf.CellFormat(0, 5, tr("Generada por DiverLey"), "", 0, "C", false, 0, "")
	})

	return pdf.Output(w)
}
