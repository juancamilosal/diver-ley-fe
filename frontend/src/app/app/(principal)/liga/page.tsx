"use client";

import { ArrowUp, Crown, Flame, Shield } from "lucide-react";
import { useState } from "react";
import { useUsuario } from "@/components/Sesion";
import { Aviso, Avatar, Barra, Cargando, Tarjeta } from "@/components/ui";
import { type AvanceArea, type PuestoRanking } from "@/lib/api";
import { useDatos } from "@/lib/useDatos";

interface Ranking {
  periodo: "semana" | "total";
  puestos: PuestoRanking[];
  porArea: AvanceArea[];
  diasCierre: number;
}

const medallas = ["bg-dorado", "bg-[#a3acb9]", "bg-[#c0793e]"];

export default function Liga() {
  const { usuario } = useUsuario();
  const [vista, setVista] = useState<"semana" | "total" | "areas">("semana");
  const { datos, error } = useDatos<Ranking>(`/app/ranking?periodo=${vista === "total" ? "total" : "semana"}`);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 rounded-[20px] bg-navy p-5 text-white">
        <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-dorado">
          <Shield size={36} fill="currentColor" />
        </div>
        <div>
          <h1 className="text-2xl text-white">Liga {usuario.empresa.razonSocial}</h1>
          <p className="text-sm text-white/80">
            {datos && vista === "semana"
              ? `Cierra en ${datos.diasCierre} ${datos.diasCierre === 1 ? "día" : "días"}. Los 3 primeros de la semana se llevan el podio.`
              : "Compárate con tus compañeros de la empresa."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-2xl border-2 border-borde bg-white p-1">
        {(
          [
            ["semana", "Esta semana"],
            ["total", "Histórico"],
            ["areas", "Por áreas"],
          ] as const
        ).map(([v, t]) => (
          <button key={v} onClick={() => setVista(v)} className={`rounded-xl py-2 text-sm font-extrabold transition ${vista === v ? "bg-verde-suave text-verde-oscuro" : "text-texto-suave"}`}>
            {t}
          </button>
        ))}
      </div>

      {error && <Aviso>{error.message}</Aviso>}
      {!datos ? (
        <Cargando />
      ) : vista === "areas" ? (
        <Tarjeta className="p-5">
          <p className="mb-4 text-sm text-texto-suave">Avance promedio de la ruta en cada área y cuántos practicaron en los últimos 7 días.</p>
          <ul className="space-y-5">
            {datos.porArea.map((a, i) => (
              <li key={a.area}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-bold">
                    <span className="text-texto-suave">{i + 1}.</span> {a.area}
                    {a.area === usuario.area && <span className="rounded-full bg-verde-suave px-2 text-xs text-verde-oscuro">Tu área</span>}
                  </span>
                  <span className="font-titulo font-bold">{a.avance} %</span>
                </div>
                <Barra valor={a.avance} />
                <p className="mt-1 text-xs text-texto-suave">
                  {a.colaboradores} {a.colaboradores === 1 ? "persona" : "personas"} · {a.alDia} % al día · {a.xpSemana} XP esta semana
                </p>
              </li>
            ))}
          </ul>
        </Tarjeta>
      ) : (
        <Tarjeta className="overflow-hidden">
          <ol>
            {datos.puestos.map((p, i) => (
              <li key={p.id} className={`flex items-center gap-3 border-b-2 border-gris px-4 py-3 last:border-0 ${p.esYo ? "bg-verde-suave" : ""}`}>
                <span className="w-8 shrink-0 text-center">
                  {i < 3 && p.xp > 0 ? (
                    <span className={`mx-auto flex size-8 items-center justify-center rounded-full font-titulo font-bold text-white ${medallas[i]}`}>{i === 0 ? <Crown size={16} /> : i + 1}</span>
                  ) : (
                    <span className="font-titulo font-bold text-texto-suave">{p.posicion}</span>
                  )}
                </span>
                <Avatar nombre={p.nombre} tamano={40} color={p.esYo ? "bg-verde" : "bg-navy"} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">
                    {p.nombre} {p.esYo && <span className="text-sm font-extrabold text-verde">(tú)</span>}
                  </p>
                  <p className="truncate text-xs text-texto-suave">{[p.cargo, p.area].filter(Boolean).join(" · ")}</p>
                </div>
                {p.racha > 0 && (
                  <span className="hidden items-center gap-1 text-sm font-bold text-naranja sm:flex">
                    <Flame size={16} fill="currentColor" /> {p.racha}
                  </span>
                )}
                <span className="w-20 text-right font-titulo font-bold">{p.xp} XP</span>
              </li>
            ))}
          </ol>
          {vista === "semana" && (
            <p className="flex items-center justify-center gap-1 border-t-2 border-gris bg-crema px-4 py-3 text-center text-xs text-texto-suave">
              <ArrowUp size={14} /> Cada lección y cada evaluación suman XP para la liga de la semana.
            </p>
          )}
        </Tarjeta>
      )}
    </div>
  );
}
