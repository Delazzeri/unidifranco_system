// Prazos automáticos do curso com acesso à plataforma (+3 e +6 meses da liberação do login). Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { prazosDaLiberacao, somarMeses } from "../src/lib/prazos.ts";

test("exemplo pedido: liberação 05/03/2027 → 05/06/2027 e 05/09/2027", () => {
  assert.deepEqual(prazosDaLiberacao("2027-03-05"), { min: "2027-06-05", max: "2027-09-05" });
});

test("virada do ano e fim de mês", () => {
  assert.equal(somarMeses("2026-11-15", 3), "2027-02-15");
  assert.equal(somarMeses("2026-10-20", 6), "2027-04-20");
  assert.equal(somarMeses("2027-03-31", 3), "2027-06-30");
  assert.equal(somarMeses("2027-08-31", 6), "2028-02-29");
  assert.equal(somarMeses("2026-08-31", 6), "2027-02-28");
});

test("sem liberação, sem prazos", () => {
  assert.deepEqual(prazosDaLiberacao(""), { min: "", max: "" });
  assert.deepEqual(prazosDaLiberacao(null), { min: "", max: "" });
});
