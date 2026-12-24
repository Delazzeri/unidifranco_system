"use server";

import { createClient } from "@/lib/supabase/server";
import { decifrarSenha } from "@/lib/cripto/plataforma";

// Mostra a senha da plataforma só quando alguém pede. A leitura passa pelo
// RLS (usuário inativo não enxerga a matrícula, então não recebe nada).
export async function revelarSenha(matriculaId: string): Promise<{ senha: string | null; erro?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(matriculaId)) return { senha: null, erro: "Matrícula inválida." };
  const supabase = await createClient();
  const { data } = await supabase
    .from("matriculas")
    .select("plataforma_senha_cifrada")
    .eq("id", matriculaId)
    .maybeSingle();
  if (!data?.plataforma_senha_cifrada) return { senha: null, erro: "Sem senha salva." };
  try {
    return { senha: decifrarSenha(data.plataforma_senha_cifrada) };
  } catch {
    return { senha: null, erro: "Não foi possível ler a senha (chave do servidor diferente?)." };
  }
}
