// Pruebas de la lógica de la lección: node --test (Node 22.6+ quita los tipos).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pregunta } from "../src/lib/api.ts";
import { actual, avance, nuevaSesion, precision, responder, siguiente, terminada, xp } from "../src/lib/sesionLeccion.ts";

const p = (id: string): Pregunta => ({
  id,
  tipo: "opcion",
  enunciado: id,
  opciones: ["a", "b", "c"],
  grupos: [],
  correcta: 0,
  correctas: [],
  explicacion: "",
  fuente: "",
});

// La opción correcta ("a") cambia de lugar al revolver: se busca por el texto.
const bien = (q: Pregunta) => [q.opciones.indexOf("a")];
const mal = (q: Pregunta) => [q.opciones.indexOf("b")];

test("sin errores da el XP completo", () => {
  let s = nuevaSesion([p("1"), p("2"), p("3"), p("4"), p("5")]);
  while (!terminada(s)) s = siguiente(responder(s, bien(actual(s))).estado);
  assert.equal(xp(s), 20);
  assert.equal(precision(s), 100);
  assert.equal(avance(s), 1);
});

test("la fallada vuelve al final y no cuenta como acierto al primer intento", () => {
  let s = nuevaSesion([p("1"), p("2")]);
  let r = responder(s, mal(actual(s)));
  assert.equal(r.correcta, false);
  s = siguiente(r.estado);
  s = siguiente(responder(s, bien(actual(s))).estado);
  assert.equal(terminada(s), false);
  assert.equal(actual(s).id, "1");
  r = responder(s, bien(actual(s)));
  s = siguiente(r.estado);
  assert.equal(terminada(s), true);
  assert.equal(s.aciertosPrimeraVez, 1);
  assert.equal(xp(s), 7); // 5 + 2, sin el bono
  assert.equal(precision(s), 50);
});
