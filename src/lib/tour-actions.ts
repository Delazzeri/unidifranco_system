"use server";

import { createClient } from "@/lib/supabase/server";

// Guarda que o usuário já viu o tour (só a 1ª vez; depois ele não abre mais sozinho).
// RLS: cada um só altera a própria linha de perfis, e só as colunas liberadas.
export async function marcarTourVisto(): Promise<void> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return;
  await supabase.from("perfis").update({ tour_visto_em: new Date().toISOString() }).eq("id", id).is("tour_visto_em", null);
}
