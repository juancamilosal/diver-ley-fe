"use client";

import { ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EditorPregunta, mover, preguntaVacia as nuevaPregunta } from "@/components/EditorPregunta";
import { AreaTexto, Aviso, Boton, Campo, Cargando, Interruptor, Selector, Tarjeta } from "@/components/ui";
import { api, type Evaluacion, type PreguntaEvaluacion, type Tema } from "@/lib/api";

type Borrador = Pick<Evaluacion, "titulo" | "descripcion" | "temaId" | "duracionMin" | "puntajeMinimo" | "intentosMax" | "fechaLimite" | "publicada"> & {
  preguntas: PreguntaEvaluacion[];
};

const preguntaVacia = (tema = ""): PreguntaEvaluacion => ({ ...nuevaPregunta("opcion"), tema });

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
      <Link href="/admin/evaluaciones" className="inline-flex items-center gap-1 text-sm font-medium text-verde hover:underline">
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
        <p className="text-sm text-texto-suave">Elige el tipo de cada pregunta. El tema sirve para ver los aciertos por tema.</p>
      </div>

      <datalist id="temas-preguntas">
        {temasUsados.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>

      <div className="space-y-3">
        {ev.preguntas.map((p, i) => (
          <EditorPregunta
            key={i}
            numero={i + 1}
            pregunta={p}
            conTema
            listaTemas="temas-preguntas"
            onCambio={(q) => setPregunta(i, { ...q, tema: q.tema ?? "" })}
            onBorrar={() => setEv({ ...ev, preguntas: ev.preguntas.filter((_, k) => k !== i) })}
            onMover={(d) => setEv({ ...ev, preguntas: mover(ev.preguntas, i, d) })}
          />
        ))}
        <Boton variante="secundario" onClick={() => setEv({ ...ev, preguntas: [...ev.preguntas, preguntaVacia(ev.preguntas.at(-1)?.tema)] })}>
          <Plus size={18} /> Agregar pregunta
        </Boton>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-white/95 backdrop-blur lg:left-64">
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
