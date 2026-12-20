// Servidor de la API de Diver_Ley.
//
// Variables de entorno:
//
//	DATABASE_URL   conexión a PostgreSQL (obligatoria)
//	JWT_SECRETO    llave para firmar las sesiones (obligatoria en producción)
//	PUERTO         puerto HTTP (por defecto 8080)
//	COOKIE_SEGURA  "true" para marcar la cookie como Secure (con HTTPS)
//	CONFIAR_PROXY  "true" si va detrás de un proxy propio que pone X-Forwarded-For
//	PLATAFORMA_CORREO y PLATAFORMA_CLAVE
//	               administrador de la plataforma (todas las empresas); se crea o
//	               se le pone esa clave al arrancar
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/db"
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

	url := os.Getenv("DATABASE_URL")
	if url == "" {
		return errors.New("falta DATABASE_URL")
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
