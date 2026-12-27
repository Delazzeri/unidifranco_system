import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const UUID = /^[0-9a-f-]{36}$/i;

/** Lê "Como conheceu" do formulário: tópico obrigatório, opção do mesmo tópico e nome de quem indicou (se o tópico pede). */
export async function lerComoConheceu(
  supabase: SupabaseClient<Database>,
  fd: FormData,
): Promise<
  { erro: string } | { origem_id: string; origem_detalhe_id: string | null; origem_indicacao: string | null; indicado_por_id: string | null }
> {
  const topo = String(fd.get("origem_id") ?? "");
  const detalhe = String(fd.get("origem_detalhe_id") ?? "");
  if (!UUID.test(topo)) return { erro: "Informe como o aluno conheceu a escola." };
  const ids = UUID.test(detalhe) ? [topo, detalhe] : [topo];
  const { data } = await supabase.from("origens").select("id, pai_id, pede_nome").in("id", ids);
  const t = data?.find((o) => o.id === topo);
  if (!t || t.pai_id) return { erro: "Escolha uma opção válida em “Como conheceu a escola”." };
  const d = UUID.test(detalhe) ? data?.find((o) => o.id === detalhe) : null;
  if (UUID.test(detalhe) && d?.pai_id !== topo) return { erro: "A opção escolhida não é do tópico de “Como conheceu”." };
  const indicacao = String(fd.get("origem_indicacao") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  // Aluno escolhido na lista de quem indicou (o texto fica junto, para leitura rápida e cadastros antigos).
  const indicadoPor = String(fd.get("indicado_por_id") ?? "");
  return {
    origem_id: topo,
    origem_detalhe_id: d ? d.id : null,
    origem_indicacao: t.pede_nome && indicacao ? indicacao : null,
    indicado_por_id: t.pede_nome && indicacao && UUID.test(indicadoPor) ? indicadoPor : null,
  };
}

/** Texto para ficha e impressão: "Rede social · Instagram", "Indicação · Maria". */
export function textoComoConheceu(a: {
  origem?: { nome: string } | null;
  detalhe?: { nome: string } | null;
  origem_indicacao?: string | null;
  como_conheceu?: string | null;
}): string | null {
  const base = a.origem?.nome ?? a.como_conheceu ?? null;
  if (!base) return null;
  const extra = [a.detalhe?.nome, a.origem_indicacao].filter(Boolean).join(" · ");
  return extra ? `${base} · ${extra}` : base;
}
