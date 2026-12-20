"use client";

import { ArrowDown, ArrowLeft, ArrowUp, CircleCheck, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mover } from "@/components/EditorPregunta";
import { AreaTexto, Aviso, Boton, Campo, Cargando, Interruptor, Selector, Tarjeta } from "@/components/ui";
import { api, type Evaluacion, type PreguntaEvaluacion, type Tema } from "@/lib/api";

type Borrador = Pick<Evaluacion, "titulo" | "descripcion" | "temaId" | "duracionMin" | "puntajeMinimo" | "intentosMax" | "fechaLimite" | "publicada"> & {
  preguntas: PreguntaEvaluacion[];
};

const preguntaVacia = (tema = ""): PreguntaEvaluacion => ({ tema, enunciado: "", opciones: ["", "", ""], correcta: 0, explicacion: "", fuente: "" });

const nueva: Borrador = {
  titulo: "",
  descripcion: "",
  temaId: null,
  duracionMin: 10,
  puntajeMinimo: 70,
  intentosMax: 2,
  fechaLimite: null,
  publicada: false,
  preguntas: [preguntaVacia()],
};

const entrada = "h-11 w-full rounded-xl border-2 border-borde bg-white px-3 text-[15px] outline-none focus:border-verde";

export default function EditorEvaluacion() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const esNueva = id === "nueva";
  const [ev, setEv] = useState<Borrador | null>(esNueva ? nueva : null);
  const [temas, setTemas] = useState<Tema[]>([]);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api<{ temas: Tema[] }>("/admin/temas").then((d) => setTemas(d.temas)).catch(() => {});
    if (esNueva) return;
    api<Evaluacion>(`/admin/evaluaciones/${id}`)
      .then((e) => setEv({ ...e, preguntas: e.preguntas ?? [] }))
      .catch((e) => setError(e.message));
  }, [id, esNueva]);

  if (!ev) return error ? <Aviso>{error}</Aviso> : <Cargando />;

  const setPregunta = (i: number, p: PreguntaEvaluacion) => setEv({ ...ev, preguntas: ev.preguntas.map((x, k) => (k === i ? p : x)) });

  const guardar = async () => {
    setError("");
    setExito("");
    setGuardando(true);
    try {
      if (esNueva) {
        const e = await api<Evaluacion>("/admin/evaluaciones", { cuerpo: ev });
        router.replace(`/admin/evaluaciones/${e.id}`);
      } else {
        const e = await api<Evaluacion>(`/admin/evaluaciones/${id}`, { metodo: "PUT", cuerpo: ev });
        setEv({ ...e, preguntas: e.preguntas ?? [] });
        setExito("Cambios guardados.");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  const temasUsados = [...new Set(ev.preguntas.map((p) => p.tema).filter(Boolean))];

  return (
    <div className="space-y-6 pb-24">
      <Link href="/admin/evaluaciones" className="inline-flex items-center gap-1 text-sm font-extrabold text-verde uppercase hover:underline">
        <ArrowLeft size={16} /> Evaluaciones
      </Link>
      <h1 className="text-3xl">{esNueva ? "Nueva evaluación" : ev.titulo || "Evaluación"}</h1>

      <Tarjeta className="grid gap-4 p-6 md:grid-cols-2">
        <Campo className="md:col-span-2" etiqueta="Título" value={ev.titulo} onChange={(e) => setEv({ ...ev, titulo: e.target.value })} placeholder="Evaluación de trabajo en alturas" />
        <AreaTexto className="md:col-span-2" etiqueta="Instrucciones" value={ev.descripcion} onChange={(e) => setEv({ ...ev, descripcion: e.target.value })} placeholder="Qué se evalúa y qué se espera." />
        <Selector
          etiqueta="Tema relacionado (opcional)"
          value={ev.temaId ?? ""}
          onChange={(e) => setEv({ ...ev, temaId: e.target.value || null })}
          opciones={[{ valor: "", texto: "Ninguno" }, ...temas.map((t) => ({ valor: t.id, texto: t.titulo }))]}
        />
        <Campo etiqueta="Fecha límite (opcional)" type="date" value={ev.fechaLimite ?? ""} onChange={(e) => setEv({ ...ev, fechaLimite: e.target.value || null })} />
        <div className="grid grid-cols-3 gap-3 md:col-span-2">
          <Campo etiqueta="Duración (min)" type="number" min={1} max={180} value={ev.duracionMin} onChange={(e) => setEv({ ...ev, duracionMin: Number(e.target.value) })} />
          <Campo etiqueta="Puntaje mínimo (%)" type="number" min={0} max={100} value={ev.puntajeMinimo} onChange={(e) => setEv({ ...ev, puntajeMinimo: Number(e.target.value) })} />
          <Campo etiqueta="Intentos" type="number" min={1} max={10} value={ev.intentosMax} onChange={(e) => setEv({ ...ev, intentosMax: Number(e.target.value) })} />
        </div>
        <div className="md:col-span-2">
          <Interruptor
            activo={ev.publicada}
            onCambio={(publicada) => setEv({ ...ev, publicada })}
            etiqueta={ev.publicada ? "Publicada" : "Borrador"}
            ayuda="Tus colaboradores solo ven las evaluaciones publicadas."
          />
        </div>
      </Tarjeta>

      <div className="flex items-baseline justify-between">
        <h2 className="text-xl">Preguntas ({ev.preguntas.length})</h2>
        <p className="text-sm text-texto-suave">El tema de cada pregunta sirve para ver los aciertos por tema.</p>
      </div>

      <datalist id="temas-preguntas">
        {temasUsados.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <div className="space-y-3">
        {ev.preguntas.map((p, i) => (
          <Tarjeta key={i} className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className="font-titulo font-bold text-texto-suave">Pregunta {i + 1}</span>
              <input value={p.tema} onChange={(e) => setPregunta(i, { ...p, tema: e.target.value })} list="temas-preguntas" placeholder="Tema (p. ej. Emergencias)" aria-label="Tema de la pregunta" className="h-9 flex-1 rounded-xl border-2 border-borde px-3 text-sm outline-none focus:border-verde" />
              <button type="button" onClick={() => setEv({ ...ev, preguntas: mover(ev.preguntas, i, -1) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris" aria-label="Subir">
                <ArrowUp size={16} />
              </button>
              <button type="button" onClick={() => setEv({ ...ev, preguntas: mover(ev.preguntas, i, 1) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris" aria-label="Bajar">
                <ArrowDown size={16} />
              </button>
              <button type="button" onClick={() => setEv({ ...ev, preguntas: ev.preguntas.filter((_, k) => k !== i) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris hover:text-naranja-oscuro" aria-label="Eliminar pregunta">
                <Trash2 size={16} />
              </button>
            </div>
            <textarea
              value={p.enunciado}
              onChange={(e) => setPregunta(i, { ...p, enunciado: e.target.value })}
              placeholder="Pregunta como la haría un auditor"
              aria-label="Enunciado"
              className="min-h-16 w-full rounded-xl border-2 border-borde px-3 py-2 text-[15px] outline-none focus:border-verde"
            />
            <div className="mt-3 space-y-2">
              {p.opciones.map((o, j) => (
                <div key={j} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPregunta(i, { ...p, correcta: j })}
                    aria-label={`Marcar opción ${j + 1} como correcta`}
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${p.correcta === j ? "border-verde bg-verde text-white" : "border-borde text-transparent hover:text-borde"}`}
                  >
                    <CircleCheck size={18} />
                  </button>
                  <input value={o} onChange={(e) => setPregunta(i, { ...p, opciones: p.opciones.map((x, k) => (k === j ? e.target.value : x)) })} className={entrada} placeholder={`Opción ${j + 1}`} />
                  <button
                    type="button"
                    disabled={p.opciones.length <= 2}
                    onClick={() =>
                      setPregunta(i, { ...p, opciones: p.opciones.filter((_, k) => k !== j), correcta: p.correcta === j ? 0 : p.correcta > j ? p.correcta - 1 : p.correcta })
                    }
                    className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris disabled:opacity-30"
                    aria-label="Quitar opción"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              {p.opciones.length < 6 && (
                <button type="button" onClick={() => setPregunta(i, { ...p, opciones: [...p.opciones, ""] })} className="flex items-center gap-1 text-sm font-extrabold text-verde hover:underline">
                  <Plus size={16} /> Agregar opción
                </button>
              )}
            </div>
            <div className="mt-3 grid gap-2 md:grid-cols-[2fr_1fr]">
              <input value={p.explicacion} onChange={(e) => setPregunta(i, { ...p, explicacion: e.target.value })} className={entrada} placeholder="Explicación (se muestra al revisar el resultado)" aria-label="Explicación" />
              <input value={p.fuente} onChange={(e) => setPregunta(i, { ...p, fuente: e.target.value })} className={entrada} placeholder="Norma o documento" aria-label="Fuente" />
            </div>
          </Tarjeta>
        ))}
        <Boton variante="secundario" onClick={() => setEv({ ...ev, preguntas: [...ev.preguntas, preguntaVacia(ev.preguntas.at(-1)?.tema)] })}>
          <Plus size={18} /> Agregar pregunta
        </Boton>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-borde bg-white/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3 px-4 py-3 md:px-8">
          <div className="min-w-0 flex-1">
            {error && <p className="text-sm font-bold text-naranja-oscuro">{error}</p>}
            {exito && <p className="text-sm font-bold text-verde">{exito}</p>}
          </div>
          <Boton onClick={guardar} cargando={guardando}>
            {esNueva ? "Crear evaluación" : "Guardar"}
          </Boton>
        </div>
      </div>
    </div>
  );
}
