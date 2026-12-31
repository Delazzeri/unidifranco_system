"use server";

import { contemPalavras, padraoIlike } from "@/lib/busca";
import { createClient } from "@/lib/supabase/server";

export type AlunoSugerido = { id: string; nome: string; matricula_numero: number };

/** Sugestões para "Nome de quem indicou": alunos pelo nome (RLS: só usuário ativo vê). */
export async function buscarQuemIndicou(busca: string, ignorarId?: string | null): Promise<AlunoSugerido[]> {
  const termo = String(busca).trim().replace(/[%_,()]/g, " ").replace(/\s+/g, " ").slice(0, 60);
  if (termo.length < 2) return [];
  const supabase = await createClient();
  let consulta = supabase
    .from("alunos")
    .select("id, nome, matricula_numero")
    .order("nome");
  for (const palavra of termo.split(" ")) consulta = consulta.ilike("nome", padraoIlike(palavra));
  if (ignorarId && /^[0-9a-f-]{36}$/i.test(ignorarId)) consulta = consulta.neq("id", ignorarId);
  const { data } = await consulta;
  return (data ?? []).filter((a) => contemPalavras(a.nome, termo)).slice(0, 6);
}
