// Contas e avaliação das métricas do Financeiro, com números fictícios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcular, comoMudar } from "../src/lib/metricas.ts";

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

test("o que falta para mudar de situação", () => {
  const limpo = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.replace(/\u00a0/g, " ")]));
  const c = (x) => { const o = comoMudar({ ...base, ...x }); return { cac: limpo(o.cac), ltv: limpo(o.ltv), leads: limpo(o.leads), sobra: limpo(o.sobra) }; };
  const bom = c({});
  assert.match(bom.cac.bom, /É onde está hoje/);
  assert.equal(bom.cac.medio, "Fica médio se cada aluno passar a custar mais de R$ 167. Hoje custa R$ 100.");
  assert.equal(bom.leads.bom, "Para ficar bom: falta 1 matrícula entre os 20 leads do período.");
  assert.equal(bom.leads.ruim, "Fica ruim se menos de 10% se matricularem. Hoje são 15%.");
  assert.equal(bom.sobra.bom, "Para ficar bom: falta entrar mais R$ 1.250 ou gastar R$ 1.000 a menos.");
  assert.equal(bom.sobra.ruim, "Fica ruim se gastar mais R$ 1.000 sem entrar nada novo.");
  const medio = c({ aquisicao: 4000 }); // custa 400, rende 500
  assert.equal(medio.ltv.bom, "Para ficar bom: cada aluno precisa render R$ 1.200. Faltam R$ 700 por aluno.");
  assert.equal(medio.cac.bom, "Para ficar bom: cada aluno pode custar até R$ 166. Hoje custa R$ 400.");
  const cedo = c({ alunos_novos: 3, aquisicao: 0, leads: 9 });
  assert.equal(cedo.cac.bom, "O aluno rende 3 vezes ou mais o que custou. Para avaliar, faltam mais 2 alunos novos e uma despesa de Placas paga.");
  assert.match(cedo.leads.medio, /falta mais 1 lead\.$/);
  // Cumprir o que falta muda mesmo a situação.
  assert.equal(calcular({ ...base, leads_matriculados: 4 }).nivelConversao, "bom");
  assert.equal(calcular({ ...base, meses: [{ mes: "2027-01", entrou: 11250, saiu: 9000 }] }).nivelSobra, "bom");
});
