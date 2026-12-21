// Servidor de la API de Diver_Ley.
//
// Variables de entorno:
//
//	DATABASE_URL   conexión a PostgreSQL. Si falta, se usa la base "db" del mismo
//	               docker compose con POSTGRES_PASSWORD
//	JWT_SECRETO    llave para firmar las sesiones (obligatoria en producción)
//	PUERTO         puerto HTTP (por defecto 8080)
//	COOKIE_SEGURA  "true" para marcar la cookie como Secure (con HTTPS)
//	CONFIAR_PROXY  "true" si va detrás de un proxy propio que pone X-Forwarded-For
//	PLATAFORMA_CORREO y PLATAFORMA_CLAVE
//	               administrador de la plataforma (todas las empresas); se crea o
//	               se le pone esa clave al arrancar
//	URL_PUBLICA    dirección de la web, por ejemplo https://diverley.valkiriacode.com
//	               (para volver de Mercado Pago y recibir sus avisos)
//	MP_ACCESS_TOKEN
//	               Access Token de Mercado Pago (de prueba o de producción). Sin
//	               él, los pagos son simulados y se aprueban solos.
//	MP_SECRETO_WEBHOOK
//	               clave secreta de los webhooks de Mercado Pago (revisa la firma)
//	SITIO_PRUEBAS  "true" en el despliegue de desarrollo: la web avisa que los
//	               pagos son de prueba (va con las llaves de prueba de Mercado Pago)
//	COBRO_NOMBRE, COBRO_DOCUMENTO, COBRO_CIUDAD, COBRO_DIRECCION, COBRO_TELEFONO,
//	COBRO_CORREO, COBRO_NOTA
//	               datos de quien cobra, para la cuenta de cobro en PDF. Sin
//	               nombre y documento no se emiten cuentas de cobro.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/cobro"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/db"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/pagos"
)

func main() {
	if err := correr(); err != nil {
		slog.Error("el servidor se detuvo", "error", err)
		os.Exit(1)
	}
}

func correr() error {
	ctx, cancelar := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancelar()

	url, err := db.URLDesdeEntorno()
	if err != nil {
		return err
	}
	secreto := os.Getenv("JWT_SECRETO")
	if secreto == "" {
		if os.Getenv("ENTORNO") == "produccion" {
			return errors.New("falta JWT_SECRETO")
		}
		secreto = "secreto-solo-para-desarrollo"
		slog.Warn("JWT_SECRETO vacío: se usa una llave de desarrollo")
	}
	puerto := os.Getenv("PUERTO")
	if puerto == "" {
		puerto = "8080"
	}

	urlPublica := strings.TrimRight(os.Getenv("URL_PUBLICA"), "/")
	var proveedor pagos.Proveedor = pagos.Simulado{}
	if token := os.Getenv("MP_ACCESS_TOKEN"); token != "" {
		if !strings.HasPrefix(urlPublica, "http") {
			return errors.New("con MP_ACCESS_TOKEN hace falta URL_PUBLICA (por ejemplo https://diverley.valkiriacode.com)")
		}
		proveedor = pagos.MercadoPago{
			Token:         token,
			SecretoAvisos: os.Getenv("MP_SECRETO_WEBHOOK"),
			URLAvisos:     urlPublica + "/api/pagos/mercadopago",
			TextoExtracto: "DIVERLEY",
		}
		modo := "producción"
		if strings.HasPrefix(token, "TEST-") {
			modo = "prueba"
		}
		slog.Info("pagos con Mercado Pago", "modo", modo, "firma_de_avisos", os.Getenv("MP_SECRETO_WEBHOOK") != "")
	} else if os.Getenv("ENTORNO") == "produccion" {
		slog.Warn("sin MP_ACCESS_TOKEN: los pagos son simulados y se aprueban sin cobrar")
	}
	emisor := cobro.Emisor{
		Nombre:    os.Getenv("COBRO_NOMBRE"),
		Documento: os.Getenv("COBRO_DOCUMENTO"),
		Ciudad:    os.Getenv("COBRO_CIUDAD"),
		Direccion: os.Getenv("COBRO_DIRECCION"),
		Telefono:  os.Getenv("COBRO_TELEFONO"),
		Correo:    os.Getenv("COBRO_CORREO"),
		Nota:      os.Getenv("COBRO_NOTA"),
	}

	pool, err := db.Conectar(ctx, url)
	if err != nil {
		return err
	}
	defer pool.Close()
	if err := db.Migrar(ctx, pool); err != nil {
		return err
	}

	srv := api.Nuevo(api.Opciones{
		DB:           pool,
		Secreto:      secreto,
		Pagos:        proveedor,
		URLPublica:   urlPublica,
		Emisor:       emisor,
		SitioPruebas: os.Getenv("SITIO_PRUEBAS") == "true",
		CookieSegura: os.Getenv("COOKIE_SEGURA") == "true",
		ConfiarProxy: os.Getenv("CONFIAR_PROXY") == "true",
	})
	if correo, clave := os.Getenv("PLATAFORMA_CORREO"), os.Getenv("PLATAFORMA_CLAVE"); correo != "" || clave != "" {
		if err := srv.AsegurarAdminPlataforma(ctx, correo, clave); err != nil {
			return err
		}
	}
	httpSrv := &http.Server{
		Addr:              ":" + puerto,
		Handler:           srv.Rutas(),
		ReadHeaderTimeout: 10 * time.Second,
	}
	go func() {
		<-ctx.Done()
		apagar, listo := context.WithTimeout(context.Background(), 10*time.Second)
		defer listo()
		_ = httpSrv.Shutdown(apagar)
	}()
	slog.Info("API de Diver_Ley escuchando", "puerto", puerto)
	if err := httpSrv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}
