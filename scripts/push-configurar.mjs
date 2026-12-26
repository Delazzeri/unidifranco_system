// Fase 6: gera as chaves do Web Push e a senha do agendador, sem exibir os valores.
// Uso (na raiz do projeto, com NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local):
//   node --env-file=.env.local scripts/push-configurar.mjs
// - Grava NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e PUSH_CRON_SEGREDO no .env.local
//   (mantém os que já existirem; para trocar, apague a linha e rode de novo).
// - Grava a mesma PUSH_CRON_SEGREDO no Vault do Supabase (função definir_segredo_push).
// Depois: copie as três variáveis para a Vercel (Production) e faça um novo deploy.

import { readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys } from "web-push";

const ENV = ".env.local";
const lerEnv = () => readFileSync(ENV, "utf8");
const valorNoEnv = (chave) => lerEnv().match(new RegExp(`^${chave}=(.+)$`, "m"))?.[1]?.trim() || null;

function gravarEnv(chave, valor) {
  let texto = lerEnv();
  const linha = `${chave}=${valor}`;
  const re = new RegExp(`^${chave}=.*$`, "m");
  texto = re.test(texto) ? texto.replace(re, linha) : `${texto.trimEnd()}\n${linha}\n`;
  writeFileSync(ENV, texto);
}

if (!valorNoEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY") || !valorNoEnv("VAPID_PRIVATE_KEY")) {
  const { publicKey, privateKey } = generateVAPIDKeys();
  gravarEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", publicKey);
  gravarEnv("VAPID_PRIVATE_KEY", privateKey);
  console.log("Chaves VAPID geradas e gravadas no .env.local.");
} else {
  console.log("Chaves VAPID já existiam no .env.local (mantidas).");
}

let segredo = valorNoEnv("PUSH_CRON_SEGREDO");
if (!segredo || segredo.length < 32) {
  segredo = randomBytes(32).toString("base64url");
  gravarEnv("PUSH_CRON_SEGREDO", segredo);
  console.log("PUSH_CRON_SEGREDO gerada e gravada no .env.local.");
} else {
  console.log("PUSH_CRON_SEGREDO já existia no .env.local (mantida).");
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.SUPABASE_SECRET_KEY;
if (!url || !chave) {
  console.error("Falta NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SECRET_KEY no .env.local: a senha não foi para o Vault.");
  process.exit(1);
}
const r = await fetch(`${url}/rest/v1/rpc/definir_segredo_push`, {
  method: "POST",
  headers: { apikey: chave, Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
  body: JSON.stringify({ valor: segredo }),
});
if (!r.ok) {
  console.error(`Falha ao gravar no Vault do Supabase (HTTP ${r.status}).`);
  process.exit(1);
}
console.log("Senha do agendador gravada no Vault do Supabase.");
console.log("Agora copie NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e PUSH_CRON_SEGREDO para a Vercel e faça um novo deploy.");
