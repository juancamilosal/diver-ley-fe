"use client";

import { Check, ClipboardCheck, Flame, Lock, Map, Play, Star, Trophy, User, X, Zap } from "lucide-react";
import { useEffect, useState } from "react";

const pantallas = [
  { id: "ruta", titulo: "La ruta de estudio", texto: "Cada tema es un camino de lecciones cortas que se van abriendo.", icono: Map, dura: 4500 },
  { id: "leccion", titulo: "Lecciones interactivas", texto: "Preguntas para tocar, arrastrar y ordenar, con la explicación al momento.", icono: Play, dura: 6000 },
  { id: "logro", titulo: "XP y racha", texto: "Cada lección suma puntos y mantiene la racha de días seguidos.", icono: Flame, dura: 4500 },
  { id: "liga", titulo: "Liga de la empresa", texto: "Un ranking semanal para compararse con los compañeros.", icono: Trophy, dura: 4500 },
  { id: "perfil", titulo: "Avance y calificaciones", texto: "Cada persona ve su progreso, sus notas y sus certificados.", icono: User, dura: 4500 },
] as const;

type Id = (typeof pantallas)[number]["id"];

/**
 * Celular de la portada: muestra las pantallas de la app. Cambian solas y también al tocar la
 * lista o el propio celular (el nodo de la ruta, una opción, "Continuar" y la barra de abajo).
 */
export function CelularDemo() {
  const [actual, setActual] = useState<Id>("ruta");
  const [pausa, setPausa] = useState(false);
  const [quieto, setQuieto] = useState(false);
  // Lección: opción elegida (la correcta es la 1). Si nadie toca, se marca sola.
  const [elegida, setElegida] = useState<number | null>(null);
  const n = pantallas.findIndex((p) => p.id === actual);
  const detenido = pausa || quieto;

  const ir = (id: Id) => {
    setElegida(null);
    setActual(id);
  };

  // Quien pidió menos movimiento en su sistema cambia las pantallas a mano.
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const leer = () => setQuieto(m.matches);
    leer();
    m.addEventListener("change", leer);
    return () => m.removeEventListener("change", leer);
  }, []);

  useEffect(() => {
    if (detenido) return;
    const t = setTimeout(() => {
      setElegida(null);
      setActual(pantallas[(n + 1) % pantallas.length].id);
    }, pantallas[n].dura);
    const marca = actual === "leccion" && elegida === null ? setTimeout(() => setElegida(1), 2200) : undefined;
    return () => {
      clearTimeout(t);
      clearTimeout(marca);
    };
  }, [actual, n, detenido, elegida]);

  return (
    <div className="grid items-center gap-12 lg:grid-cols-[1fr_auto] lg:gap-20">
      <ul className="order-2 space-y-2 lg:order-1">
        {pantallas.map((p) => {
          const activa = p.id === actual;
          return (
            <li key={p.id}>
              <button
                onClick={() => ir(p.id)}
                aria-current={activa}
                className={`relative flex w-full items-start gap-4 overflow-hidden rounded-2xl border p-4 text-left transition-colors ${
                  activa ? "border-white/15 bg-white/[0.07]" : "border-transparent hover:bg-white/[0.04]"
                }`}
              >
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors ${activa ? "bg-verde-vivo text-white" : "bg-white/10 text-white/60"}`}>
                  <p.icono size={19} />
                </span>
                <span className="min-w-0">
                  <span className={`block font-titulo font-bold ${activa ? "text-white" : "text-white/70"}`}>{p.titulo}</span>
                  <span className={`mt-0.5 block text-sm leading-relaxed ${activa ? "text-white/70" : "text-white/45"}`}>{p.texto}</span>
                </span>
                {activa && !detenido && <span key={`${p.id}-${elegida}`} className="llenar absolute bottom-0 left-0 h-0.5 w-full bg-verde-vivo" style={{ animationDuration: `${p.dura}ms` }} />}
              </button>
            </li>
          );
        })}
      </ul>

      {/* El celular */}
      <div
        className="relative order-1 mx-auto lg:order-2"
        onMouseEnter={() => setPausa(true)}
        onMouseLeave={() => setPausa(false)}
        onFocus={() => setPausa(true)}
        onBlur={() => setPausa(false)}
      >
        <div className="absolute -inset-10 rounded-full bg-verde-vivo/20 blur-3xl" aria-hidden />
        <div className="relative h-[600px] w-[296px] rounded-[46px] bg-[#05080f] p-[9px] shadow-flotante ring-1 ring-white/15">
          <span className="absolute top-[19px] left-1/2 z-10 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#05080f]" aria-hidden />
          <div className="flex h-full flex-col overflow-hidden rounded-[37px] bg-fondo text-texto">
            {/* Barra de estado */}
            <div className="flex h-11 shrink-0 items-end justify-between px-6 pb-1 text-[11px] font-semibold">
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <span className="flex items-end gap-px" aria-hidden>
                  {[4, 6, 8, 10].map((h) => (
                    <i key={h} className="w-[3px] rounded-sm bg-texto" style={{ height: h }} />
                  ))}
                </span>
                <span className="ml-1 h-2.5 w-5 rounded-[3px] border border-texto p-px" aria-hidden>
                  <i className="block h-full w-3/4 rounded-[1px] bg-texto" />
                </span>
              </span>
            </div>

            <div key={actual} className="aparecer flex min-h-0 flex-1 flex-col" aria-live="off">
              {actual === "ruta" && <Ruta onEmpezar={() => ir("leccion")} />}
              {actual === "leccion" && <Leccion elegida={elegida} onElegir={setElegida} onSeguir={() => ir("logro")} />}
              {actual === "logro" && <Logro onSeguir={() => ir("liga")} />}
              {actual === "liga" && <Liga />}
              {actual === "perfil" && <Perfil />}
            </div>

            {/* Barra de abajo de la app */}
            {actual !== "leccion" && actual !== "logro" && (
              <nav className="flex shrink-0 border-t border-borde bg-white px-2 pt-1.5 pb-4" aria-label="Pantallas de la app">
                {(
                  [
                    ["ruta", "Ruta", Map],
                    ["leccion", "Estudiar", ClipboardCheck],
                    ["liga", "Liga", Trophy],
                    ["perfil", "Perfil", User],
                  ] as const
                ).map(([id, nombre, Icono]) => (
                  <button key={id} onClick={() => ir(id)} className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-semibold ${actual === id ? "text-verde" : "text-gris-oscuro"}`}>
                    <Icono size={19} />
                    {nombre}
                  </button>
                ))}
              </nav>
            )}
          </div>
        </div>
        <p className="mt-5 text-center text-xs text-white/45">{quieto ? "Toca la lista o el celular para cambiar de pantalla" : "Cambia sola · toca el celular para explorar"}</p>
      </div>
    </div>
  );
}

function Encabezado() {
  return (
    <div className="flex items-center justify-between px-5 py-2">
      <span className="font-titulo text-[15px] font-extrabold tracking-tight">Diver_Ley</span>
      <span className="flex items-center gap-3 text-xs font-bold">
        <span className="flex items-center gap-1 text-naranja">
          <Flame size={15} fill="currentColor" /> 12
        </span>
        <span className="flex items-center gap-1 text-dorado-oscuro">
          <Zap size={15} fill="currentColor" /> 340
        </span>
      </span>
    </div>
  );
}

function Ruta({ onEmpezar }: { onEmpezar: () => void }) {
  const nodos = [
    { x: 0, estado: "hecha" },
    { x: 46, estado: "hecha" },
    { x: 18, estado: "actual" },
    { x: -40, estado: "cerrada" },
    { x: -8, estado: "cerrada" },
  ];
  return (
    <>
      <Encabezado />
      <div className="mx-4 rounded-2xl bg-verde px-4 py-3 text-white">
        <p className="text-[10px] font-semibold tracking-widest text-white/70 uppercase">Tema 2</p>
        <p className="font-titulo text-[15px] font-bold">Trabajo en alturas</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25">
          <div className="h-full w-2/5 rounded-full bg-white" />
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5">
        {nodos.map((nodo, i) => (
          <div key={i} style={{ transform: `translateX(${nodo.x}px)` }} className="relative">
            {nodo.estado === "actual" ? (
              <button
                onClick={onEmpezar}
                aria-label="Empezar la lección"
                className="boton-relieve relative flex size-[62px] items-center justify-center rounded-full bg-verde-vivo text-white ring-4 ring-verde-vivo/25"
                style={{ ["--sombra" as string]: "var(--color-verde)" }}
              >
                <Play size={24} fill="currentColor" />
                <span className="rebote absolute -top-7 rounded-lg bg-navy px-2 py-1 text-[10px] font-bold tracking-wide whitespace-nowrap text-white">EMPEZAR</span>
              </button>
            ) : (
              <span
                className={`flex size-[54px] items-center justify-center rounded-full ${nodo.estado === "hecha" ? "bg-verde text-white" : "bg-gris text-gris-oscuro"}`}
                style={{ boxShadow: `0 4px 0 ${nodo.estado === "hecha" ? "var(--color-verde-oscuro)" : "var(--color-borde)"}` }}
              >
                {nodo.estado === "hecha" ? <Check size={24} strokeWidth={3.5} /> : <Lock size={20} />}
              </span>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

function Leccion({ elegida, onElegir, onSeguir }: { elegida: number | null; onElegir: (i: number) => void; onSeguir: () => void }) {
  const opciones = ["1 metro", "2 metros", "5 metros"];
  const bien = elegida === 1;
  return (
    <>
      <div className="flex items-center gap-3 px-5 py-2.5">
        <X size={18} className="text-gris-oscuro" />
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-gris">
          <div className="h-full rounded-full bg-verde-vivo transition-all duration-500" style={{ width: elegida === null ? "60%" : "80%" }} />
        </div>
      </div>
      <div className="flex-1 px-5 pt-3">
        <p className="text-[10px] font-semibold tracking-widest text-verde uppercase">Elige la respuesta correcta</p>
        <p className="mt-2 font-titulo text-[17px] leading-snug font-bold">¿Desde qué altura un trabajo se considera trabajo en alturas?</p>
        <div className="mt-5 space-y-2.5">
          {opciones.map((o, i) => {
            const marca = elegida === null ? "border-borde bg-white" : i === 1 ? "border-verde bg-verde-suave text-verde-oscuro" : i === elegida ? "border-naranja bg-naranja-suave text-naranja-oscuro" : "border-borde bg-white opacity-60";
            return (
              <button
                key={o}
                disabled={elegida !== null}
                onClick={() => onElegir(i)}
                className={`boton-relieve flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-bold ${marca}`}
                style={{ ["--sombra" as string]: elegida !== null && i === 1 ? "var(--color-verde)" : "var(--color-borde)" }}
              >
                {o}
                {elegida !== null && i === 1 && <Check size={17} strokeWidth={3.5} />}
              </button>
            );
          })}
        </div>
      </div>
      {elegida !== null ? (
        <div className={`aparecer px-5 pt-3.5 pb-6 ${bien ? "bg-verde-suave" : "bg-naranja-suave"}`}>
          <p className={`font-titulo text-[15px] font-bold ${bien ? "text-verde-oscuro" : "text-naranja-oscuro"}`}>{bien ? "¡Correcto!" : "La respuesta es 2 metros"}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-texto-suave">Resolución 4272 de 2021: desde 2 metros sobre un nivel inferior.</p>
          <button
            onClick={onSeguir}
            className={`boton-relieve mt-3 h-11 w-full rounded-2xl font-titulo text-sm font-bold text-white ${bien ? "bg-verde" : "bg-naranja"}`}
            style={{ ["--sombra" as string]: bien ? "var(--color-verde-oscuro)" : "var(--color-naranja-oscuro)" }}
          >
            Continuar
          </button>
        </div>
      ) : (
        <div className="px-5 pb-6">
          <div className="flex h-11 items-center justify-center rounded-2xl bg-gris font-titulo text-sm font-bold text-gris-oscuro">Comprobar</div>
        </div>
      )}
    </>
  );
}

function Logro({ onSeguir }: { onSeguir: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center px-6 pt-10 pb-6 text-center">
      <span className="rebote flex size-24 items-center justify-center rounded-full bg-dorado-suave text-dorado">
        <Star size={48} fill="currentColor" />
      </span>
      <p className="mt-5 font-titulo text-2xl font-extrabold">¡Lección completa!</p>
      <p className="mt-1 text-sm text-texto-suave">Sin errores. Así se hace.</p>
      <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-borde bg-white py-3">
          <p className="flex items-center justify-center gap-1 font-titulo text-xl font-extrabold text-dorado-oscuro">
            <Zap size={18} fill="currentColor" /> +20
          </p>
          <p className="text-[11px] text-texto-suave">XP ganados</p>
        </div>
        <div className="rounded-2xl border border-borde bg-white py-3">
          <p className="flex items-center justify-center gap-1 font-titulo text-xl font-extrabold text-naranja">
            <Flame size={18} fill="currentColor" /> 13
          </p>
          <p className="text-[11px] text-texto-suave">días de racha</p>
        </div>
      </div>
      <div className="mt-4 w-full rounded-2xl border border-borde bg-white px-4 py-3 text-left">
        <div className="flex justify-between text-[11px] font-semibold">
          <span>Meta de hoy</span>
          <span className="text-verde">30 / 30 XP</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gris">
          <div className="llenar h-full rounded-full bg-verde-vivo" style={{ animationDuration: "900ms" }} />
        </div>
      </div>
      <button onClick={onSeguir} className="boton-relieve mt-auto h-11 w-full rounded-2xl bg-verde font-titulo text-sm font-bold text-white" style={{ ["--sombra" as string]: "var(--color-verde-oscuro)" }}>
        Continuar
      </button>
    </div>
  );
}

function Liga() {
  const tabla = [
    ["Laura M.", 480],
    ["Andrés P.", 415],
    ["Tú", 340],
    ["Camila R.", 290],
    ["Jorge S.", 205],
    ["Diana V.", 160],
  ] as const;
  const medallas = ["bg-dorado text-white", "bg-gris-oscuro text-white", "bg-naranja text-white"];
  return (
    <>
      <Encabezado />
      <div className="px-5 pt-1">
        <p className="font-titulo text-lg font-extrabold">Liga de la semana</p>
        <p className="text-[11px] text-texto-suave">Termina el domingo · Obras del Norte</p>
      </div>
      <ol className="mt-3 flex-1 space-y-1.5 px-4">
        {tabla.map(([nombre, xp], i) => (
          <li key={nombre} className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-sm ${nombre === "Tú" ? "border-verde bg-verde-suave" : "border-borde bg-white"}`}>
            <span className={`flex size-6 items-center justify-center rounded-full text-[11px] font-bold ${medallas[i] ?? "bg-gris text-texto-suave"}`}>{i + 1}</span>
            <span className="flex-1 font-semibold">{nombre}</span>
            <span className="text-xs font-bold text-texto-suave tabular-nums">{xp} XP</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function Perfil() {
  const temas = [
    ["Fundamentos del SG-SST", 100],
    ["Trabajo en alturas", 40],
    ["Accidentes e incidentes", 0],
  ] as const;
  return (
    <>
      <Encabezado />
      <div className="flex items-center gap-3 px-5 pt-1">
        <span className="flex size-12 items-center justify-center rounded-full bg-navy font-titulo text-sm font-bold text-white">MG</span>
        <div>
          <p className="font-titulo text-[15px] font-bold">María Gómez</p>
          <p className="text-[11px] text-texto-suave">Oficial de obra · Nivel 4</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 px-4 text-center">
        {(
          [
            ["12", "racha"],
            ["340", "XP"],
            ["92%", "última nota"],
          ] as const
        ).map(([v, e]) => (
          <div key={e} className="rounded-xl border border-borde bg-white py-2">
            <p className="font-titulo text-base font-extrabold">{v}</p>
            <p className="text-[10px] text-texto-suave">{e}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex-1 space-y-2 px-4">
        {temas.map(([t, pct]) => (
          <div key={t} className="rounded-xl border border-borde bg-white px-3 py-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{t}</span>
              <span className={pct === 100 ? "text-verde" : "text-texto-suave"}>{pct}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gris">
              <div className="h-full rounded-full bg-verde-vivo" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ))}
        <div className="flex items-center gap-2 rounded-xl bg-verde-suave px-3 py-2 text-xs font-semibold text-verde-oscuro">
          <ClipboardCheck size={15} /> Evaluación de alturas: Preparado
        </div>
      </div>
    </>
  );
}
