// Contas e avaliação das métricas do Financeiro, com números fictícios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcular } from "../src/lib/metricas.ts";

const base = {
  alunos_novos: 10, sem_pagamento: 0, aquisicao: 1000, recebido_novos: 5000, a_receber_novos: 2000, cartao_sem_taxa: 0,
  leads: 20, leads_matriculados: 3, origens: [], meses: [{ mes: "2027-01", entrou: 6000, saiu: 4000 }, { mes: "2027-02", entrou: 4000, saiu: 5000 }],
};

test("custo, rendimento, matrículas e sobra", () => {
  const r = calcular(base);
  assert.deepEqual([r.cac, r.ltv, r.aReceber, r.retorno, r.conversao, r.sobra, r.margem], [100, 500, 200, 5, 15, 1000, 10]);
  assert.deepEqual([r.nivelRetorno, r.nivelConversao, r.nivelSobra], ["bom", "medio", "medio"]);
});

test("limites de bom, médio e ruim", () => {
  const n = (x) => calcular({ ...base, ...x });
  assert.equal(n({ aquisicao: 5000 }).nivelRetorno, "medio");
  assert.equal(n({ aquisicao: 5001 }).nivelRetorno, "ruim");
  assert.equal(n({ leads_matriculados: 4 }).nivelConversao, "bom");
  assert.equal(n({ leads_matriculados: 1 }).nivelConversao, "ruim");
  assert.equal(n({ meses: [{ mes: "2027-01", entrou: 100, saiu: 101 }] }).nivelSobra, "ruim");
  assert.equal(n({ meses: [{ mes: "2027-01", entrou: 0, saiu: 50 }] }).nivelSobra, "ruim");
});

test("sem dados ou com poucos: não avalia nem divide por zero", () => {
  const r = calcular({ ...base, alunos_novos: 0, aquisicao: 0, recebido_novos: 0, a_receber_novos: 0, leads: 0, leads_matriculados: 0, meses: [{ mes: "2027-01", entrou: 0, saiu: 0 }] });
  assert.deepEqual([r.cac, r.ltv, r.retorno, r.conversao, r.margem], [null, null, null, null, null]);
  assert.deepEqual([r.nivelRetorno, r.nivelConversao, r.nivelSobra], ["cedo", "cedo", "cedo"]);
  assert.equal(calcular({ ...base, aquisicao: 0 }).cac, null); // sem despesa lançada, não é "de graça"
  assert.equal(calcular({ ...base, alunos_novos: 4 }).nivelRetorno, "cedo");
});
