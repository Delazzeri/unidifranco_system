// Etapa 3: guarda a chave do Asaas no .env.local, confere se funciona e, se pedido, liga os avisos (webhook).
//   node scripts/asaas-configurar.mjs                                  pede a chave (não aparece na tela) e testa
//   node scripts/asaas-configurar.mjs --avisos=https://<endereço>      cria o aviso que dá baixa sozinho
// O tipo da chave define o ambiente: $aact_prod_ = conta de verdade; as outras = conta de testes.
// Depois: copie ASAAS_API_KEY e ASAAS_WEBHOOK_TOKEN para a Vercel (Production) e faça um novo deploy.

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

const ENV = ".env.local";
if (!existsSync(ENV)) throw new Error("Rode na raiz do projeto, onde está o .env.local.");
const ler = (k) => readFileSync(ENV, "utf8").match(new RegExp(`^${k}=(.+)$`, "m"))?.[1]?.trim() || null;
function gravar(k, v) {
  const t = readFileSync(ENV, "utf8");
  const re = new RegExp(`^${k}=.*$`, "m");
  writeFileSync(ENV, re.test(t) ? t.replace(re, () => `${k}=${v}`) : `${t.trimEnd()}\n${k}=${v}\n`);
}
function perguntar(texto) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.question(texto, (r) => {
      rl.close();
      console.log();
      resolve(r.trim());
    });
    rl._writeToOutput = () => {}; // não mostra o que é colado
  });
}

const avisos = process.argv.find((a) => a.startsWith("--avisos="))?.slice(9).replace(/\/$/, "");
let chave = ler("ASAAS_API_KEY")?.replace(/^\\?\$/, "") ?? null;
if (!chave || !avisos) {
  const nova = (await perguntar(`Cole a chave do Asaas e aperte Enter${chave ? " (vazio mantém a atual)" : ""}: `)).replace(/^\\?\$/, "");
  if (nova) {
    if (!/^aact_\S{20,}$/.test(nova)) throw new Error("Isso não parece uma chave do Asaas (começa com $aact_).");
    chave = nova;
    // Sem o "$": o Next trocaria "$aact..." por vazio.
    gravar("ASAAS_API_KEY", chave);
  }
}
if (!chave) throw new Error("Nenhuma chave informada.");
const producao = chave.startsWith("aact_prod_");
const base = producao ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";
const pedir = async (metodo, caminho, corpo) => {
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: { access_token: `$${chave}`, "User-Agent": "sistema-gestao-alunos", "Content-Type": "application/json" },
    body: corpo && JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Asaas recusou (HTTP ${r.status}): ${j.errors?.[0]?.description ?? "sem detalhe"}`);
  return j;
};
const { totalCount } = await pedir("GET", "/payments?limit=1");
console.log(`Chave certa. Ambiente: ${producao ? "PRODUÇÃO (conta de verdade)" : "testes"}. Cobranças na conta: ${totalCount}.`);

let token = ler("ASAAS_WEBHOOK_TOKEN");
if (!token || token.length < 32) {
  token = randomBytes(32).toString("base64url");
  gravar("ASAAS_WEBHOOK_TOKEN", token);
  console.log("ASAAS_WEBHOOK_TOKEN gerado e gravado no .env.local.");
}

if (avisos) {
  if (!avisos.startsWith("https://")) throw new Error("O endereço precisa começar com https://");
  const url = `${avisos}/api/asaas`;
  const { data } = await pedir("GET", "/webhooks?limit=100");
  if (data?.some((w) => w.url === url)) {
    console.log("O aviso para esse endereço já existe no Asaas. Se o token mudou, apague-o no painel do Asaas e rode de novo.");
  } else {
    const email = await perguntarVisivel("E-mail para o Asaas avisar se algo parar de funcionar: ");
    await pedir("POST", "/webhooks", {
      name: "Sistema de alunos",
      url,
      email,
      enabled: true,
      interrupted: false,
      apiVersion: 3,
      authToken: token,
      sendType: "SEQUENTIALLY",
      events: ["PAYMENT_CONFIRMED", "PAYMENT_RECEIVED", "PAYMENT_OVERDUE", "PAYMENT_UPDATED", "PAYMENT_DELETED", "PAYMENT_RESTORED", "PAYMENT_REFUNDED", "PAYMENT_RECEIVED_IN_CASH_UNDONE"],
    });
    console.log("Aviso criado: boleto pago no Asaas dá baixa sozinho no sistema.");
  }
}

function perguntarVisivel(texto) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(texto, (r) => {
      rl.close();
      resolve(r.trim());
    });
  });
}
