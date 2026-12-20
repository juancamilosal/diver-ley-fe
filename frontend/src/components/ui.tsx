"use client";

import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, type ButtonHTMLAttributes, type ReactNode } from "react";

/** Logo de la marca: el escudo con el libro y el casco, y el nombre en dos colores. */
export function Logo({ tamano = 40, conTexto = false, claro = false }: { tamano?: number; conTexto?: boolean; claro?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image src="/marca/icono.png" alt={conTexto ? "" : "DiverLey"} width={tamano} height={tamano} unoptimized priority className="shrink-0" />
      {conTexto && (
        <span className="font-titulo font-extrabold tracking-[-0.03em]" style={{ fontSize: Math.max(17, tamano * 0.58) }}>
          <span className={claro ? "text-white" : "text-navy"}>Diver</span>
          <span className={claro ? "text-menta" : "text-verde"}>Ley</span>
        </span>
      )}
    </span>
  );
}

/** Poses de la mascota (el trabajador con casco) y su tamaño original. */
const poses = {
  completa: [715, 1040],
  saludo: [275, 502],
  tableta: [311, 502],
  celebra: [321, 495],
  libro: [325, 502],
  portatil: [358, 487],
  brazos: [238, 500],
  corre: [338, 498],
  escudo: [321, 498],
} as const;
export type Pose = keyof typeof poses;

/** La mascota de DiverLey. Es decorativa: no dice nada que no esté en el texto. */
export function Mascota({ pose = "saludo", alto = 160, className = "" }: { pose?: Pose; alto?: number; className?: string }) {
  const [w, h] = poses[pose];
  return (
    <Image
      src={`/marca/pose-${pose}.webp`}
      alt=""
      aria-hidden="true"
      width={Math.round((alto * w) / h)}
      height={alto}
      unoptimized
      className={`pointer-events-none shrink-0 select-none ${className}`}
      style={{ height: alto, width: "auto" }}
    />
  );
}

type Variante = "primario" | "secundario" | "peligro" | "dorado" | "navy";
type Tamano = "normal" | "grande" | "chico";

const estilos: Record<Variante, { clase: string; sombra: string }> = {
  primario: { clase: "bg-verde text-white shadow-sm hover:bg-verde-oscuro", sombra: "var(--color-verde-oscuro)" },
  secundario: { clase: "bg-white text-texto border border-borde shadow-sm hover:bg-fondo hover:border-gris-oscuro/40", sombra: "var(--color-borde)" },
  peligro: { clase: "bg-naranja text-white shadow-sm hover:bg-naranja-oscuro", sombra: "var(--color-naranja-oscuro)" },
  dorado: { clase: "bg-dorado text-white shadow-sm hover:bg-dorado-oscuro", sombra: "var(--color-dorado-oscuro)" },
  navy: { clase: "bg-navy text-white shadow-sm hover:bg-navy-claro", sombra: "#0b1426" },
};

const altos: Record<Tamano, string> = {
  chico: "h-8 px-3 text-[13px] rounded-lg",
  normal: "h-10 px-4 text-sm rounded-xl",
  grande: "h-12 px-6 text-[15px] rounded-xl",
};
const altosRelieve: Record<Tamano, string> = {
  chico: "h-9 px-3 text-sm",
  normal: "h-11 px-5 text-[15px]",
  grande: "h-14 px-5 text-base",
};

function claseBoton(variante: Variante, tamano: Tamano, relieve: boolean, inactivo: boolean) {
  const e = estilos[variante];
  if (relieve) {
    const base = e.clase.replace(/ shadow-sm| hover:\S+/g, "");
    const borde = variante === "secundario" ? " border-2" : "";
    return `boton-relieve inline-flex items-center justify-center gap-2 rounded-2xl font-extrabold tracking-wide uppercase select-none ${altosRelieve[tamano]} ${
      inactivo ? "bg-gris text-gris-oscuro cursor-not-allowed" : `${base}${borde} cursor-pointer`
    }`;
  }
  return `inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap select-none transition-colors ${altos[tamano]} ${
    inactivo ? "bg-gris text-gris-oscuro cursor-not-allowed" : `${e.clase} cursor-pointer`
  }`;
}

/** Botón. Con `relieve` baja al presionarlo, como en la app (solo para las lecciones). */
export function Boton({
  variante = "primario",
  tamano = "normal",
  ancho = false,
  cargando = false,
  relieve = false,
  className = "",
  children,
  disabled,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  tamano?: Tamano;
  ancho?: boolean;
  cargando?: boolean;
  relieve?: boolean;
}) {
  const inactivo = Boolean(disabled || cargando);
  return (
    <button
      {...resto}
      disabled={inactivo}
      style={relieve ? { ["--sombra" as string]: inactivo ? "var(--color-borde)" : estilos[variante].sombra } : undefined}
      className={`${claseBoton(variante, tamano, relieve, inactivo)} ${ancho ? "w-full" : ""} ${className}`}
    >
      {cargando ? <Girando /> : children}
    </button>
  );
}

export function BotonLink({
  href,
  variante = "primario",
  tamano = "normal",
  children,
  className = "",
}: {
  href: string;
  variante?: Variante;
  tamano?: Tamano;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href} className={`${claseBoton(variante, tamano, false, false)} ${className}`}>
      {children}
    </Link>
  );
}

export function Girando({ className = "" }: { className?: string }) {
  return <span className={`inline-block size-4.5 animate-spin rounded-full border-[2.5px] border-current border-t-transparent ${className}`} aria-label="Cargando" />;
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-3 py-20 text-texto-suave">
      <Girando className="text-verde" />
      <span className="text-sm font-medium">{texto}</span>
    </div>
  );
}

export function Tarjeta({ children, className = "", borde = "border-borde" }: { children: ReactNode; className?: string; borde?: string }) {
  return <div className={`rounded-2xl border bg-white shadow-tarjeta ${borde} ${className}`}>{children}</div>;
}

export function Antetitulo({ children, color = "text-verde" }: { children: ReactNode; color?: string }) {
  return <p className={`text-xs font-semibold tracking-[0.14em] uppercase ${color}`}>{children}</p>;
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "exito" | "info"; children: ReactNode }) {
  const c =
    tipo === "error"
      ? "bg-naranja-suave text-naranja-oscuro border-naranja/25"
      : tipo === "exito"
        ? "bg-verde-suave text-verde-oscuro border-verde/25"
        : "bg-dorado-suave text-navy border-dorado/35";
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm font-medium ${c}`}>
      {children}
    </div>
  );
}

/** NIT de la empresa: solo 9 números, sin dígito de verificación. */
export function CampoNIT({ valor, onValor, className = "" }: { valor: string; onValor: (nit: string) => void; className?: string }) {
  return (
    <Campo
      className={className}
      etiqueta="NIT"
      required
      inputMode="numeric"
      pattern="[0-9]{9}"
      maxLength={9}
      title="9 números, sin dígito de verificación"
      value={valor}
      onChange={(e) => onValor(e.target.value.replace(/\D/g, "").slice(0, 9))}
      placeholder="900123456"
      ayuda="9 números, sin dígito de verificación"
    />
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
      <span className="mb-1.5 block text-sm font-medium text-texto">{etiqueta}</span>
      <input
        id={id}
        {...input}
        className="h-11 w-full rounded-xl border border-borde bg-white px-3.5 text-[15px] shadow-sm outline-none transition placeholder:text-gris-oscuro/70 focus:border-verde focus:ring-4 focus:ring-verde/10 disabled:bg-gris"
      />
      {ayuda && !error && <span className="mt-1 block text-xs text-texto-suave">{ayuda}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-naranja-oscuro">{error}</span>}
    </label>
  );
}

export function AreaTexto({ etiqueta, className = "", ...t }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { etiqueta: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-texto">{etiqueta}</span>
      <textarea
        id={id}
        {...t}
        className="min-h-20 w-full rounded-xl border border-borde bg-white px-3.5 py-2.5 text-[15px] shadow-sm outline-none transition placeholder:text-gris-oscuro/70 focus:border-verde focus:ring-4 focus:ring-verde/10"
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
      <span className="mb-1.5 block text-sm font-medium text-texto">{etiqueta}</span>
      <select
        id={id}
        {...s}
        className="h-11 w-full rounded-xl border border-borde bg-white px-3 text-[15px] shadow-sm outline-none transition focus:border-verde focus:ring-4 focus:ring-verde/10"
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
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${activo ? "bg-verde" : "bg-borde"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${activo ? "left-[22px]" : "left-0.5"}`} />
      </span>
      <span>
        <span className="block text-sm font-medium">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-texto-suave">{ayuda}</span>}
      </span>
    </button>
  );
}

/** Barra de avance de 0 a 100. */
export function Barra({ valor, color = "bg-verde", alto = "h-2", fondo = "bg-gris" }: { valor: number; color?: string; alto?: string; fondo?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-full ${fondo} ${alto}`} role="progressbar" aria-valuenow={Math.round(valor)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${color}`} style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
    </div>
  );
}

export function Insignia({ children, color = "bg-gris text-texto-suave" }: { children: ReactNode; color?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${color}`}>{children}</span>;
}

export function Avatar({ nombre, tamano = 40, color = "bg-navy" }: { nombre: string; tamano?: number; color?: string }) {
  const ini = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-titulo font-bold tracking-tight text-white ${color}`} style={{ width: tamano, height: tamano, fontSize: tamano * 0.38 }}>
      {ini}
    </span>
  );
}

export function Vacio({ icono, titulo, texto, accion, pose = "libro" }: { icono: ReactNode; titulo: string; texto: string; accion?: ReactNode; pose?: Pose }) {
  return (
    <Tarjeta className="flex flex-col items-center px-6 py-12 text-center">
      <div className="relative mb-4">
        <Mascota pose={pose} alto={124} />
        <span className="absolute -right-3 bottom-1 flex size-9 items-center justify-center rounded-xl border-2 border-white bg-verde-suave text-verde [&>svg]:size-[18px]">{icono}</span>
      </div>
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-oscuro/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onMouseDown={(e) => e.stopPropagation()}
        className={`aparecer max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-flotante sm:rounded-2xl ${ancho}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-xl">{titulo}</h2>
          <button onClick={onCerrar} className="rounded-lg p-1.5 text-gris-oscuro hover:bg-gris hover:text-texto" aria-label="Cerrar">
            <X size={20} />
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
    <Tarjeta className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-snug font-medium text-texto-suave">{etiqueta}</p>
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl [&>svg]:size-[18px] ${fondo} ${color}`}>{icono}</div>
      </div>
      <p className="mt-2 font-titulo text-[28px] leading-none font-bold tracking-tight">{valor}</p>
    </Tarjeta>
  );
}
