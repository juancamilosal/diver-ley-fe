"use client";

import { ArrowLeft, CircleCheck, CircleX, ShieldCheck, Star, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Aviso, Barra, BotonLink, Cargando, Tarjeta } from "@/components/ui";
import { type Revision } from "@/lib/api";
import { infoTipo, respuestaCorrecta, respuestaDada } from "@/lib/preguntas";
import { fechaHora, nombresNivel } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";

const niveles = {
  preparado: { color: "bg-verde", sombra: "var(--color-verde-oscuro)", icono: ShieldCheck, texto: "Estás listo para la auditoría en estos temas." },
  por_reforzar: { color: "bg-dorado", sombra: "var(--color-dorado-oscuro)", icono: TriangleAlert, texto: "Vas bien, pero hay temas para repasar." },
  critico: { color: "bg-naranja", sombra: "var(--color-naranja-oscuro)", icono: CircleX, texto: "Repasa los temas antes de intentarlo de nuevo." },
};

export default function RevisionIntento() {
  const { id } = useParams<{ id: string }>();
  const { datos: r, error } = useDatos<Revision>(`/app/intentos/${id}`);
  if (error) return <Aviso>{error.message}</Aviso>;
  if (!r) return <Cargando />;
  const c = r.calificacion;
  const n = niveles[c.nivel];
  const puedeOtra = r.evaluacion && (r.evaluacion.estado === "pendiente" || r.evaluacion.estado === "en_curso");

  return (
    <div className="space-y-6">
      <Link href="/app/evaluaciones" className="inline-flex items-center gap-1 text-sm font-medium text-verde hover:underline">
        <ArrowLeft size={16} /> Evaluaciones
      </Link>

      <div className={`rounded-2xl p-6 text-white ${n.color}`} style={{ boxShadow: `0 5px 0 ${n.sombra}` }}>
        <div className="flex flex-wrap items-center gap-5">
          <div className="flex size-24 shrink-0 flex-col items-center justify-center rounded-full bg-white/20">
            <span className="font-titulo text-3xl font-bold">{c.puntaje}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white/80">{r.titulo}</p>
            <p className="flex items-center gap-2 font-titulo text-3xl font-bold">
              <n.icono size={30} /> {nombresNivel[c.nivel]}
            </p>
            <p className="mt-1 text-white/90">
              {c.aprobado ? "Aprobaste. " : "No alcanzaste el mínimo. "}
              {n.texto}
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-4 text-sm font-bold text-white/90">
          <span>
            {c.aciertos} de {c.total} correctas
          </span>
          <span className="flex items-center gap-1">
            <Star size={16} fill="currentColor" /> +{r.xp} XP
          </span>
          <span>{fechaHora(r.fin)}</span>
        </div>
      </div>

      {puedeOtra && (
        <Aviso tipo="info">
          Te quedan {r.evaluacion!.intentosMax - r.evaluacion!.intentos} intentos.{" "}
          <Link href={`/app/evaluacion/${r.evaluacionId}`} className="font-semibold underline">
            Intentar de nuevo
          </Link>
        </Aviso>
      )}

      <Tarjeta className="p-6">
        <h2 className="mb-4 text-lg">Aciertos por tema</h2>
        <ul className="space-y-4">
          {c.porTema.map((t) => {
            const pct = Math.round((t.aciertos / t.total) * 100);
            return (
              <li key={t.tema}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-bold">{t.tema}</span>
                  <span className="text-texto-suave">
                    {t.aciertos}/{t.total}
                  </span>
                </div>
                <Barra valor={pct} color={pct >= 85 ? "bg-verde" : pct >= 60 ? "bg-dorado" : "bg-naranja"} />
              </li>
            );
          })}
        </ul>
      </Tarjeta>

      <section className="space-y-3">
        <h2 className="text-lg">Revisión de cada pregunta</h2>
        {r.preguntas.map((p, i) => (
          <Tarjeta key={p.id} className="p-5" borde={p.acerto ? "border-verde/40" : "border-naranja/40"}>
            <div className="flex gap-3">
              {p.acerto ? <CircleCheck className="mt-0.5 shrink-0 text-verde" /> : <CircleX className="mt-0.5 shrink-0 text-naranja" />}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-texto-suave">
                  {i + 1}. {p.tema} · {infoTipo(p.tipo).nombre}
                </p>
                <p className="font-bold">{p.enunciado}</p>
                {!p.acerto && (
                  <p className="mt-2 text-sm text-naranja-oscuro">Tu respuesta: {respuestaDada(p, p.respuesta) || "sin responder"}</p>
                )}
                <p className="mt-1 text-sm font-bold text-verde-oscuro">Correcta: {respuestaCorrecta(p)}</p>
                {p.explicacion && <p className="mt-2 text-sm text-texto-suave">{p.explicacion}</p>}
                {p.fuente && <p className="mt-1 text-xs font-bold text-texto-suave">📖 {p.fuente}</p>}
              </div>
            </div>
          </Tarjeta>
        ))}
      </section>

      <BotonLink href="/app" variante="secundario">
        Volver a la ruta
      </BotonLink>
    </div>
  );
}
