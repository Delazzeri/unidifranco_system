import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Perfil = {
  id: string;
  nome: string;
  ativo: boolean;
  /** Caminho da foto no bucket `avatares` (privado). */
  foto_path: string | null;
  /** URL assinada (1 hora) para exibir a foto, ou null. */
  foto: string | null;
  /** Quando viu o tour guiado pela 1ª vez; null = abre sozinho. */
  tour_visto_em: string | null;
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
    .select("id, nome, ativo, foto_path, tour_visto_em")
    .eq("id", id)
    .maybeSingle();
  if (!perfil) return { id, nome: "", ativo: false, foto_path: null, foto: null, tour_visto_em: null };

  let foto: string | null = null;
  if (perfil.foto_path && perfil.ativo) {
    const { data: assinada } = await supabase.storage.from("avatares").createSignedUrl(perfil.foto_path, 3600);
    foto = assinada?.signedUrl ?? null;
  }
  return { ...perfil, foto };
});
