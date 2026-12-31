// Ligação com o Asaas. Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { casarCobrancas, itemDaCobranca } from "../src/lib/asaas-regras.ts";
import { mensagemBoleto } from "../src/lib/financeiro.ts";

const par = (id, vencimento, valor = 100, mais = {}) => ({ id, valor, vencimento, pago_em: null, asaas_id: null, ...mais });
const cob = (id, dueDate, value = 100, mais = {}) => ({
  id, customer: "cus_1", value, netValue: value - 1.99, status: "PENDING", billingType: "BOLETO", dueDate, originalDueDate: dueDate,
  paymentDate: null, clientPaymentDate: null, invoiceUrl: "https://exemplo/i/1", externalReference: null, deleted: false, ...mais,
});
const ids = (r) => r.pares.map((p) => `${p.parcela.id}=${p.cobranca.id}`).sort();

test("mesmo valor e vencimento; centavos de diferença não atrapalham", () => {
  const r = casarCobrancas([par("a", "2027-01-10", 166.66), par("b", "2027-02-10", 166.7)], [cob("pay_2", "2027-02-10", 166.67), cob("pay_1", "2027-01-10", 166.67)]);
  assert.deepEqual(ids(r), ["a=pay_1", "b=pay_2"]);
});

test("vencimento em outro dia do mesmo mês liga; valor diferente não", () => {
  assert.deepEqual(ids(casarCobrancas([par("a", "2027-01-10")], [cob("pay_1", "2027-01-15")])), ["a=pay_1"]);
  const r = casarCobrancas([par("a", "2027-01-10")], [cob("pay_1", "2027-01-10", 250)]);
  assert.deepEqual([r.pares.length, r.semParcela.length], [0, 1]);
});

test("pago com juros: liga pelo valor original do boleto; tarifa sobre o que foi pago", () => {
  const c = cob("pay_1", "2027-01-10", 210.27, { originalValue: 199, netValue: 209.28, status: "RECEIVED", clientPaymentDate: "2027-02-20" });
  const r = casarCobrancas([par("a", "2027-01-10", 199)], [c]);
  assert.deepEqual(ids(r), ["a=pay_1"]);
  assert.equal(itemDaCobranca(r.pares[0].parcela, c, "2027-02-28").tarifa, 0.99);
});

test("o dia exato vence o mesmo mês (dois cursos no mesmo mês)", () => {
  const r = casarCobrancas([par("a", "2027-01-10"), par("b", "2027-01-20")], [cob("pay_1", "2027-01-20"), cob("pay_2", "2027-01-12")]);
  assert.deepEqual(ids(r), ["a=pay_2", "b=pay_1"]);
});

test("cobrança repetida no mês: vale a paga, também quando a aberta já estava ligada", () => {
  const aberta = cob("pay_1", "2027-01-15");
  const paga = cob("pay_2", "2027-01-18", 100, { status: "RECEIVED", clientPaymentDate: "2027-01-17" });
  for (const p of [par("a", "2027-01-15"), par("a", "2027-01-15", 100, { asaas_id: "pay_1" })]) {
    const r = casarCobrancas([p], [aberta, paga]);
    assert.deepEqual([ids(r), r.semParcela.map((c) => c.id)], [["a=pay_2"], ["pay_1"]]);
  }
  // Paga de outro mês ou outro valor não toma o lugar.
  const outra = cob("pay_3", "2027-02-15", 100, { status: "RECEIVED" });
  assert.deepEqual(ids(casarCobrancas([par("a", "2027-01-15")], [aberta, outra])), ["a=pay_1"]);
});

test("sem vencimento: liga pela ordem só com a mesma quantidade", () => {
  const ps = [par("a", null), par("b", null)];
  assert.equal(casarCobrancas(ps, [cob("pay_1", "2027-01-10"), cob("pay_2", "2027-02-10")]).pares.length, 2);
  assert.equal(casarCobrancas(ps, [cob("pay_1", "2027-01-10")]).pares.length, 0);
});

test("cancelada e estornada ficam de fora; já ligada continua a mesma", () => {
  assert.equal(casarCobrancas([par("a", "2027-01-10")], [cob("pay_1", "2027-01-10", 100, { deleted: true }), cob("pay_2", "2027-01-10", 100, { status: "REFUNDED" })]).pares.length, 0);
  assert.deepEqual(ids(casarCobrancas([par("a", "2027-01-10", 100, { asaas_id: "pay_9" })], [cob("pay_1", "2027-01-10"), cob("pay_9", "2027-03-01")])), ["a=pay_9"]);
});

test("recebida aqui e aberta lá: só avisa, não desfaz o recebimento", () => {
  const r = casarCobrancas([par("a", "2027-01-10", 100, { pago_em: "2027-01-09" })], [cob("pay_1", "2027-01-10")]);
  assert.deepEqual([r.pares.length, r.divergentes.length], [0, 1]);
});

test("o que grava: pago com o dia em que o aluno pagou e a tarifa; aberto; cancelado", () => {
  const p = par("a", "2027-01-10");
  const pago = itemDaCobranca(p, cob("pay_1", "2027-01-10", 100, { status: "RECEIVED", clientPaymentDate: "2027-01-08", paymentDate: "2027-01-09" }), "2027-01-31");
  assert.deepEqual([pago.pago_em, pago.tarifa, pago.asaas_id], ["2027-01-08", 1.99, "pay_1"]);
  const aberto = itemDaCobranca(p, cob("pay_1", "2027-01-20", 100, { status: "OVERDUE" }), "2027-01-31");
  assert.deepEqual([aberto.pago_em, aberto.tarifa, aberto.vencimento], [null, null, "2027-01-20"]);
  assert.equal(itemDaCobranca(p, cob("pay_1", "2027-01-10", 100, { deleted: true }), "2027-01-31").asaas_id, null);
});

test("mensagem do boleto", () => {
  const m = mensagemBoleto({ nome: "MARIA inventada", numero: 2, total: 10, valor: 189.9, vencimento: "2027-01-10", link: "https://exemplo/i/1", atrasado: false });
  assert.match(m, /^Olá, Maria!.*2\/10.*189,90.*vence em 10\/01\/2027.*https:\/\/exemplo\/i\/1$/s);
});
