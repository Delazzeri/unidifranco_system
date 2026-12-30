import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

// Documentos exigidos: cada exigência vale para todos os cursos ou para cursos escolhidos
// e é cumprida por qualquer um dos documentos aceitos. A view `pendencias` usa a mesma regra.

export type Exigencia = {
  id: string;
  nome: string;
  ativo: boolean;
  todos_cursos: boolean;
  cursos: string[];
  tipos: string[];
};

const INATIVAS = ["cancelado", "trancado", "abandono"];

export async function carregarExigencias(supabase: SupabaseClient<Database>): Promise<Exigencia[]> {
  const { data } = await supabase
    .from("exigencias")
    .select("id, nome, ativo, todos_cursos, exigencia_cursos(curso_id), exigencia_documentos(tipo_id)")
    .order("nome");
  return (data ?? []).map((e) => ({
    id: e.id,
    nome: e.nome,
    ativo: e.ativo,
    todos_cursos: e.todos_cursos,
    cursos: e.exigencia_cursos.map((c) => c.curso_id),
    tipos: e.exigencia_documentos.map((d) => d.tipo_id),
  }));
}

export type ExigenciaDoAluno = {
  id: string;
  nome: string;
  tipos: string[];
  // Documento entregue que cumpre a exigência (o primeiro encontrado), ou null se pendente.
  cumpridaPor: string | null;
};

export function exigenciasDoAluno(
  exigencias: Exigencia[],
  matriculas: { curso_id: string; status: string }[],
  entregues: Set<string>,
): ExigenciaDoAluno[] {
  const cursos = new Set(matriculas.filter((m) => !INATIVAS.includes(m.status)).map((m) => m.curso_id));
  if (cursos.size === 0) return [];
  return exigencias
    .filter((e) => e.ativo && (e.todos_cursos || e.cursos.some((c) => cursos.has(c))))
    .map((e) => ({
      id: e.id,
      nome: e.nome,
      tipos: e.tipos,
      cumpridaPor: e.tipos.find((t) => entregues.has(t)) ?? null,
    }));
}

// Linhas da seção "Documentos" da ficha impressa e do ficha.pdf: as exigências do aluno
// (com o documento que cumpriu cada uma) e os demais documentos entregues.
export function documentosParaFicha(
  exigidos: ExigenciaDoAluno[],
  tipos: { id: string; nome: string }[],
  entregues: Map<string, { enviado_em: string | null }>,
): { nome: string; entregue: boolean; data: string | null }[] {
  const nome = new Map(tipos.map((t) => [t.id, t.nome]));
  const usados = new Set(exigidos.map((e) => e.cumpridaPor).filter((t): t is string => !!t));
  const linhas = exigidos.map((e) => ({
    nome: e.cumpridaPor ? `${e.nome}: ${nome.get(e.cumpridaPor) ?? ""}` : e.nome,
    entregue: !!e.cumpridaPor,
    data: e.cumpridaPor ? (entregues.get(e.cumpridaPor)?.enviado_em ?? null) : null,
  }));
  for (const t of tipos) {
    if (entregues.has(t.id) && !usados.has(t.id)) {
      linhas.push({ nome: t.nome, entregue: true, data: entregues.get(t.id)?.enviado_em ?? null });
    }
  }
  return linhas;
}
