import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Senha do aluno na plataforma de ensino: cifrada com AES-256-GCM antes de ir
// ao banco. A chave (PLATAFORMA_CHAVE, 32 bytes em base64) só existe no
// servidor. Formato salvo: v1:<iv>:<tag>:<cifra>, tudo em base64.

function chave(): Buffer {
  const valor = process.env.PLATAFORMA_CHAVE;
  if (!valor) throw new Error("PLATAFORMA_CHAVE não configurada");
  const bytes = Buffer.from(valor, "base64");
  if (bytes.length !== 32) throw new Error("PLATAFORMA_CHAVE inválida");
  return bytes;
}

export function plataformaConfigurada(): boolean {
  try {
    chave();
    return true;
  } catch {
    return false;
  }
}

export function cifrarSenha(senha: string): string {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([cifra.update(senha, "utf8"), cifra.final()]);
  const tag = cifra.getAuthTag();
  return ["v1", iv, tag, dados].map((p) => (typeof p === "string" ? p : p.toString("base64"))).join(":");
}

export function decifrarSenha(salvo: string): string {
  const [versao, iv, tag, dados] = salvo.split(":");
  if (versao !== "v1" || !iv || !tag || !dados) throw new Error("formato inválido");
  const decifra = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64"));
  decifra.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decifra.update(Buffer.from(dados, "base64")),
    decifra.final(),
  ]).toString("utf8");
}

// Liberação para trocar a senha de uma matrícula: dada depois que o usuário confirma a própria senha de acesso,
// vale 10 minutos, só para essa matrícula e esse usuário. Formato: <expira em ms>.<hmac base64url>.
const VALIDADE_LIBERACAO = 10 * 60 * 1000;

function assinatura(matriculaId: string, usuarioId: string, expira: number): string {
  return createHmac("sha256", chave()).update(`liberacao:${matriculaId}:${usuarioId}:${expira}`).digest("base64url");
}

export function assinarLiberacao(matriculaId: string, usuarioId: string): string {
  const expira = Date.now() + VALIDADE_LIBERACAO;
  return `${expira}.${assinatura(matriculaId, usuarioId, expira)}`;
}

export function conferirLiberacao(token: string, matriculaId: string, usuarioId: string): boolean {
  const [texto, sinal] = token.split(".");
  const expira = Number(texto);
  if (!Number.isFinite(expira) || expira < Date.now() || !sinal) return false;
  const esperado = Buffer.from(assinatura(matriculaId, usuarioId, expira));
  const recebido = Buffer.from(sinal);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}
