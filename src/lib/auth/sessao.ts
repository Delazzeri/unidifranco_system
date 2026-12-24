import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Perfil = {
  id: string;
  nome: string;
  ativo: boolean;
};

// Valida a sessão no servidor (getClaims verifica o JWT) e lê o perfil
// do usuário. O RLS de `perfis` permite que cada um leia o próprio perfil,
// mesmo inativo. Sem sessão válida, redireciona para /login.
export const obterPerfil = cache(async (): Promise<Perfil> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");

  const id = data.claims.sub;
  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, nome, ativo")
    .eq("id", id)
    .maybeSingle();

  return perfil ?? { id, nome: "", ativo: false };
});
