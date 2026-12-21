// Semilla crea la empresa de demostración Constructora Andina S.A.S. (la
// misma de la demo móvil) con colaboradores, temas, una evaluación y
// avance de las últimas dos semanas.
//
// Uso: DATABASE_URL=... go run ./cmd/semilla (o con POSTGRES_PASSWORD dentro del compose)
//
// Si la empresa ya existe, la borra y la crea de nuevo.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math/rand/v2"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/api"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/db"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/plantilla"
)

const (
	nitDemo   = "900123456"
	codigo    = "ANDINA"
	claveDemo = "Demo12345"
	emailDemo = "admin@andina.demo"
)

type persona struct {
	nombre, documento, cargo, area string
	// constancia: qué tanto practica (0 a 1).
	constancia float64
}

var personas = []persona{
	{"Andrés Gómez", "1020345678", "Supervisor de obra", "Obra Torre Norte", 0.9},
	{"Laura Martínez", "1032456789", "Coordinadora HSEQ", "HSEQ", 0.95},
	{"Jhon Fredy Ríos", "79845123", "Operario", "Obra Torre Norte", 0.6},
	{"Carolina Pérez", "52789456", "Almacenista", "Almacén", 0.7},
	{"Luis Ángel Torres", "1018456123", "Operario", "Obra Torre Norte", 0.35},
	{"Diana Suárez", "1001234567", "Residente de obra", "Obra Torre Norte", 0.8},
	{"Óscar Medina", "80123456", "Técnico de mantenimiento", "Mantenimiento", 0.5},
	{"Paola Castro", "1022334455", "Auxiliar SST", "HSEQ", 0.85},
	{"Camilo Herrera", "1098765432", "Operario", "Almacén", 0.2},
	{"Sandra Vargas", "39456123", "Técnica de mantenimiento", "Mantenimiento", 0.65},
}

func main() {
	ctx := context.Background()
	url, err := db.URLDesdeEntorno()
	if err != nil {
		log.Fatal(err)
	}
	pool, err := db.Conectar(ctx, url)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()
	if err := db.Migrar(ctx, pool); err != nil {
		log.Fatal(err)
	}
	tx, err := pool.Begin(ctx)
	if err != nil {
		log.Fatal(err)
	}
	defer tx.Rollback(ctx)
	if err := sembrar(ctx, tx); err != nil {
		log.Fatal(err)
	}
	if err := tx.Commit(ctx); err != nil {
		log.Fatal(err)
	}
	fmt.Println("Empresa de demostración lista: Constructora Andina S.A.S.")
	fmt.Printf("  Administrador: %s / %s\n", emailDemo, claveDemo)
	fmt.Printf("  Colaboradores: código %s, documento (p. ej. %s) y clave %s\n", codigo, personas[0].documento, claveDemo)
}

func sembrar(ctx context.Context, tx pgx.Tx) error {
	if _, err := tx.Exec(ctx, `delete from empresas where nit = $1 or codigo = $2`, nitDemo, codigo); err != nil {
		return err
	}
	ahora := time.Now()
	var empresaID string
	if err := tx.QueryRow(ctx, `insert into empresas (razon_social, nit, sector, ciudad, direccion, telefono,
		num_empleados, codigo) values ('Constructora Andina S.A.S.', $1, 'Construcción', 'Bogotá',
		'Cra. 7 # 71-21', '601 555 0123', '51 a 200', $2) returning id`, nitDemo, codigo).Scan(&empresaID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `insert into suscripciones (empresa_id, plan_id, estado, periodo, inicio, fin)
		values ($1, 'basico', 'activa', 'mensual', $2, $3)`, empresaID, ahora.AddDate(0, 0, -20), ahora.AddDate(0, 0, 10)); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `insert into pagos (empresa_id, plan_id, periodo, valor, estado, proveedor, referencia, creado)
		values ($1, 'basico', 'mensual', 390000, 'aprobado', 'simulado', 'SIM-DEMO01', $2)`, empresaID, ahora.AddDate(0, 0, -20)); err != nil {
		return err
	}
	hash, err := auth.HashClave(claveDemo)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `insert into usuarios (empresa_id, rol, nombre, email, cargo, clave_hash)
		values ($1, 'admin', 'Diego Ramírez', $2, 'Líder HSEQ', $3)`, empresaID, emailDemo, hash); err != nil {
		return err
	}

	temas, err := plantilla.Temas()
	if err != nil {
		return err
	}
	if err := api.ImportarTemas(ctx, tx, empresaID, temas, true); err != nil {
		return err
	}
	ev, err := plantilla.EvaluacionEjemplo()
	if err != nil {
		return err
	}
	limite := ahora.AddDate(0, 0, 12).Format("2006-01-02")
	evID, err := api.CrearEvaluacion(ctx, tx, empresaID, api.Evaluacion{
		Titulo: ev.Titulo, Descripcion: ev.Descripcion, DuracionMin: 15, PuntajeMinimo: 70,
		IntentosMax: 2, FechaLimite: &limite, Publicada: true, Preguntas: ev.Preguntas,
	})
	if err != nil {
		return err
	}

	// Lecciones en orden y preguntas de la evaluación.
	filas, err := tx.Query(ctx, `select l.id, (select count(*) from preguntas p where p.leccion_id = l.id)::int
		from lecciones l join temas t on t.id = l.tema_id where t.empresa_id = $1 order by t.orden, l.orden`, empresaID)
	if err != nil {
		return err
	}
	type lec struct {
		id    string
		total int
	}
	lecciones, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (lec, error) {
		var l lec
		return l, f.Scan(&l.id, &l.total)
	})
	if err != nil {
		return err
	}
	filas, err = tx.Query(ctx, `select id, tema, enunciado, opciones, correcta, explicacion, fuente
		from preguntas_evaluacion where evaluacion_id = $1 order by orden`, evID)
	if err != nil {
		return err
	}
	pregEv, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (juego.PreguntaEvaluacion, error) {
		var p juego.PreguntaEvaluacion
		var o []byte
		if err := f.Scan(&p.ID, &p.Tema, &p.Enunciado, &o, &p.Correcta, &p.Explicacion, &p.Fuente); err != nil {
			return p, err
		}
		return p, json.Unmarshal(o, &p.Opciones)
	})
	if err != nil {
		return err
	}

	azar := rand.New(rand.NewPCG(7, 13))
	for _, p := range personas {
		var uid string
		if err := tx.QueryRow(ctx, `insert into usuarios (empresa_id, rol, nombre, documento, cargo, area, clave_hash, creado)
			values ($1, 'colaborador', $2, $3, $4, $5, $6, $7) returning id`,
			empresaID, p.nombre, p.documento, p.cargo, p.area, hash, ahora.AddDate(0, 0, -20)).Scan(&uid); err != nil {
			return err
		}
		// Dos semanas de práctica: cada día, según la constancia, hace 0 a 2 lecciones.
		siguiente, xp, racha := 0, 0, 0
		var ultima *time.Time
		for d := 14; d >= 0; d-- {
			dia := ahora.AddDate(0, 0, -d)
			if azar.Float64() > p.constancia {
				continue
			}
			for range 1 + azar.IntN(2) {
				// Con la ruta terminada, repasa una lección ya hecha.
				k := siguiente
				if k >= len(lecciones) {
					k = azar.IntN(len(lecciones))
				}
				l := lecciones[k]
				aciertos := l.total - azar.IntN(3)
				if aciertos < 0 {
					aciertos = 0
				}
				gana := juego.XPLeccion(aciertos, l.total)
				fecha := time.Date(dia.Year(), dia.Month(), dia.Day(), 8+azar.IntN(10), azar.IntN(60), 0, 0, juego.Bogota)
				if fecha.After(ahora) {
					fecha = ahora.Add(-time.Minute)
				}
				if _, err := tx.Exec(ctx, `insert into practicas (usuario_id, leccion_id, aciertos, total, xp, fecha)
					values ($1, $2, $3, $4, $5, $6)`, uid, l.id, aciertos, l.total, gana, fecha); err != nil {
					return err
				}
				racha = juego.NuevaRacha(racha, ultima, fecha)
				dia := juego.Dia(fecha)
				ultima = &dia
				xp += gana
				if siguiente < len(lecciones) {
					siguiente++
				}
			}
		}
		// Los más constantes ya presentaron la evaluación.
		if p.constancia >= 0.6 && len(pregEv) > 0 {
			resp := map[string]juego.Respuesta{}
			for _, q := range pregEv {
				if azar.Float64() < p.constancia {
					resp[q.ID] = juego.Respuesta{q.Correcta}
				} else {
					resp[q.ID] = juego.Respuesta{(q.Correcta + 1) % len(q.Opciones)}
				}
			}
			c := juego.Calificar(pregEv, resp, 70)
			gana := juego.XPEvaluacion(c.Aciertos, c.Aprobado)
			pj, _ := json.Marshal(pregEv)
			rj, _ := json.Marshal(resp)
			fin := ahora.AddDate(0, 0, -azar.IntN(5)).Add(-time.Hour)
			if _, err := tx.Exec(ctx, `insert into intentos (usuario_id, evaluacion_id, preguntas, respuestas, aciertos,
				total, puntaje, aprobado, xp, inicio, fin) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
				uid, evID, pj, rj, c.Aciertos, c.Total, c.Puntaje, c.Aprobado, gana, fin.Add(-8*time.Minute), fin); err != nil {
				return err
			}
			xp += gana
			if dia := juego.Dia(fin); ultima == nil || dia.After(*ultima) {
				racha = juego.NuevaRacha(racha, ultima, fin)
				ultima = &dia
			}
		}
		if _, err := tx.Exec(ctx, `update usuarios set xp = $1, racha = $2, ultima_practica = $3 where id = $4`,
			xp, racha, ultima, uid); err != nil {
			return err
		}
	}
	return nil
}
