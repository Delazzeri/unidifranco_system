import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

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
