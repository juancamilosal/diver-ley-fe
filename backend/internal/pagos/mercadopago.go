package pagos

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// ErrNoConsulta: el proveedor no permite consultar pagos.
var ErrNoConsulta = errors.New("este proveedor no consulta pagos")

// MercadoPago cobra con Checkout Pro.
//
// Token es el Access Token de la cuenta (de prueba o de producción).
// SecretoAvisos es la clave secreta de los webhooks; con ella se revisa la
// firma de cada aviso. URLAvisos es la dirección pública a la que Mercado
// Pago manda los avisos.
type MercadoPago struct {
	Token         string
	SecretoAvisos string
	URLAvisos     string
	// TextoExtracto es lo que ve el cliente en el extracto de la tarjeta.
	TextoExtracto string
	// Base de la API; vacía es https://api.mercadopago.com (cambia en pruebas).
	Base    string
	Cliente *http.Client
}

func (MercadoPago) Nombre() string { return "mercadopago" }

func (m MercadoPago) base() string {
	if m.Base != "" {
		return strings.TrimRight(m.Base, "/")
	}
	return "https://api.mercadopago.com"
}

func (m MercadoPago) cliente() *http.Client {
	if m.Cliente != nil {
		return m.Cliente
	}
	return &http.Client{Timeout: 20 * time.Second}
}

func (m MercadoPago) pedir(ctx context.Context, metodo, ruta string, cuerpo, destino any) error {
	var r io.Reader
	if cuerpo != nil {
		b, err := json.Marshal(cuerpo)
		if err != nil {
			return err
		}
		r = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, metodo, m.base()+ruta, r)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+m.Token)
	if cuerpo != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := m.cliente().Do(req)
	if err != nil {
		return fmt.Errorf("mercado pago: %w", err)
	}
	defer res.Body.Close()
	b, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return fmt.Errorf("mercado pago: %w", err)
	}
	if res.StatusCode >= 300 {
		// La respuesta de error no trae datos de la tarjeta; se recorta por si acaso.
		return fmt.Errorf("mercado pago respondió %d en %s: %.300s", res.StatusCode, ruta, b)
	}
	if err := json.Unmarshal(b, destino); err != nil {
		return fmt.Errorf("mercado pago: respuesta inesperada en %s: %w", ruta, err)
	}
	return nil
}

type preferencia struct {
	Items             []item            `json:"items"`
	ExternalReference string            `json:"external_reference"`
	BackURLs          map[string]string `json:"back_urls,omitempty"`
	AutoReturn        string            `json:"auto_return,omitempty"`
	NotificationURL   string            `json:"notification_url,omitempty"`
	StatementDesc     string            `json:"statement_descriptor,omitempty"`
	Metadata          map[string]string `json:"metadata,omitempty"`
}

type item struct {
	ID         string  `json:"id"`
	Title      string  `json:"title"`
	Quantity   int     `json:"quantity"`
	UnitPrice  float64 `json:"unit_price"`
	CurrencyID string  `json:"currency_id"`
}

// Iniciar crea la preferencia de pago y devuelve la página de Checkout Pro.
func (m MercadoPago) Iniciar(ctx context.Context, c Cobro) (Inicio, error) {
	p := preferencia{
		Items: []item{{
			ID: "suscripcion", Title: c.Descripcion, Quantity: 1,
			UnitPrice: float64(c.Valor), CurrencyID: "COP",
		}},
		ExternalReference: c.PagoID,
		StatementDesc:     m.TextoExtracto,
		Metadata:          map[string]string{"empresa_id": c.EmpresaID},
	}
	// Mercado Pago solo avisa a direcciones públicas https. En local
	// (http://localhost:3000) no se manda: el pago se confirma al volver.
	if strings.HasPrefix(m.URLAvisos, "https://") {
		p.NotificationURL = m.URLAvisos
	}
	if c.Volver != "" {
		p.BackURLs = map[string]string{"success": c.Volver, "pending": c.Volver, "failure": c.Volver}
		// Solo se puede volver solo a una dirección https.
		if strings.HasPrefix(c.Volver, "https://") {
			p.AutoReturn = "approved"
		}
	}
	var res struct {
		ID         string `json:"id"`
		InitPoint  string `json:"init_point"`
		SandboxURL string `json:"sandbox_init_point"`
	}
	if err := m.pedir(ctx, http.MethodPost, "/checkout/preferences", p, &res); err != nil {
		return Inicio{}, err
	}
	pagina := res.InitPoint
	// Con las credenciales de prueba (TEST-...) se paga en el checkout de
	// pruebas (sandbox); en el normal Mercado Pago dice "Una de las partes con
	// la que intentas hacer el pago es de prueba".
	if strings.HasPrefix(m.Token, "TEST-") && res.SandboxURL != "" {
		pagina = res.SandboxURL
	}
	if pagina == "" {
		return Inicio{}, errors.New("mercado pago no devolvió la página de pago")
	}
	return Inicio{Estado: Pendiente, Referencia: res.ID, URL: pagina}, nil
}

type pagoMP struct {
	ID                any     `json:"id"`
	Status            string  `json:"status"`
	StatusDetail      string  `json:"status_detail"`
	ExternalReference string  `json:"external_reference"`
	TransactionAmount float64 `json:"transaction_amount"`
	CurrencyID        string  `json:"currency_id"`
	DateApproved      string  `json:"date_approved"`
	DateCreated       string  `json:"date_created"`
}

func (p pagoMP) consulta() Consulta {
	c := Consulta{
		ID:         fmt.Sprint(p.ID),
		Detalle:    strings.Trim(p.Status+" "+p.StatusDetail, " "),
		Referencia: p.ExternalReference,
		Valor:      int(math.Round(p.TransactionAmount)),
		Moneda:     p.CurrencyID,
	}
	if f, ok := p.ID.(float64); ok {
		c.ID = fmt.Sprintf("%.0f", f)
	}
	switch p.Status {
	case "approved":
		c.Estado = Aprobado
	case "rejected", "cancelled":
		c.Estado = Rechazado
	case "refunded", "charged_back":
		c.Estado = Reembolsado
	default: // pending, in_process, authorized, in_mediation
		c.Estado = Pendiente
	}
	fecha := p.DateApproved
	if fecha == "" {
		fecha = p.DateCreated
	}
	if t, err := time.Parse(time.RFC3339Nano, fecha); err == nil {
		c.Fecha = t
	}
	return c
}

func (m MercadoPago) Consultar(ctx context.Context, id string) (Consulta, error) {
	var p pagoMP
	if err := m.pedir(ctx, http.MethodGet, "/v1/payments/"+url.PathEscape(id), nil, &p); err != nil {
		return Consulta{}, err
	}
	return p.consulta(), nil
}

func (m MercadoPago) Buscar(ctx context.Context, pagoID string) ([]Consulta, error) {
	q := url.Values{"external_reference": {pagoID}, "sort": {"date_created"}, "criteria": {"desc"}}
	var res struct {
		Results []pagoMP `json:"results"`
	}
	if err := m.pedir(ctx, http.MethodGet, "/v1/payments/search?"+q.Encode(), nil, &res); err != nil {
		return nil, err
	}
	cs := make([]Consulta, 0, len(res.Results))
	for _, p := range res.Results {
		if p.ExternalReference == pagoID {
			cs = append(cs, p.consulta())
		}
	}
	return cs, nil
}

// AvisoValido revisa la cabecera x-signature de un webhook:
// "ts=<segundos>,v1=<hmac>", con el HMAC-SHA256 de
// "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" y la clave secreta.
// Sin clave secreta configurada no se puede revisar y se acepta: de todas
// formas el pago se consulta en la API antes de usarlo.
func (m MercadoPago) AvisoValido(r *http.Request, id string) bool {
	if m.SecretoAvisos == "" {
		return true
	}
	var ts, v1 string
	for _, parte := range strings.Split(r.Header.Get("x-signature"), ",") {
		k, v, _ := strings.Cut(strings.TrimSpace(parte), "=")
		switch k {
		case "ts":
			ts = v
		case "v1":
			v1 = v
		}
	}
	if ts == "" || v1 == "" {
		return false
	}
	manifiesto := "id:" + strings.ToLower(id) + ";"
	if rid := r.Header.Get("x-request-id"); rid != "" {
		manifiesto += "request-id:" + rid + ";"
	}
	manifiesto += "ts:" + ts + ";"
	mac := hmac.New(sha256.New, []byte(m.SecretoAvisos))
	mac.Write([]byte(manifiesto))
	esperado := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(esperado), []byte(v1))
}
