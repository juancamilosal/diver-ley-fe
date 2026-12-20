-- Esquema inicial de Diver_Ley web: empresas con suscripción, sus
-- usuarios (administrador y colaboradores), temas de estudio y evaluaciones.

create table planes (
    id                text primary key,
    nombre            text    not null,
    descripcion       text    not null default '',
    max_colaboradores int     not null,
    precio_mensual    integer not null, -- pesos colombianos
    orden             int     not null default 0
);

insert into planes (id, nombre, descripcion, max_colaboradores, precio_mensual, orden) values
    ('basico', 'Básico', 'Para equipos pequeños que empiezan con su capacitación HSEQ.', 25, 390000, 1),
    ('profesional', 'Profesional', 'Para empresas con varias áreas o frentes de trabajo.', 100, 1290000, 2),
    ('empresarial', 'Empresarial', 'Para empresas grandes y con contratistas.', 300, 3490000, 3);

create table empresas (
    id            uuid primary key default gen_random_uuid(),
    razon_social  text not null,
    nit           text not null unique,
    sector        text not null default '',
    ciudad        text not null default '',
    direccion     text not null default '',
    telefono      text not null default '',
    num_empleados text not null default '',
    -- Código corto con el que los colaboradores entran desde el celular.
    codigo        text not null unique,
    creada        timestamptz not null default now()
);

create table suscripciones (
    empresa_id uuid primary key references empresas (id) on delete cascade,
    plan_id    text not null references planes (id),
    estado     text not null check (estado in ('prueba', 'activa', 'cancelada')),
    periodo    text not null check (periodo in ('mensual', 'anual')),
    inicio     timestamptz not null default now(),
    fin        timestamptz not null,
    -- Cancelada: sigue funcionando hasta "fin" y no se renueva.
    actualizada timestamptz not null default now()
);

create table pagos (
    id         uuid primary key default gen_random_uuid(),
    empresa_id uuid not null references empresas (id) on delete cascade,
    plan_id    text not null references planes (id),
    periodo    text not null,
    valor      integer not null,
    estado     text not null check (estado in ('aprobado', 'rechazado', 'pendiente')),
    proveedor  text not null,
    referencia text not null,
    creado     timestamptz not null default now()
);
create index pagos_empresa on pagos (empresa_id, creado desc);

create table usuarios (
    id              uuid primary key default gen_random_uuid(),
    empresa_id      uuid not null references empresas (id) on delete cascade,
    rol             text not null check (rol in ('admin', 'colaborador')),
    nombre          text not null,
    email           text,
    documento       text,
    cargo           text not null default '',
    area            text not null default '',
    clave_hash      text not null,
    activo          boolean not null default true,
    xp              integer not null default 0,
    racha           integer not null default 0,
    ultima_practica date,
    creado          timestamptz not null default now(),
    unique (empresa_id, documento)
);
create unique index usuarios_email on usuarios (lower(email)) where email is not null;
create index usuarios_empresa on usuarios (empresa_id, rol);

-- Temas de preparación (en la app móvil, "unidades").
create table temas (
    id          uuid primary key default gen_random_uuid(),
    empresa_id  uuid not null references empresas (id) on delete cascade,
    titulo      text not null,
    norma       text not null default '',
    descripcion text not null default '',
    tipo        text not null default 'norma' check (tipo in ('norma', 'procedimiento')),
    orden       int  not null default 0,
    publicado   boolean not null default true,
    creado      timestamptz not null default now()
);
create index temas_empresa on temas (empresa_id, orden);

create table lecciones (
    id      uuid primary key default gen_random_uuid(),
    tema_id uuid not null references temas (id) on delete cascade,
    titulo  text not null,
    orden   int  not null default 0
);
create index lecciones_tema on lecciones (tema_id, orden);

create table preguntas (
    id          uuid primary key default gen_random_uuid(),
    leccion_id  uuid not null references lecciones (id) on delete cascade,
    tipo        text not null check (tipo in ('opcion', 'vf', 'completar', 'ordenar')),
    enunciado   text not null,
    -- En "ordenar", los pasos en el orden correcto. En "vf", Verdadero y Falso.
    opciones    jsonb not null,
    -- Índice de la opción correcta; -1 en "ordenar".
    correcta    int  not null default -1,
    explicacion text not null default '',
    fuente      text not null default '',
    orden       int  not null default 0
);
create index preguntas_leccion on preguntas (leccion_id, orden);

-- Cada vez que un colaborador termina una lección.
create table practicas (
    id         uuid primary key default gen_random_uuid(),
    usuario_id uuid not null references usuarios (id) on delete cascade,
    leccion_id uuid not null references lecciones (id) on delete cascade,
    aciertos   int not null,
    total      int not null,
    xp         int not null,
    fecha      timestamptz not null default now()
);
create index practicas_usuario on practicas (usuario_id, fecha desc);

create table evaluaciones (
    id             uuid primary key default gen_random_uuid(),
    empresa_id     uuid not null references empresas (id) on delete cascade,
    titulo         text not null,
    descripcion    text not null default '',
    tema_id        uuid references temas (id) on delete set null,
    duracion_min   int  not null default 10,
    puntaje_minimo int  not null default 70,
    intentos_max   int  not null default 2,
    fecha_limite   date,
    publicada      boolean not null default false,
    creada         timestamptz not null default now()
);
create index evaluaciones_empresa on evaluaciones (empresa_id, creada desc);

create table preguntas_evaluacion (
    id            uuid primary key default gen_random_uuid(),
    evaluacion_id uuid not null references evaluaciones (id) on delete cascade,
    tema          text not null default '',
    enunciado     text not null,
    opciones      jsonb not null,
    correcta      int  not null,
    explicacion   text not null default '',
    fuente        text not null default '',
    orden         int  not null default 0
);
create index preguntas_evaluacion_ev on preguntas_evaluacion (evaluacion_id, orden);

create table intentos (
    id            uuid primary key default gen_random_uuid(),
    usuario_id    uuid not null references usuarios (id) on delete cascade,
    evaluacion_id uuid not null references evaluaciones (id) on delete cascade,
    -- Preguntas del intento, en el orden en que se mostraron.
    preguntas     jsonb not null,
    respuestas    jsonb,
    aciertos      int,
    total         int not null,
    puntaje       int,
    aprobado      boolean,
    xp            int not null default 0,
    inicio        timestamptz not null default now(),
    fin           timestamptz
);
create index intentos_usuario on intentos (usuario_id, inicio desc);
create index intentos_evaluacion on intentos (evaluacion_id);
