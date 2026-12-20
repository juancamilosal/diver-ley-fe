"use client";

import { ArrowDown, ArrowLeft, ArrowUp, ChevronDown, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EditorPregunta, mover, preguntaVacia } from "@/components/EditorPregunta";
import { AreaTexto, Aviso, Boton, Campo, Cargando, Interruptor, Tarjeta } from "@/components/ui";
import { api, type Leccion, type Tema } from "@/lib/api";

type Borrador = Pick<Tema, "titulo" | "norma" | "descripcion" | "tipo" | "publicado" | "orden"> & { lecciones: Leccion[] };

const nuevo: Borrador = {
  titulo: "",
  norma: "",
  descripcion: "",
  tipo: "norma",
  publicado: false,
  orden: 0,
  lecciones: [{ titulo: "Lección 1", preguntas: [preguntaVacia()] }],
};

export default function EditorTema() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const esNuevo = id === "nuevo";
  const [tema, setTema] = useState<Borrador | null>(esNuevo ? nuevo : null);
  const [abierta, setAbierta] = useState(0);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (esNuevo) return;
    api<Tema>(`/admin/temas/${id}`)
      .then((t) => setTema({ ...t, lecciones: t.lecciones ?? [] }))
      .catch((e) => setError(e.message));
  }, [id, esNuevo]);

  if (!tema) return error ? <Aviso>{error}</Aviso> : <Cargando />;

  const setLeccion = (i: number, l: Leccion) => setTema({ ...tema, lecciones: tema.lecciones.map((x, k) => (k === i ? l : x)) });

  const guardar = async () => {
    setError("");
    setExito("");
    setGuardando(true);
    try {
      if (esNuevo) {
        const t = await api<Tema>("/admin/temas", { cuerpo: tema });
        router.replace(`/admin/temas/${t.id}`);
      } else {
        const t = await api<Tema>(`/admin/temas/${id}`, { metodo: "PUT", cuerpo: tema });
        setTema({ ...t, lecciones: t.lecciones ?? [] });
        setExito("Cambios guardados.");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  const totalPreguntas = tema.lecciones.reduce((n, l) => n + l.preguntas.length, 0);

  return (
    <div className="space-y-6 pb-24">
      <Link href="/admin/temas" className="inline-flex items-center gap-1 text-sm font-extrabold text-verde uppercase hover:underline">
        <ArrowLeft size={16} /> Temas
      </Link>
      <h1 className="text-3xl">{esNuevo ? "Nuevo tema" : tema.titulo || "Tema"}</h1>

      <Tarjeta className="grid gap-4 p-6 md:grid-cols-2">
        <Campo className="md:col-span-2" etiqueta="Título" value={tema.titulo} onChange={(e) => setTema({ ...tema, titulo: e.target.value })} placeholder="Trabajo en alturas" />
        <Campo etiqueta="Norma o documento" value={tema.norma} onChange={(e) => setTema({ ...tema, norma: e.target.value })} placeholder="Res. 4272 de 2021 o PR-SST-004" />
        <div>
          <span className="mb-1.5 block text-sm font-bold">Tipo</span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["norma", "Norma"],
                ["procedimiento", "Procedimiento propio"],
              ] as const
            ).map(([v, t]) => (
              <button
                key={v}
                type="button"
                onClick={() => setTema({ ...tema, tipo: v })}
                className={`h-12 rounded-2xl border-2 text-sm font-bold ${tema.tipo === v ? "border-verde bg-verde-suave text-verde-oscuro" : "border-borde bg-white"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <AreaTexto className="md:col-span-2" etiqueta="Descripción" value={tema.descripcion} onChange={(e) => setTema({ ...tema, descripcion: e.target.value })} placeholder="Qué va a aprender el colaborador en este tema." />
        <div className="md:col-span-2">
          <Interruptor
            activo={tema.publicado}
            onCambio={(publicado) => setTema({ ...tema, publicado })}
            etiqueta={tema.publicado ? "Publicado" : "Borrador"}
            ayuda="Solo los temas publicados aparecen en la ruta de tus colaboradores."
          />
        </div>
      </Tarjeta>

      <div className="flex items-baseline justify-between">
        <h2 className="text-xl">Lecciones</h2>
        <p className="text-sm text-texto-suave">
          {tema.lecciones.length} lecciones · {totalPreguntas} preguntas · se recomiendan 5 preguntas por lección
        </p>
      </div>

      <div className="space-y-3">
        {tema.lecciones.map((l, i) => (
          <Tarjeta key={l.id ?? `n${i}`} className="overflow-hidden">
            <div className="flex items-center gap-3 p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-verde font-bold text-white">{i + 1}</span>
              <input
                value={l.titulo}
                onChange={(e) => setLeccion(i, { ...l, titulo: e.target.value })}
                aria-label="Título de la lección"
                className="h-11 min-w-0 flex-1 rounded-xl border-2 border-transparent px-2 font-titulo text-lg font-bold outline-none hover:border-borde focus:border-verde"
              />
              <span className="hidden text-sm text-texto-suave sm:block">{l.preguntas.length} preguntas</span>
              <button type="button" onClick={() => setTema({ ...tema, lecciones: mover(tema.lecciones, i, -1) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris" aria-label="Subir lección">
                <ArrowUp size={18} />
              </button>
              <button type="button" onClick={() => setTema({ ...tema, lecciones: mover(tema.lecciones, i, 1) })} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris" aria-label="Bajar lección">
                <ArrowDown size={18} />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (l.id && !confirm(`¿Quitar la lección "${l.titulo}"? Al guardar se pierde el avance que tengan en ella.`)) return;
                  setTema({ ...tema, lecciones: tema.lecciones.filter((_, k) => k !== i) });
                }}
                className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris hover:text-naranja-oscuro"
                aria-label="Eliminar lección"
              >
                <Trash2 size={18} />
              </button>
              <button type="button" onClick={() => setAbierta(abierta === i ? -1 : i)} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris" aria-label={abierta === i ? "Cerrar" : "Abrir"} aria-expanded={abierta === i}>
                <ChevronDown size={20} className={`transition ${abierta === i ? "rotate-180" : ""}`} />
              </button>
            </div>
            {abierta === i && (
              <div className="space-y-3 border-t-2 border-gris p-4">
                {l.preguntas.map((p, j) => (
                  <EditorPregunta
                    key={j}
                    numero={j + 1}
                    pregunta={p}
                    onCambio={(np) => setLeccion(i, { ...l, preguntas: l.preguntas.map((x, k) => (k === j ? np : x)) })}
                    onBorrar={() => setLeccion(i, { ...l, preguntas: l.preguntas.filter((_, k) => k !== j) })}
                    onMover={(d) => setLeccion(i, { ...l, preguntas: mover(l.preguntas, j, d) })}
                  />
                ))}
                <Boton variante="secundario" tamano="chico" onClick={() => setLeccion(i, { ...l, preguntas: [...l.preguntas, preguntaVacia()] })}>
                  <Plus size={16} /> Agregar pregunta
                </Boton>
              </div>
            )}
          </Tarjeta>
        ))}
        <Boton
          variante="secundario"
          onClick={() => {
            setTema({ ...tema, lecciones: [...tema.lecciones, { titulo: `Lección ${tema.lecciones.length + 1}`, preguntas: [preguntaVacia()] }] });
            setAbierta(tema.lecciones.length);
          }}
        >
          <Plus size={18} /> Agregar lección
        </Boton>
      </div>

      {/* Barra para guardar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-borde bg-white/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-3 px-4 py-3 md:px-8">
          <div className="min-w-0 flex-1">
            {error && <p className="text-sm font-bold text-naranja-oscuro">{error}</p>}
            {exito && <p className="text-sm font-bold text-verde">{exito}</p>}
          </div>
          <Boton onClick={guardar} cargando={guardando}>
            {esNuevo ? "Crear tema" : "Guardar"}
          </Boton>
        </div>
      </div>
    </div>
  );
}
