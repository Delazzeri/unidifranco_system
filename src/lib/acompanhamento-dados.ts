import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { hojeISO, nomeDoCurso } from "@/lib/formatos";
import { calcularPendencias, type MatriculaAcomp } from "@/lib/acompanhamento";

// Lê matrículas ativas e documentos pendentes e aplica as regras do acompanhamento.
// Usado pela tela de Acompanhamento e pelo sino de notificações.
export async function carregarAcompanhamento(supabase: SupabaseClient<Database>) {
  const [{ data: matriculas }, { data: pendencias }] = await Promise.all([
    supabase
      .from("matriculas")
      .select(
        "id, aluno_id, status, data_inicio, liberacao_login, periodo_plataforma_meses, prazo_min_conclusao, prazo_max_conclusao, data_conclusao, certificado_solicitado_em, certificado_chegou_em, prova_unica, data_prova, provas, retirada_agendada, aluno:alunos(nome), curso:cursos(nome), habilitacao:habilitacoes(nome), polo:polos(id, nome)",
      )
      .not("status", "in", "(cancelado,trancado,abandono)"),
    supabase.from("pendencias").select("matricula_id, documento"),
  ]);

  const faltando = new Map<string, string[]>();
  for (const p of pendencias ?? []) {
    if (p.matricula_id && p.documento) faltando.set(p.matricula_id, [...(faltando.get(p.matricula_id) ?? []), p.documento]);
  }

  const lista: MatriculaAcomp[] = (matriculas ?? []).map((m) => ({
    id: m.id,
    aluno_id: m.aluno_id,
    aluno_nome: m.aluno?.nome ?? "—",
    curso: m.curso ? nomeDoCurso(m) : "—",
    polo_id: m.polo?.id ?? null,
    polo: m.polo?.nome ?? null,
    status: m.status,
    data_inicio: m.data_inicio,
    liberacao_login: m.liberacao_login,
    periodo_plataforma_meses: m.periodo_plataforma_meses,
    prazo_min_conclusao: m.prazo_min_conclusao,
    prazo_max_conclusao: m.prazo_max_conclusao,
    data_conclusao: m.data_conclusao,
    certificado_solicitado_em: m.certificado_solicitado_em,
    certificado_chegou_em: m.certificado_chegou_em,
    prova_unica: m.prova_unica,
    data_prova: m.data_prova,
    provas: m.provas,
    retirada_agendada: m.retirada_agendada,
  }));

  return calcularPendencias(lista, faltando, hojeISO());
}
