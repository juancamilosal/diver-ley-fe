"use client";

import { Check, GripVertical, X } from "lucide-react";
import { useState, type DragEvent, type ReactNode } from "react";
import { ESPACIO, type Clave, type PreguntaVisible, type Respuesta } from "@/lib/preguntas";

type Marca = "neutro" | "elegida" | "bien" | "mal" | "faltaba";

const colores: Record<Marca, { clase: string; sombra: string }> = {
  neutro: { clase: "border-borde bg-white text-texto", sombra: "var(--color-borde)" },
  elegida: { clase: "border-verde bg-verde-suave text-verde-oscuro", sombra: "var(--color-verde)" },
  bien: { clase: "border-verde bg-verde-suave text-verde-oscuro", sombra: "var(--color-verde)" },
  mal: { clase: "border-naranja bg-naranja-suave text-naranja-oscuro", sombra: "var(--color-naranja)" },
  faltaba: { clase: "border-dashed border-verde bg-white text-verde-oscuro", sombra: "var(--color-borde)" },
};

/**
 * Muestra una pregunta de cualquier tipo y recoge la respuesta. Lo usan las lecciones, las
 * evaluaciones, la revisión y las demostraciones de la página de inicio.
 *
 * Todo se puede responder tocando (sirve en celular y con teclado); las fichas además se
 * arrastran con el ratón. Con `clave` y `revisada` pinta qué quedó bien y qué mal.
 */
export function Respondedor({
  pregunta: p,
  valor,
  onCambio,
  clave = null,
  revisada = false,
  compacto = false,
}: {
  pregunta: PreguntaVisible;
  valor: Respuesta;
  onCambio?: (r: Respuesta) => void;
  clave?: Clave | null;
  revisada?: boolean;
  compacto?: boolean;
}) {
  const fijo = revisada || !onCambio;
  const cambiar = (r: Respuesta) => !fijo && onCambio?.(r);
  const titulo = compacto ? "font-titulo text-[17px] leading-snug font-bold" : "font-titulo text-2xl leading-snug font-bold md:text-[28px]";
  const ver = revisada && clave;

  // Fichas (arrastrar y emparejar): espacio que recibe la próxima ficha y ficha que se está arrastrando.
  const [activo, setActivo] = useState<number | null>(null);
  const [arrastrada, setArrastrada] = useState<number | null>(null);
  // Clasificar: elemento elegido, a la espera de que se toque su grupo.
  const [armado, setArmado] = useState<number | null>(null);

  const colocar = (espacio: number, ficha: number) => {
    const n = valor.map((v) => (v === ficha ? -1 : v));
    n[espacio] = ficha;
    cambiar(n);
    setActivo(null);
  };
  const quitar = (espacio: number) => cambiar(valor.map((v, i) => (i === espacio ? -1 : v)));
  const tocarFicha = (ficha: number) => {
    const destino = activo !== null && valor[activo] === -1 ? activo : valor.indexOf(-1);
    if (destino >= 0) colocar(destino, ficha);
  };
  const soltar = (espacio: number) => (e: DragEvent) => {
    e.preventDefault();
    if (arrastrada !== null && !fijo) colocar(espacio, arrastrada);
    setArrastrada(null);
  };
  const permitir = (e: DragEvent) => !fijo && e.preventDefault();

  const ficha = (i: number, texto: string, extra = "") => (
    <button
      key={i}
      type="button"
      disabled={fijo}
      draggable={!fijo}
      onDragStart={() => setArrastrada(i)}
      onDragEnd={() => setArrastrada(null)}
      onClick={() => tocarFicha(i)}
      className={`boton-relieve inline-flex items-center gap-1 rounded-xl border border-borde bg-white font-bold ${compacto ? "px-2.5 py-1.5 text-[13px]" : "px-4 py-2.5 text-[17px]"} ${fijo ? "" : "cursor-grab active:cursor-grabbing"} ${extra}`}
      style={{ ["--sombra" as string]: "var(--color-borde)" }}
    >
      {!compacto && <GripVertical size={15} className="-ml-1.5 text-gris-oscuro/60" />}
      {texto}
    </button>
  );

  const banco = (textos: string[]) => {
    const libres = textos.map((_, i) => i).filter((i) => !valor.includes(i));
    return (
      <div className={`flex min-h-12 flex-wrap justify-center gap-2 ${compacto ? "mt-4" : "mt-8"}`}>
        {libres.map((i) => ficha(i, textos[i]))}
        {libres.length === 0 && !fijo && <p className="self-center text-sm text-gris-oscuro">Toca una ficha colocada para devolverla.</p>}
      </div>
    );
  };

  /** Lugar donde cae una ficha. */
  const espacioDe = (n: number, textos: string[], marca: Marca, ancho: string) => {
    const v = valor[n] ?? -1;
    const lleno = v >= 0;
    const esActivo = !fijo && !lleno && (activo === n || (activo === null && valor.indexOf(-1) === n));
    return (
      <button
        type="button"
        disabled={fijo}
        onClick={() => (lleno ? quitar(n) : setActivo(n))}
        onDragOver={permitir}
        onDrop={soltar(n)}
        aria-label={lleno ? `Espacio ${n + 1}: ${textos[v]}. Toca para quitar.` : `Espacio ${n + 1}, vacío`}
        className={`inline-flex items-center justify-center rounded-xl border-2 text-center font-bold transition-colors ${ancho} ${
          lleno ? colores[marca].clase : esActivo ? "border-dashed border-verde bg-verde-suave/60" : "border-dashed border-borde bg-fondo"
        } ${arrastrada !== null && !lleno ? "border-verde" : ""}`}
      >
        {lleno ? textos[v] : "\u00a0"}
      </button>
    );
  };

  // Elegir una, verdadero o falso y selección múltiple.
  if (p.tipo === "opcion" || p.tipo === "vf" || p.tipo === "multiple") {
    const varias = p.tipo === "multiple";
    const marcaDe = (i: number): Marca => {
      const elegida = valor.includes(i);
      if (ver) {
        const correcta = varias ? clave.correctas.includes(i) : clave.correcta === i;
        if (correcta) return elegida || !varias ? "bien" : "faltaba";
        return elegida ? "mal" : "neutro";
      }
      return elegida ? "elegida" : "neutro";
    };
    const tocar = (i: number) => cambiar(varias ? (valor.includes(i) ? valor.filter((v) => v !== i) : [...valor, i]) : [i]);
    return (
      <div>
        <h2 className={titulo}>{p.enunciado}</h2>
        <div className={`${compacto ? "mt-4" : "mt-8"} ${p.tipo === "vf" ? "grid grid-cols-2 gap-3" : compacto ? "space-y-2" : "space-y-3"}`}>
          {p.opciones.map((o, i) => {
            const m = marcaDe(i);
            return (
              <button
                key={i}
                type="button"
                disabled={fijo}
                onClick={() => tocar(i)}
                role={varias ? "checkbox" : undefined}
                aria-checked={varias ? valor.includes(i) : undefined}
                aria-pressed={varias ? undefined : valor.includes(i)}
                className={`boton-relieve flex w-full items-center gap-3 rounded-2xl border px-4 text-left font-bold ${
                  p.tipo === "vf" ? (compacto ? "h-16 justify-center" : "h-28 justify-center text-xl") : compacto ? "min-h-10 py-2 text-[13px]" : "min-h-14 py-3 text-[17px]"
                } ${colores[m].clase}`}
                style={{ ["--sombra" as string]: colores[m].sombra }}
              >
                {p.tipo !== "vf" && (
                  <span
                    className={`flex shrink-0 items-center justify-center border text-sm ${compacto ? "size-5" : "size-7"} ${varias ? "rounded-md" : "rounded-lg"} ${
                      varias && valor.includes(i) ? "border-current bg-current" : "border-current/30 opacity-70"
                    }`}
                  >
                    {varias ? valor.includes(i) && <Check size={compacto ? 12 : 16} strokeWidth={3.5} className="text-white" /> : !compacto && i + 1}
                  </span>
                )}
                {o}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Completar la frase: un espacio y varias palabras.
  if (p.tipo === "completar") {
    const elegida = valor[0] ?? -1;
    const marca: Marca = ver ? (clave.correcta === elegida ? "bien" : "mal") : "elegida";
    return (
      <div>
        <p className={`${titulo} leading-relaxed`}>
          {partes(p.enunciado, () => (
            <span className={`mx-1 inline-block min-w-20 border-b-4 px-2 text-center ${elegida < 0 ? "border-borde text-transparent" : marca === "mal" ? "border-naranja text-naranja" : "border-verde text-verde"}`}>
              {elegida < 0 ? "____" : p.opciones[elegida]}
            </span>
          ))}
        </p>
        <div className={`flex flex-wrap justify-center gap-2.5 ${compacto ? "mt-4" : "mt-8"}`}>
          {p.opciones.map((o, i) => (
            <button
              key={i}
              type="button"
              disabled={fijo}
              onClick={() => cambiar(elegida === i ? [] : [i])}
              aria-pressed={elegida === i}
              className={`boton-relieve rounded-xl border border-borde font-bold ${compacto ? "px-3 py-1.5 text-[13px]" : "px-5 py-3 text-lg"} ${elegida === i ? "bg-gris text-gris-oscuro" : "bg-white"}`}
              style={{ ["--sombra" as string]: "var(--color-borde)" }}
            >
              {o}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Arrastrar a los espacios: varias palabras, cada una a su lugar en la frase.
  if (p.tipo === "arrastrar") {
    return (
      <div>
        <p className={`${titulo} ${compacto ? "leading-[2.2]" : "leading-[2.4]"}`}>
          {partes(p.enunciado, (n) => {
            const bien = ver && p.opciones[valor[n]] === p.opciones[clave.correctas[n]];
            return espacioDe(n, p.opciones, ver ? (bien ? "bien" : "mal") : "elegida", compacto ? "mx-1 min-h-8 min-w-16 px-2 align-middle text-[13px]" : "mx-1.5 min-h-12 min-w-28 px-3 align-middle text-[19px]");
          })}
        </p>
        {banco(p.opciones)}
      </div>
    );
  }

  // Ordenar pasos: se tocan en orden.
  if (p.tipo === "ordenar") {
    return (
      <div>
        <h2 className={titulo}>{p.enunciado}</h2>
        <ol className={`space-y-2 rounded-2xl border border-dashed border-borde p-2.5 ${compacto ? "mt-4 min-h-24" : "mt-8 min-h-40"}`}>
          {valor.length === 0 && <li className={`text-center text-sm text-gris-oscuro ${compacto ? "py-7" : "py-12"}`}>Toca los pasos en el orden correcto</li>}
          {valor.map((i, n) => {
            const m: Marca = ver ? (p.opciones[i] === p.opciones[clave.correctas[n]] ? "bien" : "mal") : "elegida";
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={fijo}
                  onClick={() => cambiar(valor.filter((x) => x !== i))}
                  className={`flex w-full items-center gap-3 rounded-xl border text-left font-bold ${compacto ? "px-2.5 py-1.5 text-[13px]" : "px-4 py-3"} ${colores[m].clase}`}
                >
                  <span className={`flex shrink-0 items-center justify-center rounded-full text-white ${compacto ? "size-5 text-[11px]" : "size-7 text-sm"} ${m === "mal" ? "bg-naranja" : "bg-verde"}`}>{n + 1}</span>
                  {p.opciones[i]}
                </button>
              </li>
            );
          })}
        </ol>
        <div className={`space-y-2 ${compacto ? "mt-3" : "mt-4"}`}>
          {p.opciones.map((o, i) =>
            valor.includes(i) ? null : (
              <button
                key={i}
                type="button"
                disabled={fijo}
                onClick={() => cambiar([...valor, i])}
                className={`boton-relieve w-full rounded-xl border border-borde bg-white text-left font-bold ${compacto ? "px-2.5 py-1.5 text-[13px]" : "px-4 py-3"}`}
                style={{ ["--sombra" as string]: "var(--color-borde)" }}
              >
                {o}
              </button>
            ),
          )}
        </div>
      </div>
    );
  }

  // Relacionar parejas: cada concepto recibe la ficha de su pareja.
  if (p.tipo === "emparejar") {
    return (
      <div>
        <h2 className={titulo}>{p.enunciado}</h2>
        <ul className={`space-y-2.5 ${compacto ? "mt-4" : "mt-8"}`}>
          {p.opciones.map((o, i) => {
            const bien = ver && p.grupos[valor[i]] === p.grupos[clave.correctas[i]];
            return (
              <li key={i} className="grid grid-cols-[1fr_1.3fr] items-stretch gap-2">
                <span className={`flex items-center rounded-xl border border-borde bg-fondo font-bold ${compacto ? "px-2.5 py-1.5 text-[13px]" : "px-4 py-2.5"}`}>{o}</span>
                {espacioDe(i, p.grupos, ver ? (bien ? "bien" : "mal") : "elegida", compacto ? "min-h-9 px-2 text-[13px]" : "min-h-12 px-3")}
              </li>
            );
          })}
        </ul>
        {banco(p.grupos)}
      </div>
    );
  }

  // Clasificar en grupos: se toca un elemento y luego su grupo, o se arrastra.
  const sinGrupo = p.opciones.map((_, i) => i).filter((i) => (valor[i] ?? -1) < 0);
  const asignar = (item: number, grupo: number) => {
    cambiar(p.opciones.map((_, i) => (i === item ? grupo : (valor[i] ?? -1))));
    setArmado(null);
  };
  return (
    <div>
      <h2 className={titulo}>{p.enunciado}</h2>
      <div className={`flex min-h-12 flex-wrap justify-center gap-2 ${compacto ? "mt-4" : "mt-6"}`}>
        {sinGrupo.map((i) => (
          <button
            key={i}
            type="button"
            disabled={fijo}
            draggable={!fijo}
            onDragStart={() => setArrastrada(i)}
            onDragEnd={() => setArrastrada(null)}
            onClick={() => setArmado(armado === i ? null : i)}
            aria-pressed={armado === i}
            className={`boton-relieve inline-flex items-center gap-1 rounded-xl border font-bold ${compacto ? "px-2.5 py-1.5 text-[13px]" : "px-4 py-2.5 text-[17px]"} ${
              armado === i ? "border-verde bg-verde-suave text-verde-oscuro" : "border-borde bg-white"
            } ${fijo ? "" : "cursor-grab active:cursor-grabbing"}`}
            style={{ ["--sombra" as string]: armado === i ? "var(--color-verde)" : "var(--color-borde)" }}
          >
            {!compacto && <GripVertical size={15} className="-ml-1.5 text-gris-oscuro/60" />}
            {p.opciones[i]}
          </button>
        ))}
        {sinGrupo.length === 0 && !fijo && <p className="self-center text-sm text-gris-oscuro">Toca un elemento para sacarlo de su grupo.</p>}
      </div>
      <div className={`grid gap-2.5 ${compacto ? "mt-3" : "mt-5"} ${p.grupos.length > 2 && !compacto ? "sm:grid-cols-3" : "grid-cols-2"} ${p.grupos.length === 4 ? "sm:grid-cols-4" : ""}`}>
        {p.grupos.map((g, n) => {
          const dentro = p.opciones.map((_, i) => i).filter((i) => valor[i] === n);
          const espera = !fijo && (armado !== null || arrastrada !== null);
          return (
            <div
              key={n}
              onDragOver={permitir}
              onDrop={(e) => {
                e.preventDefault();
                if (arrastrada !== null && !fijo) asignar(arrastrada, n);
                setArrastrada(null);
              }}
              className={`flex flex-col rounded-2xl border-2 border-dashed transition-colors ${espera ? "border-verde bg-verde-suave/50" : "border-borde bg-fondo"} ${compacto ? "min-h-24 p-2" : "min-h-36 p-3"}`}
            >
              <button
                type="button"
                disabled={fijo || armado === null}
                onClick={() => armado !== null && asignar(armado, n)}
                className={`mb-2 w-full rounded-lg text-center font-titulo font-bold ${compacto ? "text-xs" : "text-sm"} ${armado !== null && !fijo ? "bg-verde py-1.5 text-white" : "text-texto-suave"}`}
              >
                {g}
              </button>
              <div className="flex flex-1 flex-col gap-1.5">
                {dentro.map((i) => {
                  const m: Marca = ver ? (clave.correctas[i] === n ? "bien" : "mal") : "elegida";
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={fijo}
                      onClick={() => asignar(i, -1)}
                      aria-label={`${p.opciones[i]}, en ${g}. Toca para sacarlo.`}
                      className={`flex items-center justify-between gap-1 rounded-lg border text-left font-bold ${compacto ? "px-2 py-1 text-xs" : "px-3 py-2 text-[15px]"} ${colores[m].clase}`}
                    >
                      {p.opciones[i]}
                      {ver ? m === "bien" ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} /> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Parte el enunciado en sus espacios (___) y pone en cada uno lo que devuelva `hueco`. */
function partes(enunciado: string, hueco: (n: number) => ReactNode) {
  const trozos = enunciado.split(ESPACIO);
  return trozos.map((t, i) => (
    <span key={i}>
      {t}
      {i < trozos.length - 1 && hueco(i)}
    </span>
  ));
}
