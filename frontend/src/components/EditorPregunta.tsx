"use client";

import { ArrowDown, ArrowUp, CircleCheck, Plus, Trash2, X } from "lucide-react";
import { type Pregunta, type TipoPregunta } from "@/lib/api";

export const nombresTipo: Record<TipoPregunta, string> = {
  opcion: "Elegir",
  vf: "Verdadero o falso",
  completar: "Completar la frase",
  ordenar: "Ordenar pasos",
};

export function preguntaVacia(tipo: TipoPregunta = "opcion"): Pregunta {
  return {
    tipo,
    enunciado: tipo === "completar" ? "" : "",
    opciones: tipo === "vf" ? ["Verdadero", "Falso"] : tipo === "ordenar" ? ["", "", ""] : ["", "", ""],
    correcta: tipo === "ordenar" ? -1 : 0,
    explicacion: "",
    fuente: "",
  };
}

const entrada = "h-11 w-full rounded-xl border-2 border-borde bg-white px-3 text-[15px] outline-none focus:border-verde";

function mover<T>(lista: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const copia = [...lista];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

export function EditorPregunta({
  numero,
  pregunta: p,
  onCambio,
  onBorrar,
  onMover,
}: {
  numero: number;
  pregunta: Pregunta;
  onCambio: (p: Pregunta) => void;
  onBorrar: () => void;
  onMover: (d: number) => void;
}) {
  const cambiarTipo = (tipo: TipoPregunta) => {
    if (tipo === p.tipo) return;
    if (tipo === "vf") return onCambio({ ...p, tipo, opciones: ["Verdadero", "Falso"], correcta: 0 });
    const opciones = p.tipo === "vf" ? ["", "", ""] : p.opciones.length >= (tipo === "ordenar" ? 3 : 2) ? p.opciones : [...p.opciones, ""];
    onCambio({ ...p, tipo, opciones, correcta: tipo === "ordenar" ? -1 : Math.max(0, p.correcta) });
  };
  const setOpcion = (i: number, v: string) => onCambio({ ...p, opciones: p.opciones.map((o, k) => (k === i ? v : o)) });
  const quitarOpcion = (i: number) =>
    onCambio({
      ...p,
      opciones: p.opciones.filter((_, k) => k !== i),
      correcta: p.tipo === "ordenar" ? -1 : p.correcta === i ? 0 : p.correcta > i ? p.correcta - 1 : p.correcta,
    });
  const minimo = p.tipo === "ordenar" ? 3 : 2;

  return (
    <div className="rounded-2xl border-2 border-borde bg-crema/60 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="font-titulo font-bold text-texto-suave">Pregunta {numero}</span>
        <div className="flex flex-1 flex-wrap gap-1">
          {(Object.keys(nombresTipo) as TipoPregunta[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => cambiarTipo(t)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${p.tipo === t ? "bg-navy text-white" : "bg-white text-texto-suave ring-2 ring-borde hover:text-texto"}`}
            >
              {nombresTipo[t]}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => onMover(-1)} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-white" aria-label="Subir pregunta">
          <ArrowUp size={16} />
        </button>
        <button type="button" onClick={() => onMover(1)} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-white" aria-label="Bajar pregunta">
          <ArrowDown size={16} />
        </button>
        <button type="button" onClick={onBorrar} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-white hover:text-naranja-oscuro" aria-label="Eliminar pregunta">
          <Trash2 size={16} />
        </button>
      </div>

      <textarea
        value={p.enunciado}
        onChange={(e) => onCambio({ ...p, enunciado: e.target.value })}
        placeholder={
          p.tipo === "completar"
            ? "El SG-SST se desarrolla con el ciclo ___: planificar, hacer, verificar y actuar."
            : p.tipo === "vf"
              ? "La política de SST debe revisarse como mínimo una vez al año."
              : p.tipo === "ordenar"
                ? "Ordena los pasos para…"
                : "¿Quién es el responsable de implementar el SG-SST?"
        }
        aria-label="Enunciado"
        className="min-h-16 w-full rounded-xl border-2 border-borde bg-white px-3 py-2 text-[15px] outline-none focus:border-verde"
      />
      {p.tipo === "completar" && !p.enunciado.includes("___") && (
        <p className="mt-1 text-xs font-bold text-naranja-oscuro">Escribe ___ (tres guiones bajos) donde va la palabra.</p>
      )}

      <div className="mt-3 space-y-2">
        {p.tipo === "vf" ? (
          <div className="flex gap-2">
            {["Verdadero", "Falso"].map((o, i) => (
              <button
                key={o}
                type="button"
                onClick={() => onCambio({ ...p, correcta: i })}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl border-2 py-2.5 font-bold ${p.correcta === i ? "border-verde bg-verde-suave text-verde-oscuro" : "border-borde bg-white"}`}
              >
                {p.correcta === i && <CircleCheck size={18} />} {o}
              </button>
            ))}
          </div>
        ) : (
          <>
            <p className="text-xs font-bold text-texto-suave">
              {p.tipo === "ordenar" ? "Pasos en el orden correcto (la app los revuelve):" : "Opciones (marca la correcta; la app las revuelve):"}
            </p>
            {p.opciones.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                {p.tipo === "ordenar" ? (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{i + 1}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCambio({ ...p, correcta: i })}
                    aria-label={`Marcar opción ${i + 1} como correcta`}
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${p.correcta === i ? "border-verde bg-verde text-white" : "border-borde bg-white text-transparent hover:text-borde"}`}
                  >
                    <CircleCheck size={18} />
                  </button>
                )}
                <input value={o} onChange={(e) => setOpcion(i, e.target.value)} className={entrada} placeholder={p.tipo === "ordenar" ? `Paso ${i + 1}` : `Opción ${i + 1}`} />
                {p.tipo === "ordenar" && (
                  <>
                    <button type="button" onClick={() => onCambio({ ...p, opciones: mover(p.opciones, i, -1) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-white" aria-label="Subir paso">
                      <ArrowUp size={16} />
                    </button>
                    <button type="button" onClick={() => onCambio({ ...p, opciones: mover(p.opciones, i, 1) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-white" aria-label="Bajar paso">
                      <ArrowDown size={16} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={p.opciones.length <= minimo}
                  onClick={() => quitarOpcion(i)}
                  className="rounded-lg p-1.5 text-gris-oscuro hover:bg-white disabled:opacity-30"
                  aria-label="Quitar"
                >
                  <X size={16} />
                </button>
              </div>
            ))}
            {p.opciones.length < 6 && (
              <button type="button" onClick={() => onCambio({ ...p, opciones: [...p.opciones, ""] })} className="flex items-center gap-1 text-sm font-extrabold text-verde hover:underline">
                <Plus size={16} /> {p.tipo === "ordenar" ? "Agregar paso" : "Agregar opción"}
              </button>
            )}
          </>
        )}
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-[2fr_1fr]">
        <input value={p.explicacion} onChange={(e) => onCambio({ ...p, explicacion: e.target.value })} className={entrada} placeholder="Explicación que se muestra al responder" aria-label="Explicación" />
        <input value={p.fuente} onChange={(e) => onCambio({ ...p, fuente: e.target.value })} className={entrada} placeholder="Norma o documento (art.)" aria-label="Fuente" />
      </div>
    </div>
  );
}

export { mover };
