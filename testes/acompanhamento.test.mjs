// Regras do acompanhamento (Fase 4): cada pendência aparece e some quando resolvida.
// Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularPendencias, somarMeses } from "../src/lib/acompanhamento.ts";

const HOJE = "2026-12-24";
const base = {
  id: "m1", aluno_id: "a1", aluno_nome: "Aluno Fictício", curso: "Médio", polo_id: null, polo: null,
  status: "em_curso", data_inicio: "2026-06-01", liberacao_login: "2026-06-01", periodo_plataforma_meses: 24,
  prazo_min_conclusao: null, prazo_max_conclusao: null, data_conclusao: null,
  certificado_solicitado_em: null, certificado_chegou_em: null,
};
const tipos = (m, faltando = new Map()) => calcularPendencias([{ ...base, ...m }], faltando, HOJE).map((i) => i.tipo);

test("matrícula em dia não gera pendência", () => assert.deepEqual(tipos({}), []));

test("documentos pendentes aparecem e somem", () => {
  assert.deepEqual(tipos({}, new Map([["m1", ["Documento com CPF"]]])), ["documentos"]);
  assert.deepEqual(tipos({}, new Map()), []);
});

test("liberar login: matriculado sem liberação; some ao liberar", () => {
  assert.deepEqual(tipos({ status: "matriculado", liberacao_login: null }), ["liberar_login"]);
  assert.deepEqual(tipos({ status: "em_curso", liberacao_login: HOJE }), []);
});

test("acesso à plataforma acabando em 30 dias (e já acabado)", () => {
  assert.deepEqual(tipos({ liberacao_login: "2026-01-10", periodo_plataforma_meses: 12 }), ["plataforma_acabando"]);
  assert.deepEqual(tipos({ liberacao_login: "2025-06-01", periodo_plataforma_meses: 12 }), ["plataforma_acabando"]);
  assert.deepEqual(tipos({ liberacao_login: "2026-03-01", periodo_plataforma_meses: 12 }), []);
});

test("prazo máximo vencido / em 30 dias; some ao concluir", () => {
  assert.deepEqual(tipos({ prazo_max_conclusao: "2026-12-01" }), ["prazo_vencido"]);
  assert.deepEqual(tipos({ prazo_max_conclusao: "2027-01-20" }), ["prazo_perto"]);
  assert.deepEqual(tipos({ prazo_max_conclusao: "2027-03-01" }), []);
  assert.deepEqual(tipos({ prazo_max_conclusao: "2026-12-01", status: "concluido", data_conclusao: HOJE }), ["solicitar_certificado"]);
});

test("prazo mínimo atingido: pode concluir (sem repetir quando o máximo está perto)", () => {
  assert.deepEqual(tipos({ prazo_min_conclusao: "2026-12-01" }), ["pode_concluir"]);
  assert.deepEqual(tipos({ prazo_min_conclusao: "2027-01-01" }), []);
  assert.deepEqual(tipos({ prazo_min_conclusao: "2026-12-01", prazo_max_conclusao: "2027-01-05" }), ["prazo_perto"]);
});

test("ciclo do certificado: solicitar → aguardando → entregar → nada", () => {
  const c = { status: "concluido", data_conclusao: "2026-12-01" };
  assert.deepEqual(tipos(c), ["solicitar_certificado"]);
  assert.deepEqual(tipos({ ...c, certificado_solicitado_em: "2026-12-10" }), ["aguardando_certificado"]);
  assert.deepEqual(tipos({ ...c, certificado_solicitado_em: "2026-12-10", certificado_chegou_em: HOJE }), ["entregar_certificado"]);
  assert.deepEqual(tipos({ ...c, status: "certificado_retirado", certificado_solicitado_em: "2026-12-10", certificado_chegou_em: HOJE }), []);
});

test("cancelado e trancado ficam fora", () => {
  const atrasado = { prazo_max_conclusao: "2026-01-01" };
  assert.deepEqual(tipos({ ...atrasado, status: "cancelado" }, new Map([["m1", ["CPF"]]])), []);
  assert.deepEqual(tipos({ ...atrasado, status: "trancado" }), []);
});

test("ações rápidas certas em cada item", () => {
  const acao = (m) => calcularPendencias([{ ...base, ...m }], new Map(), HOJE)[0]?.acao;
  assert.equal(acao({ status: "matriculado", liberacao_login: null }), "liberar_login");
  assert.equal(acao({ prazo_max_conclusao: "2026-12-01" }), "concluir");
  assert.equal(acao({ status: "concluido", data_conclusao: HOJE }), "solicitado");
  assert.equal(acao({ status: "concluido", data_conclusao: HOJE, certificado_solicitado_em: HOJE }), "chegou");
  assert.equal(acao({ status: "concluido", data_conclusao: HOJE, certificado_solicitado_em: HOJE, certificado_chegou_em: HOJE }), "entregue");
});

test("somar meses não passa do fim do mês", () => {
  assert.equal(somarMeses("2026-01-31", 1), "2026-02-28");
  assert.equal(somarMeses("2026-06-15", 12), "2027-06-15");
});

test("prova única: aviso de 7 dias antes até o dia da prova, sem pedir login", () => {
  const prova = { prova_unica: true, status: "matriculado", liberacao_login: null, periodo_plataforma_meses: null, provas: "presencial" };
  assert.deepEqual(tipos({ ...prova, data_prova: "2027-01-05" }), []); // 12 dias antes
  assert.deepEqual(tipos({ ...prova, data_prova: "2026-12-31" }), ["prova_proxima"]); // 7 dias antes
  assert.deepEqual(tipos({ ...prova, data_prova: HOJE }), ["prova_proxima"]); // no dia
  assert.deepEqual(tipos({ ...prova, data_prova: "2026-12-23" }), []); // já passou
  assert.deepEqual(tipos({ ...prova, data_prova: null }), ["data_prova"]); // sem data: pendente
  assert.deepEqual(tipos({ ...prova, data_prova: null, status: "cancelado" }), []);
  assert.deepEqual(tipos({ ...prova, data_prova: HOJE, status: "concluido", data_conclusao: HOJE }), ["solicitar_certificado"]);
  const [item] = calcularPendencias([{ ...base, ...prova, data_prova: "2026-12-31" }], new Map(), HOJE);
  assert.equal(item.desde, HOJE);
  assert.equal(item.chave, "prova_proxima-m1-2026-12-31");
  assert.deepEqual(item.prova, { data: "2026-12-31", formato: "presencial" });
});

test("retirada agendada: aviso de 7 dias antes até o dia; no lugar do 'entregar'", () => {
  const c = { status: "concluido", data_conclusao: "2026-11-01", certificado_solicitado_em: "2026-11-03", certificado_chegou_em: "2026-12-10" };
  assert.deepEqual(tipos({ ...c, retirada_agendada: "2027-01-10" }), []); // 17 dias antes: nada (já está combinado)
  assert.deepEqual(tipos({ ...c, retirada_agendada: "2026-12-31" }), ["retirada_agendada"]); // 7 dias antes
  assert.deepEqual(tipos({ ...c, retirada_agendada: HOJE }), ["retirada_agendada"]); // no dia
  assert.deepEqual(tipos({ ...c, retirada_agendada: "2026-12-20" }), ["entregar_certificado"]); // passou e não retirou
  assert.deepEqual(tipos({ ...c, certificado_chegou_em: null, retirada_agendada: "2026-12-30" }).sort(), ["aguardando_certificado", "retirada_agendada"]);
  assert.deepEqual(tipos({ ...c, status: "certificado_retirado", data_retirada_certificado: HOJE, retirada_agendada: HOJE }), []);
  const [item] = calcularPendencias([{ ...base, ...c, retirada_agendada: "2026-12-31" }], new Map(), HOJE);
  assert.equal(item.detalhe, "Daqui 7 dias, pré-agendou para retirar o certificado (31/12/2026)");
  assert.equal(item.chave, "retirada_agendada-m1-2026-12-31");
  const [noDia] = calcularPendencias([{ ...base, ...c, retirada_agendada: HOJE }], new Map(), HOJE);
  assert.equal(noDia.acao, "entregue");
});
