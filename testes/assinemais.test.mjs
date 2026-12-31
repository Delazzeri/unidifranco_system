// Ligação com a Assine Mais. Dados fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { corpoSignatario, saldoRestante, situacaoContrato } from "../src/lib/assinemais-regras.ts";

test("só conta como assinado quando todos assinaram", () => {
  const s = (requestStatusCode) => situacaoContrato({ requestStatusCode });
  assert.deepEqual(["CREATED", "WAITING_FOR_SIGNATURES", "PARTIALLY_SIGNED", "FULLY_SIGNED", "CANCELLED"].map(s), ["preparado", "aguardando", "aguardando", "assinado", "cancelado"]);
  assert.throws(() => s("OUTRA"));
});

test("saldo: só o que está ativo e dentro da validade", () => {
  const p = (mais) => ({ status: "ACTIVE", amount: 3, amountMax: 10, validityStartTime: "2027-01-01T03:00:00.000+0000", validityEndTime: "2027-02-01T02:59:59.000+0000", ...mais });
  const agora = new Date("2027-01-15T12:00:00Z");
  assert.equal(saldoRestante([p()], agora), 7);
  assert.equal(saldoRestante([p({ amount: 12 }), p({ status: "EXPIRED" }), p({ validityEndTime: "2027-01-10T00:00:00.000+0000" })], agora), 0);
});

test("dados de quem assina: telefone com +55, CPF com pontos, vazios fora", () => {
  const c = corpoSignatario({ nome: "Maria Fictícia", cpf: "12345678909", telefone: "51999990000", email: "" });
  assert.equal(c.signatoryMobilePhone, "+5551999990000");
  assert.equal(c.signatoryDocument, "123.456.789-09");
  assert.equal(c.signatoryEmail, undefined);
  assert.equal(corpoSignatario({ nome: "X", cpf: "1", telefone: "5551999990000", email: null }).signatoryMobilePhone, "+5551999990000");
});
