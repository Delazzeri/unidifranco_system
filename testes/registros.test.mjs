// Ordem dos Registros por dia e horário. Dados fictícios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { horarioDoAviso, maisRecente, montarHorarios } from "../src/lib/registros-ordem.ts";

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const M = "bbbbbbbb-0000-4000-8000-000000000002";
const h = montarHorarios([
  { id: A, em: "2027-01-01T13:10:00+00:00", aluno: true },
  { id: M, em: "2027-01-01T13:11:00+00:00", antes: null, depois: { data_inicio: "2026-11-01" } },
  { id: M, em: "2027-01-01T15:00:00+00:00", antes: { data_conclusao: null }, depois: { data_conclusao: "2027-01-01" } },
  { id: M, em: "2027-01-01T18:00:00+00:00", antes: { data_conclusao: "2027-01-01" }, depois: { data_conclusao: "2027-01-01" } },
  { id: A, em: "2027-01-02T01:30:00+00:00", lembrete: true },
]);

test("hora vem do momento em que a data foi marcada, não de alteração posterior", () => {
  assert.equal(horarioDoAviso(h, { chave: `novo_aluno:${A}`, tipo: "novo_aluno", desde: "2027-01-01" }), "2027-01-01T13:10:00+00:00");
  assert.equal(horarioDoAviso(h, { chave: `solicitar_certificado-${M}`, tipo: "solicitar_certificado", desde: "2027-01-01" }), "2027-01-01T15:00:00+00:00");
});

test("22h30 em São Paulo ainda é o mesmo dia", () => {
  assert.equal(horarioDoAviso(h, { chave: `lembrete-${A}`, tipo: "lembrete", desde: "2027-01-01" }), "2027-01-02T01:30:00+00:00");
});

test("data retroativa ou aviso do calendário fica sem hora", () => {
  assert.equal(horarioDoAviso(h, { chave: `documentos-${M}`, tipo: "documentos", desde: "2026-11-01" }), null);
  assert.equal(horarioDoAviso(h, { chave: `aniversario-${A}-2027`, tipo: "aniversario", desde: "2027-01-01" }), null);
});

test("mais recente primeiro; sem hora no fim do dia", () => {
  const l = (aluno, desde, hora) => ({ aluno, desde, hora });
  const r = [l("Ana", "2027-01-01", null), l("Bia", "2026-12-31", "2026-12-31T23:00:00Z"), l("Caio", "2027-01-01", "2027-01-01T13:00:00+00:00"), l("Duda", "2027-01-01", "2027-01-01T23:22:00+00:00")].sort(maisRecente);
  assert.deepEqual(r.map((x) => x.aluno), ["Duda", "Caio", "Ana", "Bia"]);
});
