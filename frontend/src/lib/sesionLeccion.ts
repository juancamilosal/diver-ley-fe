// Una lección en curso, como en la app móvil (lib/logica/sesion_leccion.dart):
// las preguntas falladas vuelven al final de la fila hasta que se responden
// bien, y el XP depende de los aciertos al primer intento.

import type { Pregunta } from "./api";

/** El índice elegido o, en "ordenar", los índices de los pasos en el orden en que se tocaron. */
export type Respuesta = { tipo: "opcion"; indice: number } | { tipo: "orden"; indices: number[] };

export function esCorrecta(p: Pregunta, r: Respuesta): boolean {
  if (r.tipo === "opcion") return r.indice === p.correcta;
  return r.indices.length === p.opciones.length && r.indices.every((v, i) => v === i);
}

export function revolver<T>(lista: T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** Orden en que se muestran las opciones: verdadero o falso no se revuelve, y un "ordenar" nunca sale ya ordenado. */
export function ordenDe(p: Pregunta, azar: () => number = Math.random): number[] {
  const orden = p.opciones.map((_, i) => i);
  if (p.tipo === "vf") return orden;
  let r = revolver(orden, azar);
  if (p.tipo === "ordenar" && r.length > 1) {
    while (r.every((v, i) => v === i)) r = revolver(orden, azar);
  }
  return r;
}

export function respuestaCorrecta(p: Pregunta): string {
  return p.tipo === "ordenar" ? p.opciones.join(" → ") : p.opciones[p.correcta];
}

export interface EstadoSesion {
  cola: Pregunta[];
  indice: number;
  resueltas: number;
  falladas: string[];
  aciertosPrimeraVez: number;
  ordenes: Record<string, number[]>;
  total: number;
}

const clave = (p: Pregunta, i: number) => p.id ?? `p${i}`;

export function nuevaSesion(preguntas: Pregunta[], azar: () => number = Math.random): EstadoSesion {
  const conId = preguntas.map((p, i) => ({ ...p, id: clave(p, i) }));
  return {
    cola: conId,
    indice: 0,
    resueltas: 0,
    falladas: [],
    aciertosPrimeraVez: 0,
    ordenes: Object.fromEntries(conId.map((p) => [p.id!, ordenDe(p, azar)])),
    total: conId.length,
  };
}

export const actual = (s: EstadoSesion) => s.cola[s.indice];
export const terminada = (s: EstadoSesion) => s.indice >= s.cola.length;
/** Avance de 0 a 1: preguntas ya respondidas bien. */
export const avance = (s: EstadoSesion) => (s.total ? s.resueltas / s.total : 0);
export const sinErrores = (s: EstadoSesion) => s.falladas.length === 0;
export const precision = (s: EstadoSesion) => Math.round((s.aciertosPrimeraVez * 100) / s.total);
/** 5 por terminar, 2 por cada acierto al primer intento y 5 más sin errores (lo mismo que calcula el servidor). */
export const xp = (s: EstadoSesion) => 5 + s.aciertosPrimeraVez * 2 + (sinErrores(s) ? 5 : 0);

/** Registra la respuesta de la pregunta actual. */
export function responder(s: EstadoSesion, r: Respuesta): { estado: EstadoSesion; correcta: boolean } {
  const p = actual(s);
  const ok = esCorrecta(p, r);
  if (ok) {
    return {
      correcta: true,
      estado: { ...s, resueltas: s.resueltas + 1, aciertosPrimeraVez: s.aciertosPrimeraVez + (s.falladas.includes(p.id!) ? 0 : 1) },
    };
  }
  return {
    correcta: false,
    estado: { ...s, falladas: s.falladas.includes(p.id!) ? s.falladas : [...s.falladas, p.id!], cola: [...s.cola, p] },
  };
}

export const siguiente = (s: EstadoSesion): EstadoSesion => ({ ...s, indice: s.indice + 1 });
