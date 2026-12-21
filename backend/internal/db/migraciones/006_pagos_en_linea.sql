-- Pagos en línea (Mercado Pago) y cuentas de cobro.

alter table pagos drop constraint if exists pagos_estado_check;
alter table pagos add constraint pagos_estado_check
    check (estado in ('aprobado', 'rechazado', 'pendiente', 'reembolsado'));

-- Id del pago en el proveedor (la "referencia" guarda el id del cobro).
alter table pagos add column if not exists id_proveedor text;
-- Estado tal como lo da el proveedor, por ejemplo "rejected cc_rejected_insufficient_amount".
alter table pagos add column if not exists detalle text not null default '';
-- Periodo que cubrió el pago (se llena al aprobarse).
alter table pagos add column if not exists periodo_inicio timestamptz;
alter table pagos add column if not exists periodo_fin timestamptz;
alter table pagos add column if not exists actualizado timestamptz not null default now();
update pagos set actualizado = creado;

-- Número consecutivo de la cuenta de cobro: se asigna al aprobarse el pago.
alter table pagos add column if not exists numero_cobro integer unique;
create sequence if not exists pagos_numero_cobro;

with n as (
    select id, row_number() over (order by creado, id) as numero
    from pagos where estado = 'aprobado' and numero_cobro is null
)
update pagos p set numero_cobro = n.numero from n where p.id = n.id;

select setval('pagos_numero_cobro', coalesce((select max(numero_cobro) from pagos), 0) + 1, false);

create or replace function pagos_numerar() returns trigger language plpgsql as $$
begin
    if new.estado = 'aprobado' and new.numero_cobro is null then
        new.numero_cobro := nextval('pagos_numero_cobro');
    end if;
    return new;
end
$$;

drop trigger if exists pagos_numerar on pagos;
create trigger pagos_numerar before insert or update on pagos
    for each row execute function pagos_numerar();

create index if not exists pagos_pendientes on pagos (empresa_id) where estado = 'pendiente';
