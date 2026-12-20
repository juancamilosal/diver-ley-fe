"use client";

import { ArrowLeft, CircleCheck, CircleX, Clock, Pencil } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Aviso, Avatar, Barra, BotonLink, Cargando, Estadistica, Insignia, Tarjeta } from "@/components/ui";
import { type Evaluacion } from "@/lib/api";
import { fechaCorta, fechaHora } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

interface Resultados {
  evaluacion: Evaluacion;
  colaboradores: {
    usuarioId: string;
    nombre: string;
    cargo: string;
    area: string;
    intentos: number;
    mejorPuntaje: number | null;
    aprobado: boolean;
    ultimoFin: string | null;
  }[];
  preguntas: { enunciado: string; tema: string; aciertos: number; respuestas: number }[];
}

export default function ResultadosEvaluacion() {
  const { id } = useParams<{ id: string }>();
  const { datos, error } = useDatos<Resultados>(`/admin/evaluaciones/${id}/resultados`);
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!datos) return <Cargando />;
  const { evaluacion: e, colaboradores, preguntas } = datos;
  const pendientes = colaboradores.filter((c) => c.intentos === 0).length;
  // Las preguntas más falladas primero: ahí hay que reforzar.
  const ordenadas = [...preguntas].sort((a, b) => a.aciertos / a.respuestas - b.aciertos / b.respuestas);

  return (
    <div className="space-y-6">
      <Link href="/admin/evaluaciones" className="inline-flex items-center gap-1 text-sm font-extrabold text-verde uppercase hover:underline">
        <ArrowLeft size={16} /> Evaluaciones
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl">{e.titulo}</h1>
          <p className="mt-1 text-texto-suave">
            Mínimo para aprobar: {e.puntajeMinimo} %{e.fechaLimite && ` · hasta el ${fechaCorta(e.fechaLimite)}`}
            {!e.publicada && " · borrador (los colaboradores no la ven)"}
          </p>
        </div>
        <BotonLink href={`/admin/evaluaciones/${e.id}`} variante="secundario">
          <Pencil size={16} /> Editar
        </BotonLink>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Estadistica icono={<CircleCheck />} valor={e.aprobaron} etiqueta="Aprobaron" />
        <Estadistica icono={<CircleX />} valor={e.presentaron - e.aprobaron} etiqueta="No han aprobado" fondo="bg-naranja-suave" color="text-naranja-oscuro" />
        <Estadistica icono={<Clock />} valor={pendientes} etiqueta="Sin presentar" fondo="bg-gris" color="text-navy" />
        <Estadistica icono={<CircleCheck />} valor={e.promedio === null ? "—" : `${e.promedio} %`} etiqueta="Promedio (mejor intento)" fondo="bg-dorado-suave" color="text-dorado-oscuro" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Tarjeta className="overflow-hidden">
          <h2 className="p-5 pb-3 text-lg">Por colaborador</h2>
          {colaboradores.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-texto-suave">No hay colaboradores activos.</p>
          ) : (
            <ul className="divide-y-2 divide-gris">
              {colaboradores.map((c) => (
                <li key={c.usuarioId}>
                  <Link href={`/admin/colaboradores/${c.usuarioId}`} className="flex items-center gap-3 px-5 py-3 hover:bg-crema">
                    <Avatar nombre={c.nombre} tamano={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{c.nombre}</p>
                      <p className="truncate text-xs text-texto-suave">
                        {[c.cargo, c.area].filter(Boolean).join(" · ") || "—"}
                        {c.ultimoFin && ` · ${fechaHora(c.ultimoFin)}`}
                      </p>
                    </div>
                    {c.intentos === 0 ? (
                      <Insignia>Pendiente</Insignia>
                    ) : (
                      <>
                        <span className="text-xs text-texto-suave">
                          {c.intentos} {c.intentos === 1 ? "intento" : "intentos"}
                        </span>
                        <Insignia color={c.aprobado ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}>{c.aprobado ? "Aprobó" : "No aprobó"}</Insignia>
                        <span className="w-14 text-right font-titulo text-lg font-bold">{c.mejorPuntaje} %</span>
                      </>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta className="p-5">
          <h2 className="text-lg">Por pregunta</h2>
          <p className="mb-4 text-sm text-texto-suave">Las más falladas primero: son los temas para reforzar.</p>
          {ordenadas.length === 0 ? (
            <p className="text-sm text-texto-suave">Aún nadie la ha presentado.</p>
          ) : (
            <ul className="space-y-4">
              {ordenadas.map((p) => {
                const pct = Math.round((p.aciertos / p.respuestas) * 100);
                return (
                  <li key={p.enunciado}>
                    <p className="text-sm font-bold">{p.enunciado}</p>
                    <div className="mt-1 flex items-center gap-3">
                      <Barra valor={pct} color={pct >= 80 ? "bg-verde" : pct >= 50 ? "bg-dorado" : "bg-naranja"} alto="h-2" />
                      <span className="w-24 shrink-0 text-right text-xs text-texto-suave">
                        {pct} % · {p.aciertos}/{p.respuestas}
                      </span>
                    </div>
                    {p.tema && <p className="mt-0.5 text-xs text-texto-suave">{p.tema}</p>}
                  </li>
                );
              })}
            </ul>
          )}
        </Tarjeta>
      </div>
    </div>
  );
}
