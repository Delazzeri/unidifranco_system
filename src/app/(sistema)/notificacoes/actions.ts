"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { LISTA_TIPOS_AVISO, tipoAvisoValido } from "@/lib/notificacoes";
import { hojeISO } from "@/lib/formatos";

const UUID = /^[0-9a-f-]{36}$/i;

export type Resultado = { erro: string | null; ok?: string };

async function usuario() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, id: data?.claims?.sub ?? null };
}

/** Marca o aviso como feito: some do sino e vai para Registros (não dá para apagar depois). */
export async function marcarFeito(t: {
  chave: string;
  tipo: string;
  alunoId: string | null;
  matriculaId: string | null;
  titulo: string;
  detalhe: string;
  desde: string;
  whatsapp: boolean;
}): Promise<Resultado> {
  if (!/^[a-z_]+-[0-9a-f-]{36}(-\d{4})?$/i.test(t.chave)) return { erro: "Aviso inválido." };
  if (!tipoAvisoValido(t.tipo) || !t.chave.startsWith(`${t.tipo}-`)) return { erro: "Tipo inválido." };
  if (t.tipo === "lembrete") return concluirLembrete(t.chave.slice("lembrete-".length));
  if (t.tipo === "interessado") return concluirRetorno(t.chave.slice("interessado-".length));
  if (t.tipo === "conta_pagar") return pagarConta(t.chave.slice("conta_pagar-".length));
  if (!t.alunoId || !UUID.test(t.alunoId) || (t.matriculaId !== null && !UUID.test(t.matriculaId))) return { erro: "Aluno inválido." };
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(t.desde) ? t.desde : null;
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };

  const { error } = await supabase.from("tarefas_feitas").insert({
    chave: t.chave,
    tipo: t.tipo,
    aluno_id: t.alunoId,
    matricula_id: t.matriculaId,
    titulo: t.titulo.slice(0, 200),
    detalhe: t.detalhe.slice(0, 500) || null,
    whatsapp: t.whatsapp,
    aviso_desde: desde,
  });
  // 23505 = outra pessoa já marcou: para quem clicou, o resultado é o mesmo.
  if (error && error.code !== "23505") return { erro: "Não foi possível registrar. Tente de novo." };
  revalidatePath("/", "layout");
  return { erro: null };
}

// Interessado: "Feito" tira a data de retorno (some do sino) e passa "Novo" para "Em conversa".
async function concluirRetorno(interessadoId: string): Promise<Resultado> {
  if (!UUID.test(interessadoId)) return { erro: "Interessado inválido." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { data } = await supabase.from("interessados").select("situacao").eq("id", interessadoId).maybeSingle();
  if (!data) return { erro: "Interessado não encontrado." };
  const { error } = await supabase
    .from("interessados")
    .update({ retorno_em: null, situacao: data.situacao === "novo" ? "conversa" : data.situacao })
    .eq("id", interessadoId);
  if (error) return { erro: "Não foi possível registrar. Tente de novo." };
  revalidatePath("/", "layout");
  return { erro: null };
}

// Conta para pagar: "Feito" marca a despesa como paga hoje.
async function pagarConta(despesaId: string): Promise<Resultado> {
  if (!UUID.test(despesaId)) return { erro: "Despesa inválida." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.from("despesas").update({ pago_em: hojeISO() }).eq("id", despesaId).is("pago_em", null);
  if (error) return { erro: "Não foi possível registrar. Tente de novo." };
  revalidatePath("/", "layout");
  return { erro: null };
}

async function concluirLembrete(lembreteId: string): Promise<Resultado> {
  if (!UUID.test(lembreteId)) return { erro: "Lembrete inválido." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase
    .from("lembretes")
    .update({ feito_em: new Date().toISOString(), feito_por: id })
    .eq("id", lembreteId)
    .is("feito_em", null);
  if (error) return { erro: "Não foi possível registrar. Tente de novo." };
  revalidatePath("/", "layout");
  return { erro: null };
}

/** Lembrete livre, com ou sem aluno; aparece no sino da equipe no dia marcado. */
export async function criarLembrete(p: { texto: string; data: string; alunoId: string | null }): Promise<Resultado> {
  const texto = p.texto.trim().slice(0, 300);
  if (!texto) return { erro: "Escreva o lembrete." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) return { erro: "Escolha a data." };
  if (p.alunoId !== null && !UUID.test(p.alunoId)) return { erro: "Aluno inválido." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.from("lembretes").insert({ texto, data: p.data, aluno_id: p.alunoId, criado_por: id });
  if (error) return { erro: "Não foi possível criar o lembrete." };
  revalidatePath("/", "layout");
  return { erro: null, ok: "Lembrete criado" };
}

/** Só quem criou, e só enquanto não foi feito (a regra está também no banco). */
export async function apagarLembrete(lembreteId: string): Promise<Resultado> {
  if (!UUID.test(lembreteId)) return { erro: "Lembrete inválido." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { data, error } = await supabase.from("lembretes").delete().eq("id", lembreteId).select("id");
  if (error || !data?.length) return { erro: "Só quem criou pode apagar o lembrete." };
  revalidatePath("/", "layout");
  return { erro: null, ok: "Lembrete apagado" };
}

export async function salvarPreferencias(_: Resultado, fd: FormData): Promise<Resultado> {
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const escolhidos = new Set(fd.getAll("tipo").map(String));
  const linhas = LISTA_TIPOS_AVISO.map((tipo) => ({ usuario_id: id, tipo, ativo: escolhidos.has(tipo) }));
  const { error } = await supabase.from("notificacao_preferencias").upsert(linhas, { onConflict: "usuario_id,tipo" });
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { erro: null, ok: "Preferências salvas." };
}
