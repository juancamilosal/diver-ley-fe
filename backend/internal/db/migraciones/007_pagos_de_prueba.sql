-- Pagos de prueba: los hace el servicio de pruebas (SITIO_PRUEBAS=true), que
-- comparte la base con producción. No toman número de cuenta de cobro ni se
-- suman a los ingresos, y cada servicio solo procesa los suyos.
alter table pagos add column if not exists prueba boolean not null default false;

create or replace function pagos_numerar() returns trigger language plpgsql as $$
begin
    if new.estado = 'aprobado' and new.numero_cobro is null and not new.prueba then
        new.numero_cobro := nextval('pagos_numero_cobro');
    end if;
    return new;
end
$$;
