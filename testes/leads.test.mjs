// Leads: mensagens prontas, prazos e conversão. Nomes fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cobranca, conversaoDoMes, montarMensagem, variaveisDesconhecidas } from "../src/lib/leads.ts";

// Os textos de verdade: os que a migration grava.
const sql = readFileSync(new URL("../supabase/migrations/20261231200000_leads_crm.sql", import.meta.url), "utf8");
const modelo = (chave) => new RegExp(`\\('${chave}', E?'([^']+)'\\)`).exec(sql)[1].replaceAll("\\n", "\n");
const base = { nome: "MARIA teste", atendente: "Glores Teste", curso: "Médio", parcelas: 10, valorParcela: 150, formas: ["credito", "pix", "boleto"], documentos: ["RG", "CPF"] };

test("primeiro contato: nome, atendente e curso; sem curso, fala dos cursos em geral", () => {
  assert.equal(montarMensagem(modelo("primeiro_contato"), base).texto, "Oi, Maria! Aqui é Glores, da escola UniDiFranco. Vi que você quer saber sobre o curso Médio. Posso te explicar como funciona?");
  const sem = montarMensagem(modelo("primeiro_contato"), { ...base, curso: null });
  assert.deepEqual(sem.falta, []);
  assert.match(sem.texto, /quer saber sobre os nossos cursos\./);
});

test("valores: parcelado, à vista e o que falta", () => {
  assert.equal(montarMensagem(modelo("valores"), base).texto, "Oi, Maria! O curso Médio custa 10x de R$ 150,00. Dá para pagar por Pix, cartão de crédito ou boleto. Qual fica melhor para você?");
  assert.match(montarMensagem(modelo("valores"), { ...base, parcelas: 1, valorParcela: 1500, formas: ["pix"] }).texto, /custa R\$ 1\.500,00 à vista\. Dá para pagar por Pix\./);
  assert.deepEqual(montarMensagem(modelo("valores"), { ...base, curso: null, parcelas: null, formas: [] }).falta, ["curso", "valor", "formas"]);
});

test("documentos: lista do tamanho que o curso pede", () => {
  assert.match(montarMensagem(modelo("documentos"), base).texto, /documentos:\n\nRG\nCPF\n\nPode mandar/);
  assert.match(montarMensagem(modelo("documentos"), { ...base, documentos: ["A", "B", "C", "D"] }).texto, /\n\nA\nB\nC\nD\n\nPode/);
});

test("nenhuma mensagem sai com chaves; variável desconhecida é apontada", () => {
  for (const c of ["primeiro_contato", "valores", "retomar", "documentos"]) assert.doesNotMatch(montarMensagem(modelo(c), base).texto, /[{}]/);
  assert.deepEqual(variaveisDesconhecidas("Oi {nome}, {preco} {preco}"), ["preco"]);
});

test("cobrança: data marcada vale mais; novo em 1 dia, parado em 3; fechado não cobra", () => {
  const ultimoContato = "2027-01-11T01:00:00Z"; // 10/01 às 22h em Brasília
  assert.deepEqual(cobranca({ situacao: "novo", retorno: null, ultimoContato }), { desde: "2027-01-11", motivo: "novo" });
  assert.deepEqual(cobranca({ situacao: "proposta", retorno: null, ultimoContato }), { desde: "2027-01-13", motivo: "parado" });
  assert.deepEqual(cobranca({ situacao: "conversa", retorno: "2027-02-01", ultimoContato }), { desde: "2027-02-01", motivo: "marcado" });
  assert.equal(cobranca({ situacao: "desistiu", retorno: null, ultimoContato }), null);
});

test("conversão: só os leads que entraram no mês", () => {
  const leads = [
    { criadoEm: "2027-01-05T12:00:00Z", situacao: "matriculou" },
    { criadoEm: "2027-01-06T12:00:00Z", situacao: "novo" },
    { criadoEm: "2026-12-06T12:00:00Z", situacao: "matriculou" },
  ];
  assert.deepEqual(conversaoDoMes(leads, "2027-01"), { total: 2, matricularam: 1, porcento: 50 });
  assert.equal(conversaoDoMes(leads, "2027-02").porcento, null);
});
