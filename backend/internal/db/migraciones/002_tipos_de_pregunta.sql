-- Tipos nuevos de pregunta: selección múltiple, arrastrar a los espacios,
-- relacionar parejas y clasificar en grupos. Las evaluaciones pasan a
-- aceptar todos los tipos (antes solo tenían preguntas de una opción).

alter table preguntas drop constraint preguntas_tipo_check;
alter table preguntas add constraint preguntas_tipo_check check (tipo in
    ('opcion', 'vf', 'completar', 'ordenar', 'multiple', 'arrastrar', 'emparejar', 'clasificar'));
-- Clave de los tipos con varias respuestas (ver juego.Pregunta).
alter table preguntas add column correctas jsonb not null default '[]';
-- Parejas (emparejar) o nombres de los grupos (clasificar).
alter table preguntas add column grupos jsonb not null default '[]';

alter table preguntas_evaluacion add column tipo text not null default 'opcion' check (tipo in
    ('opcion', 'vf', 'completar', 'ordenar', 'multiple', 'arrastrar', 'emparejar', 'clasificar'));
alter table preguntas_evaluacion add column correctas jsonb not null default '[]';
alter table preguntas_evaluacion add column grupos jsonb not null default '[]';
alter table preguntas_evaluacion alter column correcta set default -1;
