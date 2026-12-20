// Una lección en curso, como en la app móvil (lib/logica/sesion_leccion.dart):
// las preguntas falladas vuelven al final de la fila hasta que se responden
// bien, y el XP depende de los aciertos al primer intento.

import type { Pregunta } from "./api.ts";
import { acierta, presentar, type Respuesta } from "./preguntas.ts";

export interface EstadoSesion {
  /** Las preguntas ya revueltas, como se muestran. */
  cola: Pregunta[];
  indice: number;
  resueltas: number;
  falladas: string[];
  aciertosPrimeraVez: number;
  total: number;
}

const clave = (p: Pregunta, i: number) => p.id ?? `p${i}`;

export function nuevaSesion(preguntas: Pregunta[], azar: () => number = Math.random): EstadoSesion {
  return {
    cola: preguntas.map((p, i) => presentar({ ...p, id: clave(p, i) }, azar)),
    indice: 0,
    resueltas: 0,
    falladas: [],
    aciertosPrimeraVez: 0,
    total: preguntas.length,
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
export function responder(s: EstadoSesion, r: Respuesta, azar: () => number = Math.random): { estado: EstadoSesion; correcta: boolean } {
  const p = actual(s);
  if (acierta(p, r)) {
    return {
      correcta: true,
      estado: { ...s, resueltas: s.resueltas + 1, aciertosPrimeraVez: s.aciertosPrimeraVez + (s.falladas.includes(p.id!) ? 0 : 1) },
    };
  }
  // La fallada vuelve al final, revuelta otra vez.
  return {
    correcta: false,
    estado: { ...s, falladas: s.falladas.includes(p.id!) ? s.falladas : [...s.falladas, p.id!], cola: [...s.cola, presentar(p, azar)] },
  };
}

export const siguiente = (s: EstadoSesion): EstadoSesion => ({ ...s, indice: s.indice + 1 });
