// Prévia do repasse às instituições. Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { preverRepasse } from "../src/lib/repasse.ts";

const v = (curso_id, valor, prova_unica = false) => ({ instituicao_id: "i", curso_id, prova_unica, valor });
const valores = [v("f", 240), v("m", 240), v("mf", 300), v("t", 300), v("mf", 380, true)];
const cursos = (q) => [["f", "Fundamental"], ["m", "Médio"], ["mf", "Médio e fundamental"], ["t", "Técnico"], ["g", "Graduação"]].map(([id, nome]) => ({ id, nome, quantidade: q[id] ?? 0 }));
const prever = (q, prova = false, inst = "i") => preverRepasse(valores, inst, prova, cursos(q));

test("um curso paga o valor dele, conforme a modalidade", () => {
  assert.deepEqual(prever({ m: 1 }), { total: 240, semValor: 0 });
  assert.deepEqual(prever({ mf: 1 }, true), { total: 380, semValor: 0 });
});
test("Fundamental e Médio separados pagam o valor de Médio e fundamental", () => {
  assert.deepEqual(prever({ f: 1, m: 1 }), { total: 300, semValor: 0 });
  assert.deepEqual(prever({ f: 1, m: 2, t: 1 }), { total: 840, semValor: 0 });
});
test("curso ou instituição sem valor definido é avisado, não vira zero", () => {
  assert.deepEqual(prever({ g: 1, m: 1 }), { total: 240, semValor: 1 });
  assert.deepEqual(prever({ m: 1 }, false, "outra"), { total: 0, semValor: 1 });
});
