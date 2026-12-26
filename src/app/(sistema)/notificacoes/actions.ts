"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { LISTA_TIPOS_AVISO, tipoAvisoValido } from "@/lib/notificacoes";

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
  alunoId: string;
  matriculaId: string | null;
  titulo: string;
  detalhe: string;
  desde: string;
  whatsapp: boolean;
}): Promise<Resultado> {
  if (!/^[a-z_]+-[0-9a-f-]{36}(-\d{4})?$/i.test(t.chave)) return { erro: "Aviso inválido." };
  if (!tipoAvisoValido(t.tipo) || !t.chave.startsWith(`${t.tipo}-`)) return { erro: "Tipo inválido." };
  if (!UUID.test(t.alunoId) || (t.matriculaId !== null && !UUID.test(t.matriculaId))) return { erro: "Aluno inválido." };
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
