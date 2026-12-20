"use client";

import { ArrowLeft, BookOpen, ClipboardCheck, Flame, Mail, Target, Zap } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Aviso, Avatar, Barra, Cargando, Estadistica, Insignia, Tarjeta } from "@/components/ui";
import { type DetalleColaborador } from "@/lib/api";
import { fechaCorta, fechaHora, haceCuanto } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

export default function DetalleColaboradorPagina() {
  const { id } = useParams<{ id: string }>();
  const { datos: c, error } = useDatos<DetalleColaborador>(`/admin/colaboradores/${id}`);
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!c) return <Cargando />;
  return (
    <div className="space-y-6">
      <Link href="/admin/colaboradores" className="inline-flex items-center gap-1 text-sm font-extrabold text-verde uppercase hover:underline">
        <ArrowLeft size={16} /> Colaboradores
      </Link>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar nombre={c.nombre} tamano={64} />
        <div className="flex-1">
          <h1 className="text-3xl">{c.nombre}</h1>
          <p className="text-texto-suave">
            {[c.cargo, c.area, `CC ${c.documento}`].filter(Boolean).join(" · ")}
            {c.email && (
              <span className="ml-2 inline-flex items-center gap-1">
                <Mail size={14} /> {c.email}
              </span>
            )}
          </p>
        </div>
        {!c.activo && <Insignia color="bg-naranja-suave text-naranja-oscuro">Inactivo</Insignia>}
        <p className="text-sm text-texto-suave">Última práctica: {haceCuanto(c.ultimaPractica)}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Estadistica icono={<Target />} valor={`${c.avance} %`} etiqueta={`${c.leccionesCompletadas} de ${c.totalLecciones} lecciones`} />
        <Estadistica icono={<Zap />} valor={c.xp} etiqueta={`XP en total · ${c.xpSemana} esta semana`} fondo="bg-dorado-suave" color="text-dorado-oscuro" />
        <Estadistica icono={<Flame />} valor={`${c.racha} días`} etiqueta="Racha actual" fondo="bg-naranja-suave" color="text-naranja" />
        <Estadistica
          icono={<ClipboardCheck />}
          valor={c.promedioEvaluaciones === null ? "—" : `${c.promedioEvaluaciones} %`}
          etiqueta={`${c.evaluacionesAprobadas} de ${c.evaluacionesPresentadas} evaluaciones aprobadas`}
          fondo="bg-gris"
          color="text-navy"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-6">
          <h2 className="mb-4 text-lg">Avance por tema</h2>
          {(c.temas ?? []).length === 0 ? (
            <p className="text-sm text-texto-suave">No hay temas publicados.</p>
          ) : (
            <ul className="space-y-4">
              {(c.temas ?? []).map((t) => {
                const pct = t.total ? (t.completadas / t.total) * 100 : 0;
                return (
                  <li key={t.id}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="font-bold">{t.titulo}</span>
                      <span className="shrink-0 text-texto-suave">
                        {t.completadas}/{t.total}
                      </span>
                    </div>
                    <Barra valor={pct} color={pct === 100 ? "bg-verde" : "bg-menta"} alto="h-2.5" />
                  </li>
                );
              })}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="p-6">
          <h2 className="mb-4 text-lg">Calificaciones</h2>
          {(c.intentos ?? []).length === 0 ? (
            <p className="text-sm text-texto-suave">Aún no ha presentado evaluaciones.</p>
          ) : (
            <ul className="divide-y-2 divide-gris">
              {(c.intentos ?? []).map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{i.evaluacion}</p>
                    <p className="text-xs text-texto-suave">{i.fin ? fechaHora(i.fin) : "En curso"}</p>
                  </div>
                  {i.fin && (
                    <>
                      <Insignia color={i.aprobado ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}>
                        {i.aprobado ? "Aprobó" : "No aprobó"}
                      </Insignia>
                      <span className="w-14 text-right font-titulo text-xl font-bold">{i.puntaje} %</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      <Tarjeta className="p-6">
        <h2 className="mb-4 text-lg">Lecciones recientes</h2>
        {(c.practicas ?? []).length === 0 ? (
          <p className="text-sm text-texto-suave">Todavía no ha hecho lecciones.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs tracking-wide text-texto-suave uppercase">
                  <th className="py-2">Lección</th>
                  <th className="py-2">Aciertos al primer intento</th>
                  <th className="py-2">XP</th>
                  <th className="py-2">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-gris">
                {(c.practicas ?? []).map((p, i) => (
                  <tr key={i}>
                    <td className="py-2.5">
                      <span className="flex items-center gap-2">
                        <BookOpen size={16} className="text-verde" />
                        <span>
                          <span className="font-bold">{p.leccion}</span>
                          <span className="block text-xs text-texto-suave">{p.tema}</span>
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5">
                      {p.aciertos}/{p.total}
                    </td>
                    <td className="py-2.5 font-bold">+{p.xp}</td>
                    <td className="py-2.5 text-texto-suave">{fechaHora(p.fecha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-texto-suave">Colaborador desde el {fechaCorta(c.creado)}.</p>
      </Tarjeta>
    </div>
  );
}
