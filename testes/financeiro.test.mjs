// Financeiro. Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cruzarPagamentos, lerMes, limitesDoMes, nomeDoMes, redatarCustoFixo, situacaoDespesa, somarMeses, valorLiquido } from "../src/lib/financeiro.ts";

const boleto = (id, valor, parcelas = 5) => ({ id, forma: "boleto", valor, parcelas, primeiro_vencimento: "2027-01-10" });

test("meses: virada de ano e endereço inválido", () => {
  assert.equal(somarMeses("2026-12", 1), "2027-01");
  assert.equal(somarMeses("2027-01", -1), "2026-12");
  assert.deepEqual(limitesDoMes("2026-12"), { de: "2026-12-01", ate: "2027-01-01" });
  assert.equal(nomeDoMes("2027-03"), "março de 2027");
  assert.equal(lerMes("2026-13", "2026-12-31"), "2026-12");
  assert.equal(lerMes(undefined, "2026-12-31"), "2026-12");
});

test("custo fixo: próximo vencimento muda o dia, tira as contas de antes e mantém o 31", () => {
  const abertas = [
    { id: "a", vencimento: "2026-12-31" },
    { id: "b", vencimento: "2027-01-31" },
    { id: "c", vencimento: "2027-02-28" },
  ];
  const r = redatarCustoFixo(abertas, "2027-01-10", 31);
  assert.equal(r.dia, 10);
  assert.deepEqual(r.tirar.map((d) => d.id), ["a"]);
  assert.deepEqual(r.mudar.map((d) => d.vencimento), ["2027-01-10", "2027-02-10"]);
  const igual = redatarCustoFixo(abertas.slice(2), "2027-02-28", 31);
  assert.equal(igual.dia, 31);
  assert.deepEqual(igual.mudar.map((d) => d.vencimento), ["2027-02-28"]);
  assert.deepEqual(redatarCustoFixo(abertas, "2026-12-30", 31).mudar.map((d) => d.vencimento), ["2026-12-30", "2027-01-30", "2027-02-28"]);
});

test("cartão: o que sobra depois da porcentagem do banco", () => {
  assert.equal(valorLiquido(1000, 12), 880);
  assert.equal(valorLiquido(99.9, 3.49), 96.41);
  assert.equal(valorLiquido(1000, null), 1000);
});

test("despesa: vence hoje ainda não está vencida", () => {
  assert.equal(situacaoDespesa({ vencimento: "2026-12-31", pago_em: null }, "2026-12-31"), "aberta");
  assert.equal(situacaoDespesa({ vencimento: "2026-12-30", pago_em: null }, "2026-12-31"), "vencida");
  assert.equal(situacaoDespesa({ vencimento: "2026-12-30", pago_em: "2026-12-31" }, "2026-12-31"), "paga");
});

test("editar pagamento altera o que existe em vez de apagar", () => {
  const r = cruzarPagamentos([boleto("a", 1000)], [{ ...boleto(undefined, 1200) }]);
  assert.equal(r.pares.length, 1);
  assert.equal(r.pares[0].antigo.id, "a");
  assert.equal(r.incluir.length + r.excluir.length, 0);
});

test("os iguais casam primeiro, mesmo fora de ordem", () => {
  const r = cruzarPagamentos([boleto("a", 1000), boleto("b", 500)], [boleto(undefined, 500), boleto(undefined, 900)]);
  assert.deepEqual(r.pares.map((p) => [p.antigo.id, p.novo.valor]), [["b", 500], ["a", 900]]);
});

test("forma trocada: a nova entra e a antiga sai", () => {
  const pix = { forma: "pix", valor: 1000, parcelas: 1, primeiro_vencimento: null };
  const r = cruzarPagamentos([boleto("a", 1000)], [pix]);
  assert.deepEqual([r.pares.length, r.incluir.length, r.excluir[0].id], [0, 1, "a"]);
});
