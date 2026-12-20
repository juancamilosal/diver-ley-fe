"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { type Plan } from "@/lib/api";
import { pesos } from "@/lib/formato";
import { useDatos } from "@/lib/useDatos";
import { BotonLink, Cargando } from "./ui";

/** Planes con selector mensual/anual. En el registro, elegir un plan llama onElegir. */
export function Planes({
  elegido,
  onElegir,
  periodo: periodoFijo,
  onPeriodo,
}: {
  elegido?: string;
  onElegir?: (p: Plan) => void;
  periodo?: "mensual" | "anual";
  onPeriodo?: (p: "mensual" | "anual") => void;
}) {
  const { datos } = useDatos<{ planes: Plan[]; diasPrueba: number }>("/planes");
  const [periodoLocal, setPeriodoLocal] = useState<"mensual" | "anual">("mensual");
  const periodo = periodoFijo ?? periodoLocal;
  const cambiar = onPeriodo ?? setPeriodoLocal;
  if (!datos) return <Cargando texto="Cargando planes…" />;
  return (
    <div>
      <div className="mb-8 flex justify-center">
        <div className="inline-flex rounded-2xl border-2 border-borde bg-white p-1">
          {(["mensual", "anual"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => cambiar(p)}
              className={`rounded-xl px-5 py-2 text-sm font-extrabold transition ${periodo === p ? "bg-navy text-white" : "text-texto-suave hover:text-texto"}`}
            >
              {p === "mensual" ? "Mensual" : "Anual · 2 meses gratis"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {datos.planes.map((plan, i) => {
          const destacado = i === 1;
          const precio = periodo === "anual" ? plan.precioAnual : plan.precioMensual;
          const seleccionado = elegido === plan.id;
          return (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-[24px] border-2 bg-white p-6 transition ${
                seleccionado ? "border-verde ring-4 ring-verde/15" : destacado ? "border-navy" : "border-borde"
              }`}
            >
              {destacado && (
                <span className="absolute -top-3 left-6 rounded-full bg-dorado px-3 py-1 text-xs font-extrabold tracking-wide text-white uppercase">
                  El más elegido
                </span>
              )}
              <h3 className="text-xl">{plan.nombre}</h3>
              <p className="mt-1 min-h-10 text-sm text-texto-suave">{plan.descripcion}</p>
              <p className="mt-4 font-titulo text-3xl font-bold">{pesos(precio)}</p>
              <p className="text-sm text-texto-suave">{periodo === "anual" ? "al año, + IVA" : "al mes, + IVA"}</p>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {[
                  `Hasta ${plan.maxColaboradores} colaboradores`,
                  "App móvil y web para estudiar",
                  "Temas y evaluaciones propias",
                  "Panel con el avance de cada persona",
                  ...(i > 0 ? ["Métricas por área"] : []),
                  ...(i > 1 ? ["Acompañamiento en la puesta en marcha"] : []),
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2">
                    <Check size={18} className="mt-0.5 shrink-0 text-verde" strokeWidth={3} />
                    {t}
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                {onElegir ? (
                  <button
                    type="button"
                    onClick={() => onElegir(plan)}
                    style={{ ["--sombra" as string]: seleccionado ? "var(--color-verde-oscuro)" : "var(--color-borde)" }}
                    className={`boton-relieve h-11 w-full rounded-2xl text-[15px] font-extrabold uppercase ${seleccionado ? "bg-verde text-white" : "border-2 border-borde bg-white"}`}
                  >
                    {seleccionado ? "Elegido" : "Elegir"}
                  </button>
                ) : (
                  <BotonLink href={`/registro?plan=${plan.id}`} variante={destacado ? "primario" : "secundario"} className="w-full">
                    Probar {datos.diasPrueba} días gratis
                  </BotonLink>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
