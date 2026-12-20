"use client";

import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Respondedor } from "@/components/Respondedor";
import { Boton } from "@/components/ui";
import { acierta, completa, respuestaCorrecta, respuestaVacia, tipos, type PreguntaConClave, type Respuesta, type TipoPregunta } from "@/lib/preguntas";

// Una pregunta de ejemplo por tipo, ya en el orden en que se muestra (así el servidor y el
// navegador pintan lo mismo).
const ejemplos: Record<TipoPregunta, PreguntaConClave> = {
  opcion: {
    tipo: "opcion",
    enunciado: "¿Quién reporta un accidente de trabajo a la ARL?",
    opciones: ["El trabajador accidentado", "El empleador", "El COPASST"],
    grupos: [],
    correcta: 1,
    correctas: [],
  },
  multiple: {
    tipo: "multiple",
    enunciado: "¿Cuáles son elementos de protección contra caídas?",
    opciones: ["Arnés de cuerpo completo", "Tapabocas", "Eslinga con absorbedor", "Línea de vida", "Guantes de nitrilo"],
    grupos: [],
    correcta: -1,
    correctas: [0, 2, 3],
  },
  vf: {
    tipo: "vf",
    enunciado: "Un incidente sin lesionados también se debe reportar.",
    opciones: ["Verdadero", "Falso"],
    grupos: [],
    correcta: 0,
    correctas: [],
  },
  completar: {
    tipo: "completar",
    enunciado: "El empleador reporta el accidente a la ARL dentro de los ___ días hábiles siguientes.",
    opciones: ["5", "2", "10"],
    grupos: [],
    correcta: 1,
    correctas: [],
  },
  arrastrar: {
    tipo: "arrastrar",
    enunciado: "El accidente se reporta en ___ días hábiles y se investiga en máximo ___ días.",
    opciones: ["15", "2", "30", "5"],
    grupos: [],
    correcta: -1,
    correctas: [1, 0],
  },
  ordenar: {
    tipo: "ordenar",
    enunciado: "¿Qué haces cuando ocurre un accidente?",
    opciones: ["Reportar a la ARL", "Atender al lesionado", "Investigar las causas", "Avisar al jefe inmediato"],
    grupos: [],
    correcta: -1,
    correctas: [1, 3, 0, 2],
  },
  emparejar: {
    tipo: "emparejar",
    enunciado: "Relaciona cada norma con su tema",
    opciones: ["Decreto 1072 de 2015", "Resolución 0312 de 2019", "Resolución 4272 de 2021"],
    grupos: ["Trabajo en alturas", "Decreto único del sector trabajo", "Estándares mínimos del SG-SST"],
    correcta: -1,
    correctas: [1, 2, 0],
  },
  clasificar: {
    tipo: "clasificar",
    enunciado: "¿En qué bolsa va cada residuo?",
    opciones: ["Botella plástica", "Cáscaras de fruta", "Servilleta usada", "Cartón limpio", "Restos de comida", "Papel sucio"],
    grupos: ["Blanca", "Negra", "Verde"],
    correcta: -1,
    correctas: [0, 2, 1, 0, 2, 1],
  },
};

/** Demostración de la portada: los ocho tipos de pregunta, para responderlos ahí mismo. */
export function DemoPreguntas() {
  const [tipo, setTipo] = useState<TipoPregunta>("arrastrar");
  const [respuesta, setRespuesta] = useState<Respuesta>(() => respuestaVacia(ejemplos.arrastrar));
  const [revisada, setRevisada] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const p = ejemplos[tipo];
  const info = tipos.find((t) => t.tipo === tipo)!;
  const bien = revisada && acierta(p, respuesta);

  const abrir = (t: TipoPregunta) => {
    setTipo(t);
    setRespuesta(respuestaVacia(ejemplos[t]));
    setRevisada(false);
    setVuelta(vuelta + 1);
  };
  const siguiente = () => abrir(tipos[(tipos.findIndex((t) => t.tipo === tipo) + 1) % tipos.length].tipo);

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:gap-8">
      <div role="tablist" aria-label="Tipos de pregunta" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {tipos.map((t, i) => {
          const activo = t.tipo === tipo;
          return (
            <button
              key={t.tipo}
              role="tab"
              aria-selected={activo}
              onClick={() => abrir(t.tipo)}
              className={`flex shrink-0 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                activo ? "border-verde bg-white shadow-tarjeta" : "border-transparent hover:bg-white/70"
              }`}
            >
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${activo ? "bg-verde text-white" : "bg-gris text-texto-suave"}`}>{i + 1}</span>
              <span className="min-w-0">
                <span className={`block text-sm font-semibold whitespace-nowrap ${activo ? "text-texto" : "text-texto-suave"}`}>{t.nombre}</span>
                <span className={`hidden text-[13px] leading-snug text-texto-suave ${activo ? "lg:block" : ""}`}>{t.descripcion}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="flex min-h-[520px] flex-col overflow-hidden rounded-3xl border border-borde bg-white shadow-elevada">
        <div className="flex items-center justify-between gap-3 border-b border-borde px-6 py-3.5">
          <p className="text-xs font-semibold tracking-[0.12em] text-verde uppercase">{info.instruccion}</p>
          <span className="rounded-full bg-gris px-2.5 py-1 text-xs font-medium text-texto-suave">Pruébala</span>
        </div>
        <div key={vuelta} className="aparecer flex-1 px-6 py-7 md:px-9">
          <Respondedor pregunta={p} valor={respuesta} onCambio={setRespuesta} clave={p} revisada={revisada} />
        </div>
        <div className={`border-t px-6 py-4 md:px-9 ${revisada ? (bien ? "border-verde/30 bg-verde-suave" : "border-naranja/30 bg-naranja-suave") : "border-borde"}`} aria-live="polite">
          {revisada ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={`flex min-w-0 items-start gap-2.5 ${bien ? "text-verde-oscuro" : "text-naranja-oscuro"}`}>
                {bien ? <CircleCheck className="mt-0.5 shrink-0" /> : <CircleX className="mt-0.5 shrink-0" />}
                <div className="min-w-0">
                  <p className="font-titulo font-bold">{bien ? "¡Correcto!" : "Casi. La respuesta es:"}</p>
                  {!bien && <p className="text-sm">{respuestaCorrecta(p)}</p>}
                </div>
              </div>
              <div className="flex gap-2">
                <Boton variante="secundario" tamano="chico" onClick={() => abrir(tipo)}>
                  <RotateCcw size={15} /> Repetir
                </Boton>
                <Boton tamano="chico" onClick={siguiente}>
                  Otro tipo
                </Boton>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="hidden text-sm text-texto-suave sm:block">Responde y comprueba, como en una lección.</p>
              <Boton relieve onClick={() => setRevisada(true)} disabled={!completa(p, respuesta)} className="ml-auto">
                Comprobar
              </Boton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
