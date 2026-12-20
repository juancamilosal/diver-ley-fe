"use client";

import Link from "next/link";
import { Aviso, Cargando, Insignia, Tarjeta } from "@/components/ui";
import { fechaHora, pesos } from "@/lib/formato";
import type { PagoPlataforma } from "@/lib/plataforma";
import { useDatos } from "@/lib/useDatos";

export default function PagosPlataforma() {
  const { datos, error } = useDatos<PagoPlataforma[]>("/plataforma/pagos");
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;
  const aprobado = datos.filter((p) => p.estado === "aprobado").reduce((t, p) => t + p.valor, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Pagos</h1>
        <p className="mt-1 text-texto-suave">
          {datos.length} pagos · {pesos(aprobado)} aprobados
        </p>
      </div>
      <Tarjeta className="overflow-hidden">
        {datos.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-texto-suave">Todavía no hay pagos. Los que registres a mano desde una empresa también aparecen aquí.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-4 py-3">Empresa</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Medio y referencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gris">
                {datos.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3 whitespace-nowrap">{fechaHora(p.creado)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/plataforma/empresas/${p.empresaId}`} className="font-semibold hover:underline">
                        {p.empresa}
                      </Link>
                    </td>
                    <td className="px-4 py-3 capitalize">
                      {p.planId} · {p.periodo}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{pesos(p.valor)}</td>
                    <td className="px-4 py-3">
                      <Insignia color={p.estado === "aprobado" ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}>{p.estado}</Insignia>
                    </td>
                    <td className="px-4 py-3 text-texto-suave">
                      {p.proveedor} · {p.referencia}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>
    </div>
  );
}
