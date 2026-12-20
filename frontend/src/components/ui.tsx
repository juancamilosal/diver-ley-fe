"use client";

import { ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, type ButtonHTMLAttributes, type ReactNode } from "react";

/** Logo de la marca: escudo con visto bueno sobre verde, como en la app. */
export function Logo({ tamano = 40, conTexto = false, claro = false }: { tamano?: number; conTexto?: boolean; claro?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className="inline-flex items-center justify-center bg-verde text-white"
        style={{
          width: tamano,
          height: tamano,
          borderRadius: tamano * 0.28,
          borderBottom: `${Math.max(2, tamano * 0.07)}px solid var(--color-verde-oscuro)`,
        }}
      >
        <ShieldCheck size={tamano * 0.58} strokeWidth={2.4} />
      </span>
      {conTexto && (
        <span className={`font-titulo text-xl font-bold ${claro ? "text-white" : "text-navy"}`}>Diver_Ley</span>
      )}
    </span>
  );
}

type Variante = "primario" | "secundario" | "peligro" | "dorado" | "navy";

const estilos: Record<Variante, { clase: string; sombra: string }> = {
  primario: { clase: "bg-verde text-white", sombra: "var(--color-verde-oscuro)" },
  secundario: { clase: "bg-white text-texto border-2 border-borde", sombra: "var(--color-borde)" },
  peligro: { clase: "bg-naranja text-white", sombra: "var(--color-naranja-oscuro)" },
  dorado: { clase: "bg-dorado text-white", sombra: "var(--color-dorado-oscuro)" },
  navy: { clase: "bg-navy text-white", sombra: "#0b1426" },
};

/** Botón con relieve: baja al presionarlo. */
export function Boton({
  variante = "primario",
  tamano = "normal",
  ancho = false,
  cargando = false,
  className = "",
  children,
  disabled,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  tamano?: "normal" | "grande" | "chico";
  ancho?: boolean;
  cargando?: boolean;
}) {
  const e = estilos[variante];
  const inactivo = disabled || cargando;
  const alto = tamano === "grande" ? "h-14 text-base" : tamano === "chico" ? "h-9 text-sm px-3" : "h-11 text-[15px]";
  return (
    <button
      {...resto}
      disabled={inactivo}
      style={{ ["--sombra" as string]: inactivo ? "var(--color-borde)" : e.sombra }}
      className={`boton-relieve inline-flex items-center justify-center gap-2 rounded-2xl px-5 font-extrabold tracking-wide uppercase select-none ${alto} ${
        inactivo ? "bg-gris text-gris-oscuro cursor-not-allowed" : `${e.clase} cursor-pointer`
      } ${ancho ? "w-full" : ""} ${className}`}
    >
      {cargando ? <Girando /> : children}
    </button>
  );
}

export function BotonLink({ href, variante = "primario", children, className = "" }: { href: string; variante?: Variante; children: ReactNode; className?: string }) {
  const e = estilos[variante];
  return (
    <Link
      href={href}
      style={{ ["--sombra" as string]: e.sombra }}
      className={`boton-relieve inline-flex h-11 items-center justify-center gap-2 rounded-2xl px-5 text-[15px] font-extrabold tracking-wide uppercase ${e.clase} ${className}`}
    >
      {children}
    </Link>
  );
}

export function Girando({ className = "" }: { className?: string }) {
  return <span className={`inline-block size-5 animate-spin rounded-full border-[3px] border-current border-t-transparent ${className}`} aria-label="Cargando" />;
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-3 py-20 text-texto-suave">
      <Girando className="text-verde" />
      <span className="font-semibold">{texto}</span>
    </div>
  );
}

export function Tarjeta({ children, className = "", borde = "border-borde" }: { children: ReactNode; className?: string; borde?: string }) {
  return <div className={`rounded-[20px] border-2 bg-white ${borde} ${className}`}>{children}</div>;
}

export function Antetitulo({ children, color = "text-verde" }: { children: ReactNode; color?: string }) {
  return <p className={`text-xs font-extrabold tracking-[0.12em] uppercase ${color}`}>{children}</p>;
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "exito" | "info"; children: ReactNode }) {
  const c =
    tipo === "error"
      ? "bg-naranja-suave text-naranja-oscuro border-naranja/30"
      : tipo === "exito"
        ? "bg-verde-suave text-verde-oscuro border-verde/30"
        : "bg-dorado-suave text-navy border-dorado/40";
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`rounded-2xl border-2 px-4 py-3 text-sm font-semibold ${c}`}>
      {children}
    </div>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  error,
  className = "",
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string; error?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-bold text-texto">{etiqueta}</span>
      <input
        id={id}
        {...input}
        className="h-12 w-full rounded-2xl border-2 border-borde bg-white px-4 text-[15px] outline-none transition focus:border-verde disabled:bg-gris"
      />
      {ayuda && !error && <span className="mt-1 block text-xs text-texto-suave">{ayuda}</span>}
      {error && <span className="mt-1 block text-xs font-bold text-naranja-oscuro">{error}</span>}
    </label>
  );
}

export function AreaTexto({ etiqueta, className = "", ...t }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { etiqueta: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-bold text-texto">{etiqueta}</span>
      <textarea
        id={id}
        {...t}
        className="min-h-20 w-full rounded-2xl border-2 border-borde bg-white px-4 py-3 text-[15px] outline-none transition focus:border-verde"
      />
    </label>
  );
}

export function Selector({
  etiqueta,
  opciones,
  className = "",
  ...s
}: React.SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string; opciones: { valor: string; texto: string }[] }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-bold text-texto">{etiqueta}</span>
      <select
        id={id}
        {...s}
        className="h-12 w-full rounded-2xl border-2 border-borde bg-white px-3 text-[15px] outline-none focus:border-verde"
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Interruptor({ activo, onCambio, etiqueta, ayuda }: { activo: boolean; onCambio: (v: boolean) => void; etiqueta: string; ayuda?: string }) {
  return (
    <button type="button" role="switch" aria-checked={activo} onClick={() => onCambio(!activo)} className="flex items-center gap-3 text-left">
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${activo ? "bg-verde" : "bg-borde"}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${activo ? "left-6" : "left-1"}`} />
      </span>
      <span>
        <span className="block text-sm font-bold">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-texto-suave">{ayuda}</span>}
      </span>
    </button>
  );
}

/** Barra de avance de 0 a 100. */
export function Barra({ valor, color = "bg-verde", alto = "h-3", fondo = "bg-gris" }: { valor: number; color?: string; alto?: string; fondo?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-full ${fondo} ${alto}`} role="progressbar" aria-valuenow={Math.round(valor)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${color}`} style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
    </div>
  );
}

export function Insignia({ children, color = "bg-gris text-texto-suave" }: { children: ReactNode; color?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap ${color}`}>{children}</span>;
}

export function Avatar({ nombre, tamano = 40, color = "bg-navy" }: { nombre: string; tamano?: number; color?: string }) {
  const ini = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-titulo font-bold text-white ${color}`} style={{ width: tamano, height: tamano, fontSize: tamano * 0.38 }}>
      {ini}
    </span>
  );
}

export function Vacio({ icono, titulo, texto, accion }: { icono: ReactNode; titulo: string; texto: string; accion?: ReactNode }) {
  return (
    <Tarjeta className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-verde-suave text-verde">{icono}</div>
      <h3 className="text-lg">{titulo}</h3>
      <p className="mt-1 max-w-md text-sm text-texto-suave">{texto}</p>
      {accion && <div className="mt-5">{accion}</div>}
    </Tarjeta>
  );
}

export function Modal({ abierto, onCerrar, titulo, children, ancho = "max-w-lg" }: { abierto: boolean; onCerrar: () => void; titulo: string; children: ReactNode; ancho?: string }) {
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-0 sm:items-center sm:p-4" onMouseDown={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onMouseDown={(e) => e.stopPropagation()}
        className={`aparecer max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-3xl ${ancho}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-xl">{titulo}</h2>
          <button onClick={onCerrar} className="rounded-full p-1 text-gris-oscuro hover:bg-gris" aria-label="Cerrar">
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Ventana de confirmación para acciones que no se pueden deshacer. */
export function Confirmar({
  abierto,
  titulo,
  texto,
  accion,
  onConfirmar,
  onCerrar,
  cargando,
  variante = "peligro",
}: {
  abierto: boolean;
  titulo: string;
  texto: ReactNode;
  accion: string;
  variante?: Variante;
  onConfirmar: () => void;
  onCerrar: () => void;
  cargando?: boolean;
}) {
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={titulo} ancho="max-w-md">
      <div className="text-[15px] text-texto-suave">{texto}</div>
      <div className="mt-6 flex justify-end gap-3">
        <Boton variante="secundario" onClick={onCerrar}>
          Cancelar
        </Boton>
        <Boton variante={variante} onClick={onConfirmar} cargando={cargando}>
          {accion}
        </Boton>
      </div>
    </Modal>
  );
}

export function Estadistica({ icono, valor, etiqueta, color = "text-verde", fondo = "bg-verde-suave" }: { icono: ReactNode; valor: ReactNode; etiqueta: string; color?: string; fondo?: string }) {
  return (
    <Tarjeta className="flex items-center gap-4 p-4">
      <div className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${fondo} ${color}`}>{icono}</div>
      <div className="min-w-0">
        <p className="font-titulo text-2xl leading-tight font-bold">{valor}</p>
        <p className="text-sm leading-tight text-texto-suave">{etiqueta}</p>
      </div>
    </Tarjeta>
  );
}
