-- El NIT queda en 9 números, sin dígito de verificación: se quita el
-- "-7" y los puntos de los NIT que ya estaban guardados. Si al quitarlo
-- quedara repetido con otra empresa, ese NIT se deja como estaba.
update empresas e
set nit = regexp_replace(split_part(e.nit, '-', 1), '[^0-9]', '', 'g')
where e.nit <> regexp_replace(split_part(e.nit, '-', 1), '[^0-9]', '', 'g')
  and not exists (
    select 1 from empresas o
    where o.id <> e.id
      and o.nit = regexp_replace(split_part(e.nit, '-', 1), '[^0-9]', '', 'g')
  );
