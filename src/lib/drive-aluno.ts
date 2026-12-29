import "server-only";

import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { criarPasta, driveConfigurado, enviarArquivo, obterArquivo, renomear } from "@/lib/google/drive";
import { carregarDadosFicha, gerarFichaPdf } from "@/lib/ficha-pdf";
import { numeroMatricula } from "@/lib/formatos";

type Cliente = SupabaseClient<Database>;

// Pasta "matrícula - Nome Completo" (ex.: "0002 - João da Silva") dentro de ALUNOS (regra do CLAUDE.md).
export function nomePasta(nome: string, matricula: number) {
  return `${numeroMatricula(matricula)} - ${nome.trim()}`;
}

function registrarFalha(onde: string, e: unknown) {
  // Sem dados do aluno no log: só a etapa e o tipo do erro.
  console.error(`[drive] ${onde}:`, e instanceof Error ? e.message : "erro");
}

/**
 * Devolve o id da pasta do aluno, criando se ainda não existir (ou se foi para a lixeira).
 * Falha no Drive não desfaz nada: marca pasta_status = 'erro' e devolve null.
 */
export async function garantirPastaAluno(supabase: Cliente, alunoId: string): Promise<string | null> {
  if (!driveConfigurado()) return null;
  const { data: aluno } = await supabase
    .from("alunos")
    .select("id, nome, matricula_numero, drive_folder_id, pasta_status")
    .eq("id", alunoId)
    .maybeSingle();
  if (!aluno) return null;

  try {
    if (aluno.drive_folder_id) {
      const pasta = await obterArquivo(aluno.drive_folder_id);
      if (pasta && !pasta.trashed) {
        if (aluno.pasta_status !== "criada") {
          await supabase.from("alunos").update({ pasta_status: "criada" }).eq("id", alunoId);
        }
        return pasta.id;
      }
    }
    const id = await criarPasta(nomePasta(aluno.nome, aluno.matricula_numero));
    const { error } = await supabase
      .from("alunos")
      .update({ drive_folder_id: id, pasta_status: "criada", ficha_drive_id: null })
      .eq("id", alunoId);
    if (error) throw new Error(`banco ${error.code}`);
    return id;
  } catch (e) {
    registrarFalha("pasta do aluno", e);
    await supabase.from("alunos").update({ pasta_status: "erro" }).eq("id", alunoId);
    return null;
  }
}

/** Gera o ficha.pdf e grava (ou substitui) na pasta do aluno. */
export async function atualizarFichaPdf(supabase: Cliente, alunoId: string): Promise<boolean> {
  try {
    const pastaId = await garantirPastaAluno(supabase, alunoId);
    if (!pastaId) return false;
    const dados = await carregarDadosFicha(supabase, alunoId);
    if (!dados) return false;
    const conteudo = await gerarFichaPdf(dados);
    const id = await enviarArquivo({
      nome: "ficha.pdf",
      mimeType: "application/pdf",
      conteudo,
      pastaId,
      substituirId: dados.aluno.ficha_drive_id,
    });
    if (id !== dados.aluno.ficha_drive_id) {
      await supabase.from("alunos").update({ ficha_drive_id: id }).eq("id", alunoId);
    }
    return true;
  } catch (e) {
    registrarFalha("ficha.pdf", e);
    return false;
  }
}

/** Depois de editar o nome, mantém a pasta com o nome certo. */
export async function renomearPastaAluno(supabase: Cliente, alunoId: string) {
  if (!driveConfigurado()) return;
  const { data: aluno } = await supabase
    .from("alunos")
    .select("nome, matricula_numero, drive_folder_id")
    .eq("id", alunoId)
    .maybeSingle();
  if (!aluno?.drive_folder_id) return;
  try {
    await renomear(aluno.drive_folder_id, nomePasta(aluno.nome, aluno.matricula_numero));
  } catch (e) {
    registrarFalha("renomear pasta", e);
  }
}

/** O arquivo enviado pelo navegador está mesmo na pasta deste aluno? */
export async function arquivoDaPasta(arquivoId: string, pastaId: string) {
  if (!/^[\w-]{10,200}$/.test(arquivoId)) return null;
  const arquivo = await obterArquivo(arquivoId);
  if (!arquivo || arquivo.trashed || !arquivo.parents?.includes(pastaId)) return null;
  return arquivo;
}

/**
 * Depois de uma alteração na ficha: regrava o ficha.pdf (e renomeia a pasta, se pedido)
 * em segundo plano, sem atrasar a resposta. Falha no Drive nunca desfaz a alteração.
 */
export function sincronizarDepois(supabase: Cliente, alunoId: string, renomearPasta = false) {
  if (!driveConfigurado()) return;
  after(async () => {
    if (renomearPasta) await renomearPastaAluno(supabase, alunoId);
    await atualizarFichaPdf(supabase, alunoId);
  });
}
