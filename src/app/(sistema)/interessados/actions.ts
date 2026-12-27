"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { somenteDigitos } from "@/lib/formatos";

export type Resultado = { erro: string | null; id?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const SITUACOES = ["novo", "conversa", "matriculou", "desistiu"] as const;
type Situacao = (typeof SITUACOES)[number];

function texto(fd: FormData, nome: string, max: number): string | null {
  const v = String(fd.get(nome) ?? "").trim();
  return v ? v.slice(0, max) : null;
}
function uuid(fd: FormData, nome: string): string | null {
  const v = String(fd.get(nome) ?? "");
  return UUID.test(v) ? v : null;
}

function atualizar() {
  revalidatePath("/interessados");
  revalidatePath("/ex-alunos");
  revalidatePath("/", "layout");
}

/** Inclui ou altera um interessado (id no formulário = alterar). */
export async function salvarInteressado(fd: FormData): Promise<Resultado> {
  const id = uuid(fd, "id");
  const nome = texto(fd, "nome", 150)?.replace(/\s+/g, " ") ?? "";
  if (nome.length < 2) return { erro: "Informe o nome." };
  const telefone = somenteDigitos(String(fd.get("telefone") ?? ""));
  if (telefone && (telefone.length < 10 || telefone.length > 11)) return { erro: "WhatsApp precisa ter DDD + número." };
  const retorno = String(fd.get("retorno_em") ?? "");
  const situacaoLida = String(fd.get("situacao") ?? "novo");
  const situacao: Situacao = (SITUACOES as readonly string[]).includes(situacaoLida) ? (situacaoLida as Situacao) : "novo";
  if (situacao === "matriculou" && !id) return { erro: "Para matricular, use o botão Matricular." };

  const dados = {
    nome,
    telefone: telefone || null,
    curso_id: uuid(fd, "curso_id"),
    origem_id: uuid(fd, "origem_id"),
    vendedor_id: uuid(fd, "vendedor_id"),
    observacao: texto(fd, "observacao", 1000),
    retorno_em: DATA.test(retorno) && (situacao === "novo" || situacao === "conversa") ? retorno : null,
    situacao,
    motivo: situacao === "desistiu" ? texto(fd, "motivo", 200) : null,
  };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("interessados").update(dados).eq("id", id).select("id").maybeSingle()
    : await supabase.from("interessados").insert(dados).select("id").single();
  if (error || !data) return { erro: "Não foi possível salvar. Tente de novo." };
  atualizar();
  return { erro: null, id: data.id };
}

/** Muda só a situação (ex.: Desistiu, com motivo opcional; Reabrir volta para Em conversa). */
export async function mudarSituacao(id: string, situacao: "conversa" | "desistiu", motivo?: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Interessado inválido." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("interessados")
    .update({
      situacao,
      motivo: situacao === "desistiu" ? (motivo?.trim().slice(0, 200) || null) : null,
      ...(situacao === "desistiu" ? { retorno_em: null } : {}),
    })
    .eq("id", id);
  if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  atualizar();
  return { erro: null };
}

export async function apagarInteressado(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Interessado inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("interessados").delete().eq("id", id).select("id");
  if (error || !data?.length) return { erro: "Não foi possível apagar." };
  atualizar();
  return { erro: null };
}

/** Ex-aluno: "Contatado" esconde da lista por 90 dias (fica registrado quem e quando). */
export async function marcarContatado(alunoId: string): Promise<Resultado> {
  if (!UUID.test(alunoId)) return { erro: "Aluno inválido." };
  const supabase = await createClient();
  const { data: c } = await supabase.auth.getClaims();
  const eu = c?.claims?.sub;
  if (!eu) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.from("ex_alunos_contatos").insert({ aluno_id: alunoId, contatado_por: eu });
  if (error) return { erro: "Não foi possível registrar. Tente de novo." };
  atualizar();
  return { erro: null };
}

/** Ex-aluno que quer outro curso vira interessado (sai da lista de ex-alunos enquanto estiver aberto). */
export async function exAlunoVirouInteressado(alunoId: string, cursoId: string | null): Promise<Resultado> {
  if (!UUID.test(alunoId) || (cursoId !== null && !UUID.test(cursoId))) return { erro: "Aluno inválido." };
  const supabase = await createClient();
  const [{ data: aluno }, { data: origem }] = await Promise.all([
    supabase.from("alunos").select("nome, telefone, interesse_outro_curso").eq("id", alunoId).maybeSingle(),
    supabase.from("origens").select("id").is("pai_id", null).ilike("nome", "já foi aluno").maybeSingle(),
  ]);
  if (!aluno) return { erro: "Aluno não encontrado." };
  const fone = somenteDigitos(aluno.telefone ?? "");
  const { data, error } = await supabase
    .from("interessados")
    .insert({
      nome: aluno.nome,
      telefone: fone.length === 10 || fone.length === 11 ? fone : null,
      curso_id: cursoId,
      origem_id: origem?.id ?? null,
      observacao: aluno.interesse_outro_curso ? `Interesse informado no cadastro: ${aluno.interesse_outro_curso}` : null,
      situacao: "conversa",
      ex_aluno_id: alunoId,
    })
    .select("id")
    .single();
  if (error || !data) return { erro: "Não foi possível criar o interessado." };
  atualizar();
  return { erro: null, id: data.id };
}
