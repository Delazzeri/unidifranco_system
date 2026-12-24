"use server";

import { headers } from "next/headers";
import { obterPerfil } from "@/lib/auth/sessao";
import { criarSessaoUpload, driveConfigurado } from "@/lib/google/drive";

const LIMITE_BYTES = 20 * 1024 * 1024; // teste: até 20 MB

export type ResultadoSessao =
  | { ok: true; url: string }
  | { ok: false; erro: string };

// Cria a sessão de upload de teste na pasta ALUNOS. Só para usuário ativo.
export async function iniciarUploadTeste(arquivo: {
  nome: string;
  tipo: string;
  tamanho: number;
}): Promise<ResultadoSessao> {
  const perfil = await obterPerfil();
  if (!perfil.ativo) return { ok: false, erro: "Acesso não liberado." };
  if (!driveConfigurado()) {
    return { ok: false, erro: "Google Drive ainda não configurado no servidor." };
  }
  if (!arquivo.nome || arquivo.tamanho <= 0 || arquivo.tamanho > LIMITE_BYTES) {
    return { ok: false, erro: "Escolha um arquivo de até 20 MB." };
  }

  const h = await headers();
  const origem = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origem || !host || new URL(origem).host !== host) {
    return { ok: false, erro: "Origem da requisição inválida." };
  }

  try {
    const url = await criarSessaoUpload({
      nome: `TESTE - ${arquivo.nome}`,
      mimeType: arquivo.tipo || "application/octet-stream",
      tamanho: arquivo.tamanho,
      origem,
    });
    return { ok: true, url };
  } catch (e) {
    console.error("[drive] criar sessão:", e instanceof Error ? e.message : "erro");
    return { ok: false, erro: "Não foi possível falar com o Google Drive." };
  }
}
