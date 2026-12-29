// Regras de data das notificações: aniversário (3 dias aberto, depois "Não feito") e início de cada aviso.
// Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ANIVERSARIO_DIAS_ABERTO, aniversarios, diasDesde, fazAniversario, ultimoAniversario } from "../src/lib/aniversario.ts";
import { calcularPendencias } from "../src/lib/acompanhamento.ts";

test("último aniversário: hoje, dias atrás e virada do ano", () => {
  assert.equal(ultimoAniversario("2000-12-26", "2026-12-26"), "2026-12-26");
  assert.equal(ultimoAniversario("2000-12-24", "2026-12-26"), "2026-12-24");
  assert.equal(ultimoAniversario("2000-12-27", "2026-12-26"), "2025-12-27");
  assert.equal(ultimoAniversario("2000-12-30", "2027-01-02"), "2026-12-30");
});

test("29/02 comemora em 28/02 nos anos comuns", () => {
  assert.equal(ultimoAniversario("2000-02-29", "2027-03-01"), "2027-02-28");
  assert.equal(ultimoAniversario("2000-02-29", "2028-03-01"), "2028-02-29");
  assert.equal(fazAniversario("2000-02-29", "2027-02-28"), true);
  assert.equal(fazAniversario("2000-02-29", "2028-02-28"), false);
});

test("dias desde: nunca negativo", () => {
  assert.equal(diasDesde("2026-12-20", "2026-12-26"), 6);
  assert.equal(diasDesde("2026-12-30", "2026-12-26"), 0);
});

const aluno = (m) => ({ id: "a1", nascimento: "2000-12-24", criado_em: "2026-01-10T12:00:00Z", matriculas: [{ status: "em_curso" }], ...m });

test("aniversário fica aberto até 3 dias e depois passa do prazo", () => {
  assert.equal(ANIVERSARIO_DIAS_ABERTO, 3);
  const [n] = aniversarios([aluno({})], "2026-12-26");
  assert.deepEqual({ dia: n.dia, atraso: n.atraso, chave: n.chave }, { dia: "2026-12-24", atraso: 2, chave: "aniversario-a1-2026" });
  assert.equal(aniversarios([aluno({})], "2026-12-27")[0].atraso <= ANIVERSARIO_DIAS_ABERTO, true);
  assert.equal(aniversarios([aluno({})], "2026-12-28")[0].atraso > ANIVERSARIO_DIAS_ABERTO, true);
});

test("sem aviso de aniversário: matrícula cancelada, sem nascimento ou antes do cadastro", () => {
  assert.deepEqual(aniversarios([aluno({ matriculas: [{ status: "cancelado" }] })], "2026-12-26"), []);
  assert.deepEqual(aniversarios([aluno({ nascimento: null })], "2026-12-26"), []);
  assert.deepEqual(aniversarios([aluno({ criado_em: "2026-12-25T09:00:00Z" })], "2026-12-26"), []);
  assert.equal(aniversarios([aluno({ matriculas: [{ status: "cancelado" }, { status: "matriculado" }] })], "2026-12-26").length, 1);
});

const HOJE = "2026-12-24";
const base = {
  id: "m1", aluno_id: "a1", aluno_nome: "Aluno Fictício", curso: "Médio", polo_id: null, polo: null,
  status: "em_curso", data_inicio: "2026-06-01", liberacao_login: "2026-06-01", periodo_plataforma_meses: 24,
  prazo_min_conclusao: null, prazo_max_conclusao: null, data_conclusao: null,
  certificado_solicitado_em: null, certificado_chegou_em: null,
};
const desde = (m, faltando = new Map()) => calcularPendencias([{ ...base, ...m }], faltando, HOJE).map((i) => [i.tipo, i.desde]);

test("início de cada aviso do acompanhamento", () => {
  assert.deepEqual(desde({}, new Map([["m1", ["CPF"]]])), [["documentos", "2026-06-01"]]);
  assert.deepEqual(desde({ status: "matriculado", liberacao_login: null }), [["liberar_login", "2026-06-01"]]);
  assert.deepEqual(desde({ liberacao_login: "2026-01-10", periodo_plataforma_meses: 12 }), [["plataforma_acabando", "2026-12-11"]]);
  assert.deepEqual(desde({ prazo_max_conclusao: "2026-12-01" }), [["prazo_vencido", "2026-12-01"]]);
  assert.deepEqual(desde({ prazo_max_conclusao: "2027-01-10" }), [["prazo_perto", "2026-12-11"]]);
  assert.deepEqual(desde({ prazo_min_conclusao: "2026-11-01" }), [["pode_concluir", "2026-11-01"]]);
  assert.deepEqual(desde({ status: "concluido", data_conclusao: "2026-12-01" }), [["solicitar_certificado", "2026-12-01"]]);
  assert.deepEqual(desde({ status: "concluido", data_conclusao: "2026-11-01", certificado_solicitado_em: "2026-11-05" }), [["aguardando_certificado", "2026-11-05"]]);
  assert.deepEqual(desde({ status: "concluido", data_conclusao: "2026-11-01", certificado_solicitado_em: "2026-11-05", certificado_chegou_em: "2026-12-20" }), [["entregar_certificado", "2026-12-20"]]);
});

test("início nunca fica no futuro", () => {
  assert.deepEqual(desde({ status: "matriculado", liberacao_login: null, data_inicio: "2027-01-05" }), [["liberar_login", HOJE]]);
});

test("aniversário de aluno cadastrado à noite (já outro dia em UTC) ainda aparece no mesmo dia", () => {
  const a = { id: "a9", nascimento: "1996-12-28", criado_em: "2026-12-29T02:25:00+00:00", matriculas: [{ status: "matriculado" }] };
  assert.equal(aniversarios([a], "2026-12-28").length, 1);
  assert.equal(aniversarios([{ ...a, criado_em: "2026-12-29T15:00:00+00:00" }], "2026-12-28").length, 0);
});
