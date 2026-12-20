// Pruebas de los tipos de pregunta: deben calificar igual que el servidor
// (backend/internal/juego/juego_test.go).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  acierta,
  ajustarClave,
  completa,
  plantillaDe,
  presentar,
  respuestaCorrecta,
  respuestaVacia,
  tipos,
  type PreguntaConClave,
} from "../src/lib/preguntas.ts";

const q = (extra: Partial<PreguntaConClave>): PreguntaConClave => ({
  tipo: "opcion",
  enunciado: "x",
  opciones: [],
  grupos: [],
  correcta: -1,
  correctas: [],
  ...extra,
});

const multiple = q({ tipo: "multiple", opciones: ["a", "b", "c"], correctas: [0, 2] });
const ordenar = q({ tipo: "ordenar", opciones: ["uno", "dos", "tres"], correctas: [0, 1, 2] });
const arrastrar = q({ tipo: "arrastrar", enunciado: "___ y ___", opciones: ["a", "b", "a"], correctas: [0, 1] });
const emparejar = q({ tipo: "emparejar", opciones: ["a", "b"], grupos: ["A", "B"], correctas: [0, 1] });
const clasificar = q({ tipo: "clasificar", opciones: ["a", "b", "c"], grupos: ["X", "Y"], correctas: [0, 1, 0] });
const todas = [q({ opciones: ["a", "b", "c"], correcta: 0 }), multiple, ordenar, arrastrar, emparejar, clasificar];

test("cada tipo acierta solo con su respuesta", () => {
  const casos: [PreguntaConClave, number[], boolean][] = [
    [multiple, [2, 0], true],
    [multiple, [0], false],
    [multiple, [0, 1, 2], false],
    [multiple, [], false],
    [ordenar, [0, 1, 2], true],
    [ordenar, [1, 0, 2], false],
    [ordenar, [0, 1], false],
    [ordenar, [0, 1, 7], false],
    [arrastrar, [0, 1], true],
    [arrastrar, [2, 1], true], // la otra ficha con el mismo texto también vale
    [arrastrar, [1, 0], false],
    [arrastrar, [-1, 1], false],
    [emparejar, [0, 1], true],
    [emparejar, [1, 0], false],
    [clasificar, [0, 1, 0], true],
    [clasificar, [0, 0, 0], false],
    [q({ opciones: ["a", "b"], correcta: 1 }), [1], true],
    [q({ tipo: "vf", opciones: ["Verdadero", "Falso"], correcta: 1 }), [0], false],
  ];
  for (const [p, r, esperado] of casos) assert.equal(acierta(p, r), esperado, `${p.tipo} con ${JSON.stringify(r)}`);
});

// La respuesta correcta dicha con textos, sin depender del orden en que se muestre.
function claveEnTextos(p: PreguntaConClave): string {
  switch (p.tipo) {
    case "multiple":
      return p.correctas.map((c) => p.opciones[c]).sort().join(",");
    case "ordenar":
    case "arrastrar":
      return p.correctas.map((c) => p.opciones[c]).join(",");
    case "emparejar":
    case "clasificar":
      return p.correctas.map((c, i) => `${p.opciones[i]}=${p.grupos[c]}`).sort().join(",");
    default:
      return p.opciones[p.correcta];
  }
}

test("al presentar se revuelve, pero la respuesta correcta sigue siendo la misma", () => {
  for (const p of todas) {
    for (let i = 0; i < 30; i++) {
      const v = presentar(p);
      assert.equal(claveEnTextos(v), claveEnTextos(p), p.tipo);
      assert.deepEqual(p.opciones.toSorted(), v.opciones.toSorted());
      assert.equal(respuestaCorrecta(v).length > 0, true);
    }
  }
});

test("ordenar nunca sale ya ordenada y verdadero o falso no se revuelve", () => {
  for (let i = 0; i < 50; i++) assert.notDeepEqual(presentar(ordenar).opciones, ["uno", "dos", "tres"]);
  const vf = q({ tipo: "vf", opciones: ["Verdadero", "Falso"], correcta: 1 });
  for (let i = 0; i < 20; i++) assert.deepEqual(presentar(vf).opciones, ["Verdadero", "Falso"]);
});

test("una respuesta está completa cuando no queda nada sin llenar", () => {
  assert.deepEqual(respuestaVacia(arrastrar), [-1, -1]);
  assert.deepEqual(respuestaVacia(clasificar), [-1, -1, -1]);
  assert.equal(completa(arrastrar, [0, -1]), false);
  assert.equal(completa(arrastrar, [0, 1]), true);
  assert.equal(completa(clasificar, [0, 1, 1]), true);
  assert.equal(completa(emparejar, [0, -1]), false);
  assert.equal(completa(multiple, []), false);
  assert.equal(completa(multiple, [1]), true);
  assert.equal(completa(ordenar, [2, 1]), false);
});

test("las plantillas del editor tienen una clave coherente", () => {
  for (const { tipo } of tipos) {
    const p = ajustarClave(plantillaDe(tipo));
    assert.equal(p.tipo, tipo);
    if (tipo === "emparejar") assert.equal(p.grupos.length, p.opciones.length);
    if (tipo === "clasificar") assert.equal(p.correctas.length, p.opciones.length);
  }
  // Al escribir un espacio nuevo en "arrastrar" aparece su lugar en la clave.
  const a = ajustarClave(q({ tipo: "arrastrar", enunciado: "___ con ___ y ___", opciones: ["a", "b"], correctas: [1] }));
  assert.deepEqual(a.correctas, [1, -1, -1]);
});
