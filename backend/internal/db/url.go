package db

import (
	"errors"
	"net/url"
	"os"
)

// URLDesdeEntorno da la conexión a PostgreSQL:
//   - DATABASE_URL, si está definida;
//   - si no, la base "diverley" del servicio "db" del mismo docker compose,
//     con la clave POSTGRES_PASSWORD (así funciona en local sin más variables).
//
// En Coolify conviene definir DATABASE_URL con el nombre fijo del contenedor
// (db-<id>): en la red compartida, "db" puede ser la base de otro recurso.
func URLDesdeEntorno() (string, error) {
	if u := os.Getenv("DATABASE_URL"); u != "" {
		return u, nil
	}
	clave := os.Getenv("POSTGRES_PASSWORD")
	if clave == "" {
		return "", errors.New("falta DATABASE_URL (o POSTGRES_PASSWORD para usar la base del mismo compose)")
	}
	u := url.URL{
		Scheme:   "postgres",
		User:     url.UserPassword("postgres", clave),
		Host:     "db:5432",
		Path:     "/diverley",
		RawQuery: "sslmode=disable",
	}
	return u.String(), nil
}
