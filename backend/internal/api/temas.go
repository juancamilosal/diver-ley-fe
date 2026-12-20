package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/juancamilosal/diver-ley-fe/backend/internal/auth"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/juego"
	"github.com/juancamilosal/diver-ley-fe/backend/internal/plantilla"
)

// Tema de preparación con sus lecciones y preguntas.
type Tema struct {
	ID             string    `json:"id"`
	Titulo         string    `json:"titulo"`
	Norma          string    `json:"norma"`
	Descripcion    string    `json:"descripcion"`
	Tipo           string    `json:"tipo"`
	Orden          int       `json:"orden"`
	Publicado      bool      `json:"publicado"`
	Creado         time.Time `json:"creado"`
	TotalLecciones int       `json:"totalLecciones"`
	TotalPreguntas int       `json:"totalPreguntas"`
	Lecciones      []Leccion `json:"lecciones,omitempty"`
}

type Leccion struct {
	ID        string           `json:"id"`
	Titulo    string           `json:"titulo"`
	Preguntas []juego.Pregunta `json:"preguntas"`
}

func (s *Servidor) listarTemas(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	filas, err := s.db.Query(r.Context(), `select t.id, t.titulo, t.norma, t.descripcion, t.tipo, t.orden,
			t.publicado, t.creado,
			(select count(*) from lecciones l where l.tema_id = t.id)::int,
			(select count(*) from preguntas p join lecciones l on l.id = p.leccion_id where l.tema_id = t.id)::int
		from temas t where t.empresa_id = $1 order by t.orden, t.creado`, ses.EmpresaID)
	if err != nil {
		return err
	}
	temas, err := pgx.CollectRows(filas, func(f pgx.CollectableRow) (Tema, error) {
		var t Tema
		return t, f.Scan(&t.ID, &t.Titulo, &t.Norma, &t.Descripcion, &t.Tipo, &t.Orden, &t.Publicado,
			&t.Creado, &t.TotalLecciones, &t.TotalPreguntas)
	})
	if err != nil {
		return err
	}
	if temas == nil {
		temas = []Tema{}
	}
	responder(w, http.StatusOK, map[string]any{"temas": temas})
	return nil
}

// tema carga un tema completo, solo si es de la empresa.
func (s *Servidor) tema(ctx context.Context, empresaID, id string) (Tema, error) {
	var t Tema
	err := s.db.QueryRow(ctx, `select id, titulo, norma, descripcion, tipo, orden, publicado, creado
		from temas where id::text = $1 and empresa_id = $2`, id, empresaID).
		Scan(&t.ID, &t.Titulo, &t.Norma, &t.Descripcion, &t.Tipo, &t.Orden, &t.Publicado, &t.Creado)
	if err == pgx.ErrNoRows {
		return t, noEncontrado("El tema")
	}
	if err != nil {
		return t, err
	}
	filas, err := s.db.Query(ctx, `select l.id, l.titulo, p.id, p.tipo, p.enunciado, p.opciones, p.correcta,
			p.explicacion, p.fuente, p.correctas, p.grupos
		from lecciones l left join preguntas p on p.leccion_id = l.id
		where l.tema_id = $1 order by l.orden, l.id, p.orden`, t.ID)
	if err != nil {
		return t, err
	}
	defer filas.Close()
	t.Lecciones = []Leccion{}
	for filas.Next() {
		var lid, ltitulo string
		var pid, tipo, enunciado, explicacion, fuente *string
		var opciones, correctas, grupos []byte
		var correcta *int
		if err := filas.Scan(&lid, &ltitulo, &pid, &tipo, &enunciado, &opciones, &correcta, &explicacion, &fuente,
			&correctas, &grupos); err != nil {
			return t, err
		}
		if n := len(t.Lecciones); n == 0 || t.Lecciones[n-1].ID != lid {
			t.Lecciones = append(t.Lecciones, Leccion{ID: lid, Titulo: ltitulo, Preguntas: []juego.Pregunta{}})
		}
		if pid == nil {
			continue
		}
		p := juego.Pregunta{ID: *pid, Tipo: *tipo, Enunciado: *enunciado, Correcta: *correcta,
			Explicacion: *explicacion, Fuente: *fuente}
		if err := errors.Join(json.Unmarshal(opciones, &p.Opciones), json.Unmarshal(correctas, &p.Correctas),
			json.Unmarshal(grupos, &p.Grupos)); err != nil {
			return t, err
		}
		p.Normalizar()
		l := &t.Lecciones[len(t.Lecciones)-1]
		l.Preguntas = append(l.Preguntas, p)
		t.TotalPreguntas++
	}
	t.TotalLecciones = len(t.Lecciones)
	return t, filas.Err()
}

func (s *Servidor) verTema(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	t, err := s.tema(r.Context(), ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	responder(w, http.StatusOK, t)
	return nil
}

func (t *Tema) validar() error {
	t.Titulo = strings.TrimSpace(t.Titulo)
	t.Norma = strings.TrimSpace(t.Norma)
	t.Descripcion = strings.TrimSpace(t.Descripcion)
	if t.Titulo == "" {
		return invalido("Escribe el título del tema")
	}
	if t.Tipo != "procedimiento" {
		t.Tipo = "norma"
	}
	if t.Publicado && t.Lecciones != nil && len(t.Lecciones) == 0 {
		return invalido("Agrega al menos una lección antes de publicar el tema")
	}
	for i := range t.Lecciones {
		l := &t.Lecciones[i]
		l.Titulo = strings.TrimSpace(l.Titulo)
		if l.Titulo == "" {
			return invalido(fmt.Sprintf("La lección %d no tiene título", i+1))
		}
		if t.Publicado && len(l.Preguntas) == 0 {
			return invalido(fmt.Sprintf("La lección \"%s\" no tiene preguntas. Agrégale al menos una o guarda el tema sin publicar.", l.Titulo))
		}
		for j := range l.Preguntas {
			p := &l.Preguntas[j]
			p.Normalizar()
			if err := p.Validar(); err != nil {
				return invalido(fmt.Sprintf("Lección \"%s\", pregunta %d: %s", l.Titulo, j+1, err))
			}
		}
	}
	return nil
}

// guardarLecciones deja las lecciones del tema como vienen: actualiza las
// que ya existen (así no se pierde el avance de los colaboradores), crea
// las nuevas y borra las que ya no están. Las preguntas se reemplazan.
func guardarLecciones(ctx context.Context, tx pgx.Tx, temaID string, lecciones []Leccion) error {
	var conservar []string
	for i, l := range lecciones {
		id := l.ID
		if id != "" {
			tag, err := tx.Exec(ctx, `update lecciones set titulo = $1, orden = $2
				where id::text = $3 and tema_id = $4`, l.Titulo, i, id, temaID)
			if err != nil {
				return err
			}
			if tag.RowsAffected() == 0 {
				id = ""
			}
		}
		if id == "" {
			if err := tx.QueryRow(ctx, `insert into lecciones (tema_id, titulo, orden) values ($1, $2, $3)
				returning id`, temaID, l.Titulo, i).Scan(&id); err != nil {
				return err
			}
		}
		conservar = append(conservar, id)
		if _, err := tx.Exec(ctx, `delete from preguntas where leccion_id = $1`, id); err != nil {
			return err
		}
		for j, p := range l.Preguntas {
			p.Normalizar()
			opciones, _ := json.Marshal(p.Opciones)
			correctas, _ := json.Marshal(p.Correctas)
			grupos, _ := json.Marshal(p.Grupos)
			if _, err := tx.Exec(ctx, `insert into preguntas (leccion_id, tipo, enunciado, opciones, correcta,
				explicacion, fuente, orden, correctas, grupos) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
				id, p.Tipo, p.Enunciado, opciones, p.Correcta, p.Explicacion, p.Fuente, j, correctas, grupos); err != nil {
				return err
			}
		}
	}
	if conservar == nil {
		conservar = []string{}
	}
	_, err := tx.Exec(ctx, `delete from lecciones where tema_id = $1 and not (id::text = any($2))`, temaID, conservar)
	return err
}

func (s *Servidor) crearTema(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	var t Tema
	if err := leer(r, &t); err != nil {
		return err
	}
	if err := t.validar(); err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var id string
	err = tx.QueryRow(ctx, `insert into temas (empresa_id, titulo, norma, descripcion, tipo, publicado, orden)
		values ($1, $2, $3, $4, $5, $6, (select coalesce(max(orden), 0) + 1 from temas where empresa_id = $1))
		returning id`, ses.EmpresaID, t.Titulo, t.Norma, t.Descripcion, t.Tipo, t.Publicado).Scan(&id)
	if err != nil {
		return err
	}
	if err := guardarLecciones(ctx, tx, id, t.Lecciones); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	creado, err := s.tema(ctx, ses.EmpresaID, id)
	if err != nil {
		return err
	}
	responder(w, http.StatusCreated, creado)
	return nil
}

func (s *Servidor) editarTema(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	actual, err := s.tema(ctx, ses.EmpresaID, r.PathValue("id"))
	if err != nil {
		return err
	}
	var t Tema
	if err := leer(r, &t); err != nil {
		return err
	}
	if err := t.validar(); err != nil {
		return err
	}
	// Publicar sin mandar las lecciones: se revisan las que ya tiene.
	if t.Publicado && t.Lecciones == nil {
		if len(actual.Lecciones) == 0 {
			return invalido("Agrega al menos una lección antes de publicar el tema")
		}
		for _, l := range actual.Lecciones {
			if len(l.Preguntas) == 0 {
				return invalido(fmt.Sprintf("La lección \"%s\" no tiene preguntas", l.Titulo))
			}
		}
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `update temas set titulo = $1, norma = $2, descripcion = $3, tipo = $4,
		publicado = $5, orden = $6 where id = $7`,
		t.Titulo, t.Norma, t.Descripcion, t.Tipo, t.Publicado, t.Orden, actual.ID); err != nil {
		return err
	}
	if t.Lecciones != nil {
		if err := guardarLecciones(ctx, tx, actual.ID, t.Lecciones); err != nil {
			return err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	return s.verTema(w, r, ses)
}

func (s *Servidor) eliminarTema(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	tag, err := s.db.Exec(r.Context(), `delete from temas where id::text = $1 and empresa_id = $2`,
		r.PathValue("id"), ses.EmpresaID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return noEncontrado("El tema")
	}
	responder(w, http.StatusOK, map[string]bool{"ok": true})
	return nil
}

// importarEjemplo copia los temas de ejemplo de la app móvil a la empresa,
// sin publicar, para que el administrador los revise antes.
func (s *Servidor) importarEjemplo(w http.ResponseWriter, r *http.Request, ses *auth.Sesion) error {
	ctx := r.Context()
	temas, err := plantilla.Temas()
	if err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := ImportarTemas(ctx, tx, ses.EmpresaID, temas, false); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return err
	}
	return s.listarTemas(w, r, ses)
}

// ImportarTemas guarda temas de la plantilla en la empresa.
func ImportarTemas(ctx context.Context, tx pgx.Tx, empresaID string, temas []plantilla.Tema, publicar bool) error {
	for _, pt := range temas {
		var id string
		err := tx.QueryRow(ctx, `insert into temas (empresa_id, titulo, norma, descripcion, tipo, publicado, orden)
			values ($1, $2, $3, $4, $5, $6, (select coalesce(max(orden), 0) + 1 from temas where empresa_id = $1))
			returning id`, empresaID, pt.Titulo, pt.Norma, pt.Descripcion, pt.Tipo, publicar).Scan(&id)
		if err != nil {
			return err
		}
		var lecciones []Leccion
		for _, l := range pt.Lecciones {
			lecciones = append(lecciones, Leccion{Titulo: l.Titulo, Preguntas: l.Preguntas})
		}
		if err := guardarLecciones(ctx, tx, id, lecciones); err != nil {
			return err
		}
	}
	return nil
}
