"use client";

import { ArrowDown, ArrowUp, Check, CircleCheck, Eye, EyeOff, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { type Pregunta, type TipoPregunta } from "@/lib/api";
import { acierta, ajustarClave, completa, espacios, infoTipo, plantillaDe, respuestaVacia, tipos, type Respuesta } from "@/lib/preguntas";
import { Respondedor } from "./Respondedor";

export function preguntaVacia(tipo: TipoPregunta = "opcion", tema?: string): Pregunta {
  return { ...plantillaDe(tipo), explicacion: "", fuente: "", ...(tema === undefined ? {} : { tema }) };
}

const entrada = "h-10 w-full rounded-xl border border-borde bg-white px-3 text-[15px] outline-none transition focus:border-verde focus:ring-4 focus:ring-verde/10";
const icono = "rounded-lg p-1.5 text-gris-oscuro hover:bg-gris hover:text-texto disabled:opacity-30";
const MAX_OPCIONES = 8;

export function mover<T>(lista: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const copia = [...lista];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

const ejemplos: Record<TipoPregunta, string> = {
  opcion: "¿Quién es el responsable de implementar el SG-SST?",
  multiple: "¿Cuáles de estos son equipos de protección contra caídas?",
  vf: "La política de SST debe revisarse como mínimo una vez al año.",
  completar: "El SG-SST se desarrolla con el ciclo ___: planificar, hacer, verificar y actuar.",
  arrastrar: "El accidente se reporta en máximo ___ días hábiles y se investiga en máximo ___ días.",
  ordenar: "Ordena los pasos para usar el extintor.",
  emparejar: "Relaciona cada norma con lo que regula.",
  clasificar: "Lleva cada residuo a su caneca.",
};

/** Quita una opción y deja la clave señalando las mismas respuestas. */
function sinOpcion(p: Pregunta, i: number): Pregunta {
  const opciones = p.opciones.filter((_, k) => k !== i);
  const correr = (c: number) => (c === i ? -1 : c > i ? c - 1 : c);
  switch (p.tipo) {
    case "multiple":
      return { ...p, opciones, correctas: p.correctas.map(correr).filter((c) => c >= 0) };
    case "arrastrar":
      return { ...p, opciones, correctas: p.correctas.map(correr) };
    case "emparejar":
      return { ...p, opciones, grupos: p.grupos.filter((_, k) => k !== i) };
    case "clasificar":
      return { ...p, opciones, correctas: p.correctas.filter((_, k) => k !== i) };
    case "ordenar":
      return { ...p, opciones };
    default:
      return { ...p, opciones, correcta: p.correcta === i ? 0 : p.correcta > i ? p.correcta - 1 : p.correcta };
  }
}

/**
 * Editor de una pregunta de cualquier tipo. Con `conTema` pide además el tema de la pregunta
 * (lo usan las evaluaciones para mostrar los aciertos por tema).
 */
export function EditorPregunta({
  numero,
  pregunta: p,
  onCambio,
  onBorrar,
  onMover,
  conTema = false,
  listaTemas,
}: {
  numero: number;
  pregunta: Pregunta;
  onCambio: (p: Pregunta) => void;
  onBorrar: () => void;
  onMover: (d: number) => void;
  conTema?: boolean;
  listaTemas?: string;
}) {
  const [vista, setVista] = useState(false);
  const cambiar = (q: Pregunta) => onCambio(ajustarClave(q));

  const cambiarTipo = (tipo: TipoPregunta) => {
    if (tipo === p.tipo) return;
    const base = plantillaDe(tipo);
    // Se conservan los textos ya escritos cuando el tipo nuevo también usa opciones libres.
    const textos = p.tipo === "vf" || tipo === "vf" ? base.opciones : [...p.opciones, ...base.opciones].slice(0, Math.max(p.opciones.length, base.opciones.length));
    cambiar({ ...p, ...base, enunciado: p.enunciado, opciones: textos, correcta: tipo === "opcion" || tipo === "completar" ? Math.max(0, p.correcta) : base.correcta });
  };
  const setOpcion = (i: number, v: string) => cambiar({ ...p, opciones: p.opciones.map((o, k) => (k === i ? v : o)) });
  const setGrupo = (i: number, v: string) => cambiar({ ...p, grupos: p.grupos.map((g, k) => (k === i ? v : g)) });
  const agregarOpcion = () => cambiar({ ...p, opciones: [...p.opciones, ""], grupos: p.tipo === "emparejar" ? [...p.grupos, ""] : p.grupos });
  const minimo = p.tipo === "ordenar" || p.tipo === "multiple" ? 3 : 2;
  const quitar = (i: number) => (
    <button type="button" disabled={p.opciones.length <= minimo} onClick={() => cambiar(sinOpcion(p, i))} className={icono} aria-label="Quitar">
      <X size={16} />
    </button>
  );
  const agregar = (texto: string) =>
    p.opciones.length < (p.tipo === "emparejar" ? 6 : MAX_OPCIONES) && (
      <button type="button" onClick={agregarOpcion} className="flex items-center gap-1 text-sm font-medium text-verde hover:underline">
        <Plus size={16} /> {texto}
      </button>
    );
  const ayuda = (texto: string) => <p className="text-xs font-medium text-texto-suave">{texto}</p>;
  const nEspacios = espacios(p.enunciado);

  return (
    <div className="rounded-2xl border border-borde bg-white p-4 shadow-tarjeta">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="font-titulo font-bold text-texto-suave">Pregunta {numero}</span>
        <select
          value={p.tipo}
          onChange={(e) => cambiarTipo(e.target.value as TipoPregunta)}
          aria-label="Tipo de pregunta"
          className="h-9 rounded-lg border border-borde bg-fondo px-2 text-sm font-semibold outline-none focus:border-verde"
        >
          {tipos.map((t) => (
            <option key={t.tipo} value={t.tipo}>
              {t.nombre}
            </option>
          ))}
        </select>
        {conTema && (
          <input
            value={p.tema ?? ""}
            onChange={(e) => onCambio({ ...p, tema: e.target.value })}
            list={listaTemas}
            placeholder="Tema (p. ej. Emergencias)"
            aria-label="Tema de la pregunta"
            className="h-9 min-w-32 flex-1 rounded-lg border border-borde px-3 text-sm outline-none focus:border-verde"
          />
        )}
        <span className="flex-1" />
        <button type="button" onClick={() => setVista(!vista)} className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium ${vista ? "bg-verde-suave text-verde-oscuro" : "text-texto-suave hover:bg-gris"}`} aria-pressed={vista}>
          {vista ? <EyeOff size={15} /> : <Eye size={15} />} Vista previa
        </button>
        <button type="button" onClick={() => onMover(-1)} className={icono} aria-label="Subir pregunta">
          <ArrowUp size={16} />
        </button>
        <button type="button" onClick={() => onMover(1)} className={icono} aria-label="Bajar pregunta">
          <ArrowDown size={16} />
        </button>
        <button type="button" onClick={onBorrar} className={`${icono} hover:text-naranja-oscuro`} aria-label="Eliminar pregunta">
          <Trash2 size={16} />
        </button>
      </div>
      <p className="mb-2 text-xs text-texto-suave">{infoTipo(p.tipo).descripcion}</p>

      <textarea
        value={p.enunciado}
        onChange={(e) => cambiar({ ...p, enunciado: e.target.value })}
        placeholder={ejemplos[p.tipo]}
        aria-label="Enunciado"
        className="min-h-16 w-full rounded-xl border border-borde bg-white px-3 py-2 text-[15px] outline-none transition focus:border-verde focus:ring-4 focus:ring-verde/10"
      />
      {p.tipo === "completar" && nEspacios === 0 && <p className="mt-1 text-xs font-medium text-naranja-oscuro">Escribe ___ (tres guiones bajos) donde va la palabra.</p>}
      {p.tipo === "arrastrar" && (
        <p className={`mt-1 text-xs font-medium ${nEspacios === 0 ? "text-naranja-oscuro" : "text-texto-suave"}`}>
          {nEspacios === 0 ? "Escribe ___ (tres guiones bajos) en cada espacio por llenar." : `${nEspacios} ${nEspacios === 1 ? "espacio" : "espacios"} en la frase.`}
        </p>
      )}

      <div className="mt-3 space-y-2">
        {p.tipo === "vf" && (
          <div className="flex gap-2">
            {["Verdadero", "Falso"].map((o, i) => (
              <button
                key={o}
                type="button"
                onClick={() => cambiar({ ...p, correcta: i })}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 font-semibold ${p.correcta === i ? "border-verde bg-verde-suave text-verde-oscuro" : "border-borde bg-white"}`}
              >
                {p.correcta === i && <CircleCheck size={18} />} {o}
              </button>
            ))}
          </div>
        )}

        {(p.tipo === "opcion" || p.tipo === "completar" || p.tipo === "multiple") && (
          <>
            {ayuda(p.tipo === "multiple" ? "Opciones (marca todas las correctas; se muestran revueltas):" : "Opciones (marca la correcta; se muestran revueltas):")}
            {p.opciones.map((o, i) => {
              const marcada = p.tipo === "multiple" ? p.correctas.includes(i) : p.correcta === i;
              return (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      cambiar(p.tipo === "multiple" ? { ...p, correctas: marcada ? p.correctas.filter((c) => c !== i) : [...p.correctas, i] } : { ...p, correcta: i })
                    }
                    role={p.tipo === "multiple" ? "checkbox" : "radio"}
                    aria-checked={marcada}
                    aria-label={`Opción ${i + 1} correcta`}
                    className={`flex size-8 shrink-0 items-center justify-center border ${p.tipo === "multiple" ? "rounded-lg" : "rounded-full"} ${
                      marcada ? "border-verde bg-verde text-white" : "border-borde bg-white text-transparent hover:text-borde"
                    }`}
                  >
                    <Check size={17} strokeWidth={3} />
                  </button>
                  <input value={o} onChange={(e) => setOpcion(i, e.target.value)} className={entrada} placeholder={`Opción ${i + 1}`} />
                  {quitar(i)}
                </div>
              );
            })}
            {agregar("Agregar opción")}
            {p.tipo === "multiple" && p.correctas.length === 0 && <p className="text-xs font-medium text-naranja-oscuro">Marca al menos una opción correcta.</p>}
          </>
        )}

        {p.tipo === "ordenar" && (
          <>
            {ayuda("Pasos en el orden correcto (se muestran revueltos):")}
            {p.opciones.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{i + 1}</span>
                <input value={o} onChange={(e) => setOpcion(i, e.target.value)} className={entrada} placeholder={`Paso ${i + 1}`} />
                <button type="button" onClick={() => cambiar({ ...p, opciones: mover(p.opciones, i, -1) })} className={icono} aria-label="Subir paso">
                  <ArrowUp size={16} />
                </button>
                <button type="button" onClick={() => cambiar({ ...p, opciones: mover(p.opciones, i, 1) })} className={icono} aria-label="Bajar paso">
                  <ArrowDown size={16} />
                </button>
                {quitar(i)}
              </div>
            ))}
            {agregar("Agregar paso")}
          </>
        )}

        {p.tipo === "arrastrar" && (
          <>
            {ayuda("Palabras para arrastrar (las que no uses en ningún espacio quedan como distractores):")}
            <div className="grid gap-2 sm:grid-cols-2">
              {p.opciones.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input value={o} onChange={(e) => setOpcion(i, e.target.value)} className={entrada} placeholder={`Palabra ${i + 1}`} />
                  {quitar(i)}
                </div>
              ))}
            </div>
            {agregar("Agregar palabra")}
            {nEspacios > 0 && (
              <div className="mt-2 rounded-xl bg-fondo p-3">
                {ayuda("Palabra correcta de cada espacio:")}
                <div className="mt-2 flex flex-wrap gap-2">
                  {p.correctas.map((c, n) => (
                    <label key={n} className="flex items-center gap-2 text-sm font-medium">
                      Espacio {n + 1}
                      <select
                        value={c}
                        onChange={(e) => cambiar({ ...p, correctas: p.correctas.map((x, k) => (k === n ? Number(e.target.value) : x)) })}
                        className={`h-9 rounded-lg border bg-white px-2 text-sm outline-none focus:border-verde ${c < 0 ? "border-naranja" : "border-borde"}`}
                      >
                        <option value={-1}>Elegir…</option>
                        {p.opciones.map((o, i) => (
                          <option key={i} value={i}>
                            {o || `Palabra ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {p.tipo === "emparejar" && (
          <>
            {ayuda("Parejas (las de la derecha se muestran revueltas):")}
            {p.opciones.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input value={o} onChange={(e) => setOpcion(i, e.target.value)} className={entrada} placeholder={`Concepto ${i + 1}`} />
                <span className="shrink-0 text-gris-oscuro">↔</span>
                <input value={p.grupos[i] ?? ""} onChange={(e) => setGrupo(i, e.target.value)} className={entrada} placeholder="Su pareja" />
                {quitar(i)}
              </div>
            ))}
            {agregar("Agregar pareja")}
          </>
        )}

        {p.tipo === "clasificar" && (
          <>
            {ayuda("Grupos (entre 2 y 4):")}
            <div className="flex flex-wrap items-center gap-2">
              {p.grupos.map((g, n) => (
                <div key={n} className="flex items-center gap-1">
                  <input value={g} onChange={(e) => setGrupo(n, e.target.value)} className={`${entrada} w-40`} placeholder={`Grupo ${n + 1}`} />
                  <button
                    type="button"
                    disabled={p.grupos.length <= 2}
                    onClick={() => cambiar({ ...p, grupos: p.grupos.filter((_, k) => k !== n), correctas: p.correctas.map((c) => (c === n ? 0 : c > n ? c - 1 : c)) })}
                    className={icono}
                    aria-label="Quitar grupo"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
              {p.grupos.length < 4 && (
                <button type="button" onClick={() => cambiar({ ...p, grupos: [...p.grupos, ""] })} className="flex items-center gap-1 text-sm font-medium text-verde hover:underline">
                  <Plus size={16} /> Agregar grupo
                </button>
              )}
            </div>
            <div className="pt-1">{ayuda("Elementos y el grupo de cada uno (se muestran revueltos):")}</div>
            {p.opciones.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input value={o} onChange={(e) => setOpcion(i, e.target.value)} className={entrada} placeholder={`Elemento ${i + 1}`} />
                <select
                  value={p.correctas[i] ?? 0}
                  onChange={(e) => cambiar({ ...p, correctas: p.opciones.map((_, k) => (k === i ? Number(e.target.value) : (p.correctas[k] ?? 0))) })}
                  aria-label={`Grupo del elemento ${i + 1}`}
                  className="h-10 w-44 shrink-0 rounded-xl border border-borde bg-white px-2 text-sm outline-none focus:border-verde"
                >
                  {p.grupos.map((g, n) => (
                    <option key={n} value={n}>
                      {g || `Grupo ${n + 1}`}
                    </option>
                  ))}
                </select>
                {quitar(i)}
              </div>
            ))}
            {agregar("Agregar elemento")}
          </>
        )}
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-[2fr_1fr]">
        <input value={p.explicacion} onChange={(e) => onCambio({ ...p, explicacion: e.target.value })} className={entrada} placeholder="Explicación que se muestra al responder" aria-label="Explicación" />
        <input value={p.fuente} onChange={(e) => onCambio({ ...p, fuente: e.target.value })} className={entrada} placeholder="Norma o documento (art.)" aria-label="Fuente" />
      </div>

      {vista && <VistaPrevia key={JSON.stringify([p.tipo, p.enunciado, p.opciones, p.grupos])} pregunta={p} />}
    </div>
  );
}

/** Así la ve el colaborador (sin revolver), para probarla antes de guardar. */
function VistaPrevia({ pregunta: p }: { pregunta: Pregunta }) {
  const [valor, setValor] = useState<Respuesta>(() => respuestaVacia(p));
  const lista = completa(p, valor);
  const bien = lista && acierta(p, valor);
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-borde bg-fondo p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold tracking-[0.12em] text-verde uppercase">{infoTipo(p.tipo).instruccion}</p>
        {lista && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${bien ? "bg-verde-suave text-verde-oscuro" : "bg-naranja-suave text-naranja-oscuro"}`}>{bien ? "Respuesta correcta" : "Respuesta incorrecta"}</span>}
      </div>
      <div className="mx-auto max-w-md">
        <Respondedor pregunta={p} valor={valor} onCambio={setValor} compacto />
      </div>
    </div>
  );
}
