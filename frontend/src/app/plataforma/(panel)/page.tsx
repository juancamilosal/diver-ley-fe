"use client";

import { AlarmClock, ArrowRight, Building2, CircleDollarSign, Flame, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { Aviso, Cargando, Estadistica, Insignia, Tarjeta } from "@/components/ui";
import { fechaCorta, haceCuanto, pesos } from "@/lib/formato";
import { estadoDe, ultimoDia, venceEn, type ResumenPlataforma } from "@/lib/plataforma";
import { useDatos } from "@/lib/useDatos";

export default function ResumenPlataforma() {
  const { datos: r, error } = useDatos<ResumenPlataforma>("/plataforma/resumen");
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!r) return <Cargando />;

  const estados = [
    { texto: "Activas", n: r.activas, color: "bg-verde" },
    { texto: "En prueba", n: r.enPrueba, color: "bg-dorado" },
    { texto: "Canceladas (aún vigentes)", n: r.canceladas, color: "bg-gris-oscuro" },
    { texto: "Vencidas", n: r.vencidas, color: "bg-naranja" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold tracking-[0.14em] text-dorado-oscuro uppercase">Plataforma</p>
        <h1 className="mt-1 text-3xl">Resumen de Diver_Ley</h1>
        <p className="mt-1 text-texto-suave">Todas las empresas, sus suscripciones y lo que ingresa.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Estadistica icono={<Building2 />} valor={r.empresas} etiqueta="Empresas" />
        <Estadistica icono={<Users />} valor={r.colaboradoresActivos} etiqueta={`Colaboradores activos (de ${r.colaboradores})`} color="text-navy" fondo="bg-navy/10" />
        <Estadistica icono={<TrendingUp />} valor={pesos(r.ingresoMensual)} etiqueta="Ingreso mensual de las activas" color="text-dorado-oscuro" fondo="bg-dorado-suave" />
        <Estadistica icono={<CircleDollarSign />} valor={pesos(r.ingresosMes)} etiqueta={`Cobrado este mes · ${pesos(r.ingresosTotal)} en total`} color="text-verde-oscuro" fondo="bg-verde-suave" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <Tarjeta className="p-6">
          <h2 className="text-lg">Suscripciones</h2>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-gris">
            {estados.map((e) => e.n > 0 && <span key={e.texto} className={`${e.color} h-full border-r-2 border-white last:border-r-0`} style={{ width: `${(e.n / Math.max(1, r.empresas)) * 100}%` }} />)}
          </div>
          <ul className="mt-5 space-y-3">
            {estados.map((e) => (
              <li key={e.texto} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2.5">
                  <span className={`size-2.5 rounded-full ${e.color}`} /> {e.texto}
                </span>
                <span className="font-titulo font-bold tabular-nums">{e.n}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex items-center gap-2 border-t border-gris pt-4 text-sm text-texto-suave">
            <Flame size={16} className="text-naranja" /> {r.practicasSemana} lecciones completadas en los últimos 7 días
          </div>
        </Tarjeta>

        <Tarjeta className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-gris px-6 py-4">
            <h2 className="flex items-center gap-2 text-lg">
              <AlarmClock size={19} className="text-naranja" /> Vencen en los próximos 15 días
            </h2>
            <Insignia color={r.porVencer ? "bg-naranja-suave text-naranja-oscuro" : undefined}>{r.porVencer}</Insignia>
          </div>
          {r.proximasVencer.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-texto-suave">Ninguna suscripción vence pronto.</p>
          ) : (
            <ul className="divide-y divide-gris">
              {r.proximasVencer.map((e) => (
                <li key={e.id}>
                  <Link href={`/plataforma/empresas/${e.id}`} className="flex items-center gap-4 px-6 py-3 hover:bg-fondo">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{e.razonSocial}</p>
                      <p className="truncate text-xs text-texto-suave">
                        {e.plan} · {e.adminEmail ?? "sin administrador"}
                      </p>
                    </div>
                    <Insignia color={estadoDe(e).color}>{estadoDe(e).texto}</Insignia>
                    <div className="w-32 text-right text-sm">
                      <p className="font-semibold">{fechaCorta(ultimoDia(e.fin))}</p>
                      <p className="text-xs text-naranja-oscuro">{venceEn(e)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-gris px-6 py-4">
            <h2 className="text-lg">Empresas recientes</h2>
            <Link href="/plataforma/empresas" className="flex items-center gap-1 text-sm font-semibold text-verde hover:underline">
              Ver todas <ArrowRight size={15} />
            </Link>
          </div>
          <ul className="divide-y divide-gris">
            {r.recientes.map((e) => (
              <li key={e.id}>
                <Link href={`/plataforma/empresas/${e.id}`} className="flex items-center gap-4 px-6 py-3 hover:bg-fondo">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.razonSocial}</p>
                    <p className="text-xs text-texto-suave">
                      Se registró {fechaCorta(e.creada)} · {e.activos} colaboradores · actividad: {haceCuanto(e.ultimaActividad).toLowerCase()}
                    </p>
                  </div>
                  <Insignia color={estadoDe(e).color}>{estadoDe(e).texto}</Insignia>
                </Link>
              </li>
            ))}
            {r.recientes.length === 0 && <li className="px-6 py-10 text-center text-sm text-texto-suave">Todavía no hay empresas.</li>}
          </ul>
        </Tarjeta>

        <Tarjeta className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-gris px-6 py-4">
            <h2 className="text-lg">Últimos pagos</h2>
            <Link href="/plataforma/pagos" className="flex items-center gap-1 text-sm font-semibold text-verde hover:underline">
              Ver todos <ArrowRight size={15} />
            </Link>
          </div>
          <ul className="divide-y divide-gris">
            {r.ultimosPagos.map((p) => (
              <li key={p.id} className="flex items-center gap-4 px-6 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/plataforma/empresas/${p.empresaId}`} className="truncate font-semibold hover:underline">
                    {p.empresa}
                  </Link>
                  <p className="text-xs text-texto-suave">
                    {fechaCorta(p.creado)} · {p.periodo} · {p.proveedor}
                  </p>
                </div>
                <span className={`font-titulo font-bold tabular-nums ${p.estado === "aprobado" ? "" : "text-naranja-oscuro line-through"}`}>{pesos(p.valor)}</span>
              </li>
            ))}
            {r.ultimosPagos.length === 0 && <li className="px-6 py-10 text-center text-sm text-texto-suave">Todavía no hay pagos.</li>}
          </ul>
        </Tarjeta>
      </div>
    </div>
  );
}
