package db

import "testing"

func TestURLDesdeEntorno(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	t.Setenv("POSTGRES_PASSWORD", "")
	if _, err := URLDesdeEntorno(); err == nil {
		t.Fatal("sin ninguna de las dos debía fallar")
	}

	// Sin DATABASE_URL: la base del mismo compose, con la clave escapada.
	t.Setenv("POSTGRES_PASSWORD", "cl@ve/con:raros")
	u, err := URLDesdeEntorno()
	if err != nil || u != "postgres://postgres:cl%40ve%2Fcon%3Araros@db:5432/diverley?sslmode=disable" {
		t.Fatalf("por defecto: %q %v", u, err)
	}

	// DATABASE_URL manda.
	t.Setenv("DATABASE_URL", "postgres://postgres:x@db-abc:5432/diverley?sslmode=disable")
	if u, _ := URLDesdeEntorno(); u != "postgres://postgres:x@db-abc:5432/diverley?sslmode=disable" {
		t.Fatalf("DATABASE_URL: %q", u)
	}
}
