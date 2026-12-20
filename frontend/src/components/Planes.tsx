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
        <div className="inline-flex rounded-xl border border-borde bg-white p-1 shadow-sm">
          {(["mensual", "anual"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => cambiar(p)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${periodo === p ? "bg-navy text-white shadow-sm" : "text-texto-suave hover:text-texto"}`}
            >
              {p === "mensual" ? (
                "Mensual"
              ) : (
                <>
                  Anual <span className={periodo === p ? "text-menta" : "text-verde"}>· 2 meses gratis</span>
                </>
              )}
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
              className={`relative flex flex-col rounded-2xl border bg-white p-7 transition ${
                seleccionado ? "border-verde shadow-elevada ring-4 ring-verde/10" : destacado ? "border-verde/50 shadow-elevada md:-my-3 md:py-10" : "border-borde shadow-tarjeta"
              }`}
            >
              {destacado && (
                <span className="absolute -top-3 left-7 rounded-full bg-verde px-3 py-1 text-xs font-semibold text-white shadow-sm">
                  El más elegido
                </span>
              )}
              <h3 className="text-lg">{plan.nombre}</h3>
              <p className="mt-1 min-h-10 text-sm text-texto-suave">{plan.descripcion}</p>
              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="font-titulo text-[34px] leading-none font-extrabold tracking-tight">{pesos(precio)}</span>
                <span className="text-sm text-texto-suave">{periodo === "anual" ? "/ año" : "/ mes"}</span>
              </p>
              <p className="mt-1 text-xs text-texto-suave">Más IVA · hasta {plan.maxColaboradores} colaboradores</p>
              <ul className="mt-6 flex-1 space-y-2.5 border-t border-borde pt-6 text-sm">
                {[
                  `Hasta ${plan.maxColaboradores} colaboradores`,
                  "App móvil y web para estudiar",
                  "Temas y evaluaciones propias",
                  "Panel con el avance de cada persona",
                  ...(i > 0 ? ["Métricas por área"] : []),
                  ...(i > 1 ? ["Acompañamiento en la puesta en marcha"] : []),
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-texto-suave">
                    <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-verde-suave text-verde">
                      <Check size={12} strokeWidth={3.5} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                {onElegir ? (
                  <button
                    type="button"
                    onClick={() => onElegir(plan)}
                    aria-pressed={seleccionado}
                    className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${
                      seleccionado ? "bg-verde text-white shadow-sm" : "border border-borde bg-white shadow-sm hover:bg-fondo"
                    }`}
                  >
                    {seleccionado && <Check size={16} strokeWidth={3} />}
                    {seleccionado ? "Plan elegido" : "Elegir este plan"}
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
