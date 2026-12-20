// Reglas de los ocho tipos de pregunta: cómo se revuelven al mostrarlas y
// cuándo una respuesta es correcta. Es lo mismo que hace el servidor
// (backend/internal/juego) al calificar las evaluaciones.

export type TipoPregunta = "opcion" | "vf" | "completar" | "ordenar" | "multiple" | "arrastrar" | "emparejar" | "clasificar";

/** Lo que necesita una pregunta para mostrarse; la clave falta mientras se presenta una evaluación. */
export interface PreguntaVisible {
  tipo: TipoPregunta;
  enunciado: string;
  opciones: string[];
  /** Parejas (emparejar) o nombres de los grupos (clasificar). */
  grupos: string[];
}

export interface Clave {
  /** Índice de la opción correcta en opcion, vf y completar. */
  correcta: number;
  /**
   * multiple: opciones correctas. ordenar: los pasos en su orden. arrastrar: la palabra de cada
   * espacio. emparejar: la pareja de cada opción. clasificar: el grupo de cada opción.
   */
  correctas: number[];
}

export type PreguntaConClave = PreguntaVisible & Clave;

/** Un índice en opcion, vf y completar; una lista con la forma de `correctas` en los demás. -1 es "sin llenar". */
export type Respuesta = number[];

export const ESPACIO = "___";

export const tipos: { tipo: TipoPregunta; nombre: string; instruccion: string; descripcion: string }[] = [
  { tipo: "opcion", nombre: "Opción única", instruccion: "Elige la respuesta correcta", descripcion: "Varias opciones y una sola correcta." },
  { tipo: "multiple", nombre: "Selección múltiple", instruccion: "Marca todas las correctas", descripcion: "Varias opciones correctas; hay que marcarlas todas." },
  { tipo: "vf", nombre: "Verdadero o falso", instruccion: "¿Verdadero o falso?", descripcion: "Una afirmación para decidir si es cierta." },
  { tipo: "completar", nombre: "Completar la frase", instruccion: "Completa la frase", descripcion: "Una frase con un espacio y varias palabras para elegir." },
  { tipo: "arrastrar", nombre: "Arrastrar a los espacios", instruccion: "Arrastra cada palabra a su espacio", descripcion: "Una frase con varios espacios y un banco de palabras." },
  { tipo: "ordenar", nombre: "Ordenar pasos", instruccion: "Ordena los pasos", descripcion: "Los pasos de un procedimiento, en desorden." },
  { tipo: "emparejar", nombre: "Relacionar parejas", instruccion: "Relaciona cada concepto con su pareja", descripcion: "Conceptos para unir con su definición." },
  { tipo: "clasificar", nombre: "Clasificar en grupos", instruccion: "Lleva cada elemento a su grupo", descripcion: "Elementos para repartir en categorías." },
];

export const infoTipo = (t: TipoPregunta) => tipos.find((x) => x.tipo === t) ?? tipos[0];

export const espacios = (enunciado: string) => enunciado.split(ESPACIO).length - 1;

const iguales = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const enRango = (l: number[], n: number) => l.every((v) => Number.isInteger(v) && v >= 0 && v < n);
const identidad = (n: number) => Array.from({ length: n }, (_, i) => i);

function mismosTextos(textos: string[], r: number[], clave: number[]) {
  if (clave.length === 0 || r.length !== clave.length || !enRango(r, textos.length) || !enRango(clave, textos.length)) return false;
  return clave.every((c, i) => textos[r[i]] === textos[c]);
}

/** Dice si la respuesta coincide con la clave. Ordenar, arrastrar y relacionar comparan los textos. */
export function acierta(p: PreguntaConClave, r: Respuesta): boolean {
  switch (p.tipo) {
    case "opcion":
    case "vf":
    case "completar":
      return r.length === 1 && r[0] === p.correcta;
    case "multiple":
      return iguales([...new Set(r)].sort((a, b) => a - b), p.correctas);
    case "ordenar":
    case "arrastrar":
      return mismosTextos(p.opciones, r, p.correctas);
    case "emparejar":
      return mismosTextos(p.grupos, r, p.correctas);
    case "clasificar":
      return p.correctas.length > 0 && iguales(r, p.correctas);
  }
}

/** Respuesta en blanco: los tipos con espacios empiezan con -1 en cada uno. */
export function respuestaVacia(p: PreguntaVisible): Respuesta {
  if (p.tipo === "arrastrar") return Array(espacios(p.enunciado)).fill(-1);
  if (p.tipo === "emparejar" || p.tipo === "clasificar") return Array(p.opciones.length).fill(-1);
  return [];
}

/** Dice si ya se puede comprobar: no queda nada sin llenar. */
export function completa(p: PreguntaVisible, r: Respuesta): boolean {
  switch (p.tipo) {
    case "opcion":
    case "vf":
    case "completar":
      return r.length === 1;
    case "multiple":
      return r.length >= 1;
    case "ordenar":
      return r.length === p.opciones.length;
    case "arrastrar":
      return r.length === espacios(p.enunciado) && r.every((v) => v >= 0);
    case "emparejar":
    case "clasificar":
      return r.length === p.opciones.length && r.every((v) => v >= 0);
  }
}

export function revolver<T>(lista: T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Devuelve la pregunta como se muestra: con las opciones revueltas y la clave ajustada al nuevo
 * orden. Verdadero o falso no se revuelve y un "ordenar" nunca sale ya ordenado.
 */
export function presentar<P extends PreguntaConClave>(p: P, azar: () => number = Math.random): P {
  const q = { ...p, opciones: [...p.opciones], grupos: [...p.grupos], correctas: [...p.correctas] };
  // nuevo[i] es la posición nueva del texto que estaba en i.
  const mezclar = (textos: string[]) => {
    const orden = revolver(identidad(textos.length), azar);
    const nuevo: number[] = [];
    orden.forEach((viejo, pos) => (nuevo[viejo] = pos));
    return { salida: orden.map((i) => textos[i]), nuevo };
  };
  switch (p.tipo) {
    case "vf":
      break;
    case "opcion":
    case "completar": {
      const m = mezclar(p.opciones);
      q.opciones = m.salida;
      q.correcta = m.nuevo[p.correcta] ?? -1;
      break;
    }
    case "multiple":
    case "arrastrar": {
      const m = mezclar(p.opciones);
      q.opciones = m.salida;
      q.correctas = p.correctas.map((c) => m.nuevo[c]);
      if (p.tipo === "multiple") q.correctas.sort((a, b) => a - b);
      break;
    }
    case "ordenar": {
      const clave = p.correctas.length === p.opciones.length ? p.correctas : identidad(p.opciones.length);
      for (let intento = 0; intento < 8; intento++) {
        const m = mezclar(p.opciones);
        q.opciones = m.salida;
        q.correctas = clave.map((c) => m.nuevo[c]);
        if (!acierta(q, identidad(q.opciones.length))) break;
      }
      break;
    }
    case "emparejar": {
      const clave = p.correctas.length === p.opciones.length ? p.correctas : identidad(p.opciones.length);
      const m = mezclar(p.grupos);
      q.grupos = m.salida;
      q.correctas = clave.map((c) => m.nuevo[c]);
      break;
    }
    case "clasificar": {
      const orden = revolver(identidad(p.opciones.length), azar);
      q.opciones = orden.map((i) => p.opciones[i]);
      q.correctas = orden.map((i) => p.correctas[i]);
      break;
    }
  }
  return q;
}

/** La respuesta correcta dicha con palabras, para mostrarla después de un error. */
export function respuestaCorrecta(p: PreguntaConClave): string {
  switch (p.tipo) {
    case "opcion":
    case "vf":
    case "completar":
      return p.opciones[p.correcta] ?? "";
    case "multiple":
      return p.correctas.map((c) => p.opciones[c]).join(" · ");
    case "ordenar":
      return p.correctas.map((c) => p.opciones[c]).join(" → ");
    case "arrastrar": {
      const partes = p.enunciado.split(ESPACIO);
      return partes.map((t, i) => (i < partes.length - 1 ? `${t}${p.opciones[p.correctas[i]] ?? ESPACIO}` : t)).join("");
    }
    case "emparejar":
      return p.opciones.map((o, i) => `${o} → ${p.grupos[p.correctas[i]] ?? ""}`).join(" · ");
    case "clasificar":
      return p.grupos
        .map((g, n) => `${g}: ${p.opciones.filter((_, i) => p.correctas[i] === n).join(", ") || "—"}`)
        .join(" · ");
  }
}

/** Texto de lo que respondió la persona, para la revisión de una evaluación. */
export function respuestaDada(p: PreguntaVisible, r: Respuesta | null): string {
  if (!r || r.length === 0 || r.every((v) => v < 0)) return "";
  const op = (i: number) => p.opciones[i] ?? "—";
  switch (p.tipo) {
    case "opcion":
    case "vf":
    case "completar":
      return op(r[0]);
    case "multiple":
      return r.map(op).join(" · ");
    case "ordenar":
      return r.map(op).join(" → ");
    case "arrastrar": {
      const partes = p.enunciado.split(ESPACIO);
      return partes.map((t, i) => (i < partes.length - 1 ? `${t}${r[i] >= 0 ? op(r[i]) : ESPACIO}` : t)).join("");
    }
    case "emparejar":
      return p.opciones.map((o, i) => `${o} → ${p.grupos[r[i]] ?? "—"}`).join(" · ");
    case "clasificar":
      return p.grupos.map((g, n) => `${g}: ${p.opciones.filter((_, i) => r[i] === n).join(", ") || "—"}`).join(" · ");
  }
}

/** Pregunta nueva de un tipo, con lo mínimo para empezar a editarla. */
export function plantillaDe(tipo: TipoPregunta): PreguntaConClave {
  const base = { tipo, enunciado: "", grupos: [] as string[], correcta: -1, correctas: [] as number[] };
  switch (tipo) {
    case "vf":
      return { ...base, opciones: ["Verdadero", "Falso"], correcta: 0 };
    case "opcion":
    case "completar":
      return { ...base, opciones: ["", "", ""], correcta: 0 };
    case "multiple":
      return { ...base, opciones: ["", "", "", ""], correctas: [0] };
    case "ordenar":
      return { ...base, opciones: ["", "", ""], correctas: [0, 1, 2] };
    case "arrastrar":
      return { ...base, opciones: ["", "", ""], correctas: [] };
    case "emparejar":
      return { ...base, opciones: ["", "", ""], grupos: ["", "", ""], correctas: [0, 1, 2] };
    case "clasificar":
      return { ...base, opciones: ["", "", "", ""], grupos: ["", ""], correctas: [0, 0, 1, 1] };
  }
}

/** Deja la clave coherente con las opciones después de editar: ordenar y emparejar van en el orden escrito. */
export function ajustarClave<P extends PreguntaConClave>(p: P): P {
  const n = p.opciones.length;
  switch (p.tipo) {
    case "ordenar":
    case "emparejar":
      return { ...p, correcta: -1, correctas: identidad(n), grupos: p.tipo === "emparejar" ? identidad(n).map((i) => p.grupos[i] ?? "") : [] };
    case "multiple":
      return { ...p, correcta: -1, grupos: [], correctas: [...new Set(p.correctas)].filter((c) => c >= 0 && c < n).sort((a, b) => a - b) };
    case "arrastrar": {
      const e = espacios(p.enunciado);
      return { ...p, correcta: -1, grupos: [], correctas: identidad(e).map((i) => (p.correctas[i] >= 0 && p.correctas[i] < n ? p.correctas[i] : -1)) };
    }
    case "clasificar":
      return { ...p, correcta: -1, correctas: identidad(n).map((i) => (p.correctas[i] >= 0 && p.correctas[i] < p.grupos.length ? p.correctas[i] : 0)) };
    default:
      return { ...p, correctas: [], grupos: [], correcta: Math.min(Math.max(p.correcta, 0), Math.max(n - 1, 0)) };
  }
}
