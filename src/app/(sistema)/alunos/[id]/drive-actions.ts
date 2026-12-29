"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { criarSessaoUpload, driveConfigurado, moverParaLixeira } from "@/lib/google/drive";
import { arquivoDaPasta, atualizarFichaPdf, garantirPastaAluno } from "@/lib/drive-aluno";
import { tipoAceito } from "@/lib/tipos-arquivo";

const UUID = /^[0-9a-f-]{36}$/i;
const LIMITE = 25 * 1024 * 1024; // 25 MB por arquivo

/** Arquivos da entrega do certificado (imagem ou PDF). */
export type Entrega = "foto" | "certificado" | "termo";
export type Destino = "documento" | Entrega;
const NOME_ENTREGA: Record<Entrega, string> = {
  foto: "Entrega do certificado - foto",
  certificado: "Certificado",
  termo: "Termo de uso de imagem",
};
const ENTREGAS = Object.keys(NOME_ENTREGA) as Entrega[];
export type RespostaSessao = { ok: true; url: string } | { ok: false; erro: string };
export type Resposta = { ok: true } | { ok: false; erro: string };

// A sessão de envio fica presa à origem do navegador (CORS do Drive): só aceita a do próprio site.
async function origemDoSite(): Promise<string | null> {
  const h = await headers();
  const origem = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origem || !host) return null;
  try {
    return new URL(origem).host === host ? origem : null;
  } catch {
    return null;
  }
}

function limparNome(nome: string) {
  return nome.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "arquivo";
}

/** Prepara o envio: garante a pasta do aluno e cria a sessão de upload nela. */
export async function iniciarEnvio(pedido: {
  alunoId: string;
  destino: Destino;
  tipoId?: string;
  nome: string;
  tipo: string;
  tamanho: number;
}): Promise<RespostaSessao> {
  if (!driveConfigurado()) return { ok: false, erro: "Google Drive não configurado no servidor." };
  if (!UUID.test(pedido.alunoId)) return { ok: false, erro: "Aluno inválido." };
  if (pedido.tamanho <= 0 || pedido.tamanho > LIMITE) return { ok: false, erro: "Arquivo vazio ou maior que 25 MB." };
  if (pedido.destino !== "documento" && !ENTREGAS.includes(pedido.destino)) return { ok: false, erro: "Destino inválido." };
  if (pedido.destino === "documento" ? !tipoAceito(pedido.tipo) : !tipoAceito(pedido.tipo, "entrega")) {
    return { ok: false, erro: pedido.destino === "documento" ? "Envie PDF, imagem (JPG, PNG) ou Word (DOC, DOCX)." : "Envie PDF ou imagem (JPG, PNG)." };
  }
  const origem = await origemDoSite();
  if (!origem) return { ok: false, erro: "Origem da requisição inválida." };

  const supabase = await createClient();
  // Pelo RLS, usuário inativo não enxerga o aluno e para aqui.
  const { data: aluno } = await supabase.from("alunos").select("id").eq("id", pedido.alunoId).maybeSingle();
  if (!aluno) return { ok: false, erro: "Aluno não encontrado ou sem permissão." };

  let prefixo = pedido.destino === "documento" ? "" : NOME_ENTREGA[pedido.destino];
  if (pedido.destino === "documento") {
    if (!pedido.tipoId || !UUID.test(pedido.tipoId)) return { ok: false, erro: "Tipo de documento inválido." };
    const { data: tipo } = await supabase.from("tipos_documento").select("nome").eq("id", pedido.tipoId).maybeSingle();
    if (!tipo) return { ok: false, erro: "Tipo de documento não encontrado." };
    prefixo = tipo.nome;
  }

  const pastaId = await garantirPastaAluno(supabase, pedido.alunoId);
  if (!pastaId) {
    revalidatePath(`/alunos/${pedido.alunoId}`);
    return { ok: false, erro: "Não foi possível criar a pasta do aluno no Drive. Tente de novo." };
  }
  try {
    const url = await criarSessaoUpload({
      nome: `${limparNome(prefixo)} - ${limparNome(pedido.nome)}`,
      mimeType: pedido.tipo,
      tamanho: pedido.tamanho,
      origem,
      pastaId,
    });
    return { ok: true, url };
  } catch (e) {
    console.error("[drive] sessão de envio:", e instanceof Error ? e.message : "erro");
    return { ok: false, erro: "Não foi possível falar com o Google Drive." };
  }
}

async function pastaDoAluno(alunoId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("alunos").select("drive_folder_id").eq("id", alunoId).maybeSingle();
  return { supabase, pastaId: data?.drive_folder_id ?? null };
}

/** Depois do envio: confere o arquivo no Drive e marca o documento como entregue. */
export async function concluirDocumento(alunoId: string, tipoId: string, arquivoId: string): Promise<Resposta> {
  if (!UUID.test(alunoId) || !UUID.test(tipoId)) return { ok: false, erro: "Dados inválidos." };
  const { supabase, pastaId } = await pastaDoAluno(alunoId);
  if (!pastaId) return { ok: false, erro: "Aluno sem pasta no Drive." };
  const arquivo = await arquivoDaPasta(arquivoId, pastaId).catch(() => null);
  if (!arquivo) return { ok: false, erro: "O arquivo não foi encontrado na pasta do aluno." };

  // Um documento pode ter vários arquivos (ex.: frente e verso): cada envio é uma linha nova.
  const { error } = await supabase.from("documentos").insert({
    aluno_id: alunoId,
    tipo_id: tipoId,
    status: "enviado",
    drive_file_id: arquivo.id,
    enviado_em: new Date().toISOString(),
  });
  if (error) {
    await moverParaLixeira(arquivo.id).catch(() => undefined);
    return { ok: false, erro: "Não foi possível registrar o documento." };
  }
  after(() => atualizarFichaPdf(supabase, alunoId));
  revalidatePath(`/alunos/${alunoId}`);
  revalidatePath("/acompanhamento");
  return { ok: true };
}

export async function concluirFoto(alunoId: string, arquivoId: string, tipo: Entrega = "foto"): Promise<Resposta> {
  if (!UUID.test(alunoId)) return { ok: false, erro: "Aluno inválido." };
  if (!ENTREGAS.includes(tipo)) return { ok: false, erro: "Tipo inválido." };
  const { supabase, pastaId } = await pastaDoAluno(alunoId);
  if (!pastaId) return { ok: false, erro: "Aluno sem pasta no Drive." };
  const arquivo = await arquivoDaPasta(arquivoId, pastaId).catch(() => null);
  if (!arquivo) return { ok: false, erro: "O arquivo não foi encontrado na pasta do aluno." };
  const { error } = await supabase
    .from("fotos_entrega")
    .insert({ aluno_id: alunoId, drive_file_id: arquivo.id, nome_arquivo: arquivo.name.slice(0, 200), tipo });
  if (error && error.code !== "23505") {
    await moverParaLixeira(arquivo.id).catch(() => undefined);
    return { ok: false, erro: "Não foi possível registrar o arquivo." };
  }
  revalidatePath(`/alunos/${alunoId}`);
  return { ok: true };
}

/** Cria a pasta (se faltar) e regrava o ficha.pdf. Usado pelo botão da ficha. */
export async function sincronizarDrive(alunoId: string): Promise<Resposta> {
  if (!UUID.test(alunoId)) return { ok: false, erro: "Aluno inválido." };
  if (!driveConfigurado()) return { ok: false, erro: "Google Drive não configurado no servidor." };
  const supabase = await createClient();
  const pasta = await garantirPastaAluno(supabase, alunoId);
  const ficha = pasta ? await atualizarFichaPdf(supabase, alunoId) : false;
  revalidatePath(`/alunos/${alunoId}`);
  if (!pasta) return { ok: false, erro: "O Drive não respondeu. Tente de novo em instantes." };
  if (!ficha) return { ok: false, erro: "Pasta pronta, mas o ficha.pdf não foi gravado. Tente de novo." };
  return { ok: true };
}

/** Tira um arquivo enviado por engano: apaga o registro (RLS: só usuário ativo) e manda o arquivo para a lixeira do Drive. */
export async function removerArquivo(alunoId: string, origem: "documento" | "entrega", id: string): Promise<Resposta> {
  if (!UUID.test(alunoId) || !UUID.test(id)) return { ok: false, erro: "Dados inválidos." };
  const supabase = await createClient();
  const tabela = origem === "documento" ? "documentos" : "fotos_entrega";
  const { data, error } = await supabase
    .from(tabela)
    .delete()
    .eq("id", id)
    .eq("aluno_id", alunoId)
    .select("drive_file_id")
    .maybeSingle();
  if (error || !data) return { ok: false, erro: "Não foi possível tirar o arquivo." };
  if (data.drive_file_id) await moverParaLixeira(data.drive_file_id).catch(() => undefined);
  if (origem === "documento") after(() => atualizarFichaPdf(supabase, alunoId));
  revalidatePath(`/alunos/${alunoId}`);
  revalidatePath("/acompanhamento");
  revalidatePath("/alunos");
  return { ok: true };
}
