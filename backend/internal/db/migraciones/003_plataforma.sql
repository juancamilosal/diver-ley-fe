-- Administradores de la plataforma (el dueño de Diver_Ley). No pertenecen a
-- ninguna empresa: ven y administran todas. Se crean con las variables
-- PLATAFORMA_CORREO y PLATAFORMA_CLAVE al arrancar la API.
create table administradores_plataforma (
    id         uuid primary key default gen_random_uuid(),
    nombre     text not null default 'Administrador de Diver_Ley',
    email      text not null,
    clave_hash text not null,
    creado     timestamptz not null default now()
);
create unique index administradores_plataforma_email on administradores_plataforma (lower(email));
