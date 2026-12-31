// Busca sem acento. Nomes fictícios. Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { contemPalavras, padraoIlike } from "../src/lib/busca.ts";

test("acento e maiúscula não importam, nos dois sentidos", () => {
  assert.ok(contemPalavras("João da Silva", "joao"));
  assert.ok(contemPalavras("Joao da Silva", "JOÃO"));
  assert.ok(contemPalavras("Conceição Muñoz", "conceicao munoz"));
});

test("palavras separadas, em qualquer ordem", () => {
  assert.ok(contemPalavras("João da Silva", "joao silva"));
  assert.ok(contemPalavras("João da Silva", "silva  joao"));
  assert.ok(!contemPalavras("João da Silva", "joao souza"));
});

test("padrão do banco aceita a letra com ou sem acento e ignora curingas digitados", () => {
  assert.equal(padraoIlike("João"), "%j___%");
  assert.equal(padraoIlike("jo%_"), "%j_%");
});
