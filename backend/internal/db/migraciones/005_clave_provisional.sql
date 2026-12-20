-- La contraseña que pone el administrador (o el dueño de la plataforma) es
-- provisional: al ingresar, la persona crea la suya.
alter table usuarios add column if not exists clave_provisional boolean not null default false;
