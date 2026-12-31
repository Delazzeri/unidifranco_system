import assert from "node:assert/strict";
import { test } from "node:test";
import { ehTopicoPlacas, lerLocal, porCidade } from "../src/lib/placas.ts";

const placa = (id, cidade) => ({ id, nome: id, cidade, endereco: null, latitude: -30, longitude: -51, observacao: null, origem_id: null });

test("conta as placas por cidade, sem separar por acento ou maiúscula", () => {
  const r = porCidade([placa("a", "Gravataí"), placa("b", "Cachoeirinha"), placa("c", "gravatai "), placa("d", "Alvorada")]);
  assert.deepEqual(r.map((g) => [g.cidade, g.placas.length]), [["Gravataí", 2], ["Alvorada", 1], ["Cachoeirinha", 1]]);
});

test("lê rua, número, bairro e cidade da resposta do mapa", () => {
  const r = lerLocal({ lat: "-29.95", lon: "-51.09", display_name: "x", address: { road: "Avenida Teste", house_number: "10", suburb: "Centro", town: "Cachoeirinha" } });
  assert.deepEqual(r, { latitude: -29.95, longitude: -51.09, endereco: "Avenida Teste, 10 - Centro", cidade: "Cachoeirinha" });
});

test("lugar sem rua usa o nome do lugar", () => {
  assert.equal(lerLocal({ lat: "-30", lon: "-51", display_name: "Praça Teste, Porto Alegre", address: { city: "Porto Alegre" } }).endereco, "Praça Teste");
});

test("tópico das placas: só o tópico, nunca uma opção", () => {
  assert.equal(ehTopicoPlacas({ nome: "Placas", pai_id: null }), true);
  assert.equal(ehTopicoPlacas({ nome: "Placa do shopping", pai_id: "x" }), false);
  assert.equal(ehTopicoPlacas({ nome: "Rede social", pai_id: null }), false);
});
