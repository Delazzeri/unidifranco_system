"use server";

import { revalidatePath } from "next/cache";
import { obterPerfil } from "@/lib/auth/sessao";
import { fazerBackup } from "@/lib/backup";
import { createClient } from "@/lib/supabase/server";

// "Fazer backup agora" em Configurações. Só usuário ativo; no máximo um a cada 10 minutos.
export async function backupAgora(): Promise<{ erro: string | null; nome?: string }> {
  const perfil = await obterPerfil();
  if (!perfil.ativo) return { erro: "Acesso não liberado." };
  const supabase = await createClient();
  const { data: ultimo } = await supabase
    .from("backups")
    .select("criado_em")
    .eq("ok", true)
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (ultimo && Date.now() - Date.parse(ultimo.criado_em) < 10 * 60_000) {
    return { erro: "Já foi feito um backup há menos de 10 minutos." };
  }
  const r = await fazerBackup("manual");
  revalidatePath("/configuracoes");
  return r.ok ? { erro: null, nome: r.nome } : { erro: `Não foi possível fazer o backup (${r.erro}).` };
}
