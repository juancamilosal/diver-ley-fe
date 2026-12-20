// Package db abre la conexión a PostgreSQL y aplica las migraciones.
package db

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"sort"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migraciones/*.sql
var migraciones embed.FS

// Conectar abre el pool de conexiones y comprueba que la base responda.
func Conectar(ctx context.Context, url string) (*pgxpool.Pool, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, fmt.Errorf("abrir la base: %w", err)
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("la base no responde: %w", err)
	}
	return pool, nil
}

// Migrar aplica, en orden y una sola vez, los archivos de migraciones/.
func Migrar(ctx context.Context, pool *pgxpool.Pool) error {
	if _, err := pool.Exec(ctx, `create table if not exists migraciones (
		nombre text primary key,
		aplicada timestamptz not null default now())`); err != nil {
		return fmt.Errorf("tabla de migraciones: %w", err)
	}
	nombres, err := fs.Glob(migraciones, "migraciones/*.sql")
	if err != nil {
		return err
	}
	sort.Strings(nombres)
	for _, nombre := range nombres {
		var ya bool
		if err := pool.QueryRow(ctx,
			`select exists(select 1 from migraciones where nombre = $1)`, nombre,
		).Scan(&ya); err != nil {
			return err
		}
		if ya {
			continue
		}
		sql, err := migraciones.ReadFile(nombre)
		if err != nil {
			return err
		}
		tx, err := pool.Begin(ctx)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, string(sql)); err != nil {
			_ = tx.Rollback(ctx)
			return fmt.Errorf("migración %s: %w", nombre, err)
		}
		if _, err := tx.Exec(ctx, `insert into migraciones (nombre) values ($1)`, nombre); err != nil {
			_ = tx.Rollback(ctx)
			return err
		}
		if err := tx.Commit(ctx); err != nil {
			return err
		}
	}
	return nil
}
