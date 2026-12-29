"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { prazosDaLiberacao } from "@/lib/prazos";
import { sincronizarDepois } from "@/lib/drive-aluno";
import type { AcaoRapida } from "@/lib/acompanhamento";
import type { Database } from "@/lib/supabase/database.types";

type Update = Database["public"]["Tables"]["matriculas"]["Update"];

// Ações de um clique com a data de hoje. Confere a situação atual antes;
// o banco ainda valida as datas (checks) e o histórico registra quem fez.
export async function acaoRapida(matriculaId: string, acao: AcaoRapida): Promise<{ erro: string | null }> {
  if (!/^[0-9a-f-]{36}$/i.test(matriculaId)) return { erro: "Matrícula inválida." };
  const supabase = await createClient();
  const { data: m } = await supabase
    .from("matriculas")
    .select("status, data_inicio, data_conclusao, certificado_solicitado_em, prazo_min_conclusao, prazo_max_conclusao")
    .eq("id", matriculaId)
    .maybeSingle();
  if (!m) return { erro: "Matrícula não encontrada." };

  const hoje = hojeISO();
  let dados: Update;
  switch (acao) {
    case "liberar_login":
      if (m.status !== "matriculado") return { erro: "O login só é liberado para quem está matriculado." };
      dados = { liberacao_login: hoje, status: "em_curso" };
      // Prazos vazios: +3 e +6 meses da liberação (os já preenchidos ficam).
      if (!m.prazo_min_conclusao) dados.prazo_min_conclusao = prazosDaLiberacao(hoje).min;
      if (!m.prazo_max_conclusao) dados.prazo_max_conclusao = prazosDaLiberacao(hoje).max;
      break;
    case "concluir":
      if (m.status !== "matriculado" && m.status !== "em_curso") return { erro: "Essa matrícula não está em curso." };
      if (hoje < m.data_inicio) return { erro: "A conclusão não pode ser antes do contrato." };
      dados = { status: "concluido", data_conclusao: hoje };
      break;
    case "solicitado":
      if (m.status !== "concluido") return { erro: "Só dá para solicitar o certificado de quem concluiu." };
      dados = { certificado_solicitado_em: hoje };
      break;
    case "chegou":
      if (m.status !== "concluido" || !m.certificado_solicitado_em) return { erro: "O certificado ainda não foi solicitado." };
      dados = { certificado_chegou_em: hoje };
      break;
    case "entregue":
      if (m.status !== "concluido" || !m.data_conclusao) return { erro: "Essa matrícula não está concluída." };
      dados = { status: "certificado_retirado", data_retirada_certificado: hoje };
      break;
    default:
      return { erro: "Ação inválida." };
  }

  const { data: salva, error } = await supabase
    .from("matriculas")
    .update(dados)
    .eq("id", matriculaId)
    .select("aluno_id")
    .maybeSingle();
  if (salva) sincronizarDepois(supabase, salva.aluno_id);
  if (error) {
    if (error.code === "23514") return { erro: "As datas não batem com as regras. Ajuste pela edição da ficha." };
    if (error.code === "42501") return { erro: "Sua conta não tem permissão." };
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
  revalidatePath("/", "layout");
  return { erro: null };
}
