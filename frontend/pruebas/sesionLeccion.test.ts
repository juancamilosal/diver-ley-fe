// Pruebas de la lógica de la lección: node --test (Node 22.6+ quita los tipos).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pregunta } from "../src/lib/api.ts";
import { actual, avance, esCorrecta, nuevaSesion, ordenDe, precision, responder, siguiente, terminada, xp } from "../src/lib/sesionLeccion.ts";

const p = (id: string, extra: Partial<Pregunta> = {}): Pregunta => ({
  id,
  tipo: "opcion",
  enunciado: id,
  opciones: ["a", "b", "c"],
  correcta: 0,
  explicacion: "",
  fuente: "",
  ...extra,
});

test("sin errores da el XP completo", () => {
  let s = nuevaSesion([p("1"), p("2"), p("3"), p("4"), p("5")]);
  while (!terminada(s)) s = siguiente(responder(s, { tipo: "opcion", indice: 0 }).estado);
  assert.equal(xp(s), 20);
  assert.equal(precision(s), 100);
  assert.equal(avance(s), 1);
});

test("la fallada vuelve al final y no cuenta como acierto al primer intento", () => {
  let s = nuevaSesion([p("1"), p("2")]);
  let r = responder(s, { tipo: "opcion", indice: 2 });
  assert.equal(r.correcta, false);
  s = siguiente(r.estado);
  s = siguiente(responder(s, { tipo: "opcion", indice: 0 }).estado);
  assert.equal(terminada(s), false);
  assert.equal(actual(s).id, "1");
  r = responder(s, { tipo: "opcion", indice: 0 });
  s = siguiente(r.estado);
  assert.equal(terminada(s), true);
  assert.equal(s.aciertosPrimeraVez, 1);
  assert.equal(xp(s), 7); // 5 + 2, sin el bono
  assert.equal(precision(s), 50);
});

test("ordenar: correcto solo en el orden original; nunca se muestra ya ordenado", () => {
  const q = p("o", { tipo: "ordenar", opciones: ["x", "y", "z"], correcta: -1 });
  assert.equal(esCorrecta(q, { tipo: "orden", indices: [0, 1, 2] }), true);
  assert.equal(esCorrecta(q, { tipo: "orden", indices: [1, 0, 2] }), false);
  assert.equal(esCorrecta(q, { tipo: "orden", indices: [0, 1] }), false);
  for (let i = 0; i < 50; i++) assert.notDeepEqual(ordenDe(q), [0, 1, 2]);
});

test("verdadero o falso no se revuelve", () => {
  const q = p("v", { tipo: "vf", opciones: ["Verdadero", "Falso"], correcta: 1 });
  assert.deepEqual(ordenDe(q), [0, 1]);
});
