// Autoriza o sistema no Google Drive da escola e cria a pasta ALUNOS.
//
// Uso (na raiz do projeto, com GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env.local):
//   npm run google:autorizar
//
// - Abre o navegador para entrar com a conta da escola (escopo drive.file).
// - Grava GOOGLE_REFRESH_TOKEN no .env.local SEM exibir o valor.
// - Cria a pasta ALUNOS (se ainda não existir) e grava GOOGLE_DRIVE_ROOT_FOLDER_ID.
//
// Cliente OAuth do tipo "App para computador" (loopback 127.0.0.1 + PKCE).

import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { exec } from "node:child_process";

const ENV = ".env.local";
const ESCOPO = "https://www.googleapis.com/auth/drive.file";
const CONTA_ESPERADA = "unidifranco@gmail.com";
const NOME_PASTA = "ALUNOS";

const lerEnv = () => readFileSync(ENV, "utf8");

function gravarEnv(chave, valor) {
  let texto = lerEnv();
  const linha = `${chave}=${valor}`;
  const re = new RegExp(`^${chave}=.*$`, "m");
  texto = re.test(texto) ? texto.replace(re, linha) : `${texto.trimEnd()}\n${linha}\n`;
  writeFileSync(ENV, texto);
}

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Preencha GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET no .env.local.");
  process.exit(2);
}

const base64url = (buf) => buf.toString("base64url");
const verifier = base64url(randomBytes(48));
const challenge = base64url(createHash("sha256").update(verifier).digest());
const state = base64url(randomBytes(16));

function abrirNavegador(url) {
  const cmd =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd);
}

async function obterCodigo() {
  return new Promise((resolve, reject) => {
    const servidor = createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      if (url.pathname !== "/") {
        res.writeHead(404).end();
        return;
      }
      const erro = url.searchParams.get("error");
      const code = url.searchParams.get("code");
      const ok = !erro && code && url.searchParams.get("state") === state;
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        ok
          ? "<h2>Autorização concluída.</h2><p>Pode fechar esta aba e voltar ao terminal.</p>"
          : "<h2>Autorização não concluída.</h2><p>Volte ao terminal.</p>",
      );
      servidor.close();
      if (ok) resolve({ code, redirectUri });
      else reject(new Error(erro ?? "resposta inválida (state)"));
    });
    let redirectUri;
    servidor.listen(0, "127.0.0.1", () => {
      redirectUri = `http://127.0.0.1:${servidor.address().port}`;
      const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      auth.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: ESCOPO,
        code_challenge: challenge,
        code_challenge_method: "S256",
        state,
        access_type: "offline",
        prompt: "consent",
        login_hint: CONTA_ESPERADA,
      }).toString();
      console.log(`Abrindo o navegador. Entre com ${CONTA_ESPERADA}.`);
      console.log("Se não abrir, copie este endereço no navegador:\n" + auth.toString() + "\n");
      abrirNavegador(auth.toString());
    });
    setTimeout(() => {
      servidor.close();
      reject(new Error("tempo esgotado (5 minutos)"));
    }, 5 * 60 * 1000).unref();
  });
}

async function token(params) {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`token: ${j.error} ${j.error_description ?? ""}`);
  return j;
}

async function drive(accessToken, caminho, init = {}) {
  const r = await fetch(`https://www.googleapis.com/drive/v3/${caminho}`, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init.headers ?? {}) },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`drive ${caminho}: ${r.status} ${j.error?.message ?? ""}`);
  return j;
}

const { code, redirectUri } = await obterCodigo();
const t = await token({
  code,
  code_verifier: verifier,
  grant_type: "authorization_code",
  redirect_uri: redirectUri,
});
if (!t.refresh_token) throw new Error("O Google não devolveu refresh token.");
if (!String(t.scope).includes(ESCOPO)) throw new Error("Permissão do Drive não concedida.");

const sobre = await drive(t.access_token, "about?fields=user(emailAddress)");
const conta = sobre.user?.emailAddress ?? "?";
if (conta.toLowerCase() !== CONTA_ESPERADA) {
  console.error(`Conta autorizada: ${conta}. Esperado: ${CONTA_ESPERADA}. Nada foi gravado.`);
  process.exit(1);
}

gravarEnv("GOOGLE_REFRESH_TOKEN", t.refresh_token);
console.log(`OK  autorizado como ${conta}; GOOGLE_REFRESH_TOKEN gravado no ${ENV}.`);

// Pasta ALUNOS: reaproveita a já registrada, se ainda existir e não estiver na lixeira.
let pastaId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
if (pastaId) {
  try {
    const p = await drive(t.access_token, `files/${pastaId}?fields=id,trashed`);
    if (p.trashed) pastaId = undefined;
  } catch {
    pastaId = undefined;
  }
}
if (!pastaId) {
  const p = await drive(t.access_token, "files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: NOME_PASTA, mimeType: "application/vnd.google-apps.folder" }),
  });
  pastaId = p.id;
  console.log(`OK  pasta ${NOME_PASTA} criada no Drive da escola.`);
} else {
  console.log(`OK  pasta ${NOME_PASTA} já existia; mantida.`);
}
gravarEnv("GOOGLE_DRIVE_ROOT_FOLDER_ID", pastaId);
console.log(`OK  GOOGLE_DRIVE_ROOT_FOLDER_ID gravado no ${ENV}.`);
