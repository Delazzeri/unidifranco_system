import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { hojeISO } from "@/lib/formatos";
import type { Etapa } from "@/lib/leads";

/** Anota um contato no histórico do lead. A data de retorno que já chegou sai (o contato foi feito), a não ser que venha
 *  outra; `avancar` muda a etapa só se o lead ainda estiver numa das etapas `de`. */
export async function registrarContato(
  supabase: SupabaseClient<Database>,
  id: string,
  p: { tipo: "nota" | "mensagem" | "feito"; texto: string; retorno?: string | null; avancar?: { de: Etapa[]; para: Etapa } },
): Promise<string | null> {
  const { data: lead } = await supabase.from("interessados").select("situacao, retorno_em").eq("id", id).maybeSingle();
  if (!lead) return "Lead não encontrado.";
  const { error } = await supabase.from("lead_historico").insert({ interessado_id: id, tipo: p.tipo, texto: p.texto });
  if (error) return "Não foi possível registrar. Tente de novo.";

  const venceu = !!lead.retorno_em && lead.retorno_em <= hojeISO();
  const muda: Database["public"]["Tables"]["interessados"]["Update"] = {};
  if (p.retorno) muda.retorno_em = p.retorno;
  else if (venceu) muda.retorno_em = null;
  if (p.avancar && (p.avancar.de as string[]).includes(lead.situacao)) muda.situacao = p.avancar.para;
  if (Object.keys(muda).length === 0) return null;
  const { error: e2 } = await supabase.from("interessados").update(muda).eq("id", id);
  return e2 ? "O contato foi anotado, mas a data ou a etapa não mudou. Tente de novo." : null;
}
