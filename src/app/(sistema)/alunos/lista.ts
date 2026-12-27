import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { diasAte, somenteDigitos, type StatusMatricula } from "@/lib/formatos";

// Lista de alunos com os mesmos filtros da tela; usada pela página e pela exportação para Excel.

export type Filtros = { q?: string; situacao?: string; polo?: string; pendentes?: string };

const ATIVOS: StatusMatricula[] = ["matriculado", "em_curso"];

export function primeiro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

export function lerFiltros(valor: (chave: string) => string | undefined): Filtros {
  return {
    q: valor("q")?.trim() || undefined,
    situacao: valor("situacao"),
    polo: valor("polo"),
    pendentes: valor("pendentes"),
  };
}

export async function carregarAlunos(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [{ data: alunos }, { data: pendencias }] = await Promise.all([
    supabase
      .from("alunos")
      .select(
        "id, nome, cpf, telefone, matricula_numero, matriculas(id, status, prazo_max_conclusao, certificado_chegou_em, curso:cursos(nome), habilitacao:habilitacoes(nome), polo:polos(id, nome))",
      )
      .order("matricula_numero", { ascending: false }),
    supabase.from("pendencias").select("aluno_id, documento"),
  ]);

  const pendentesPorAluno = new Map<string, string[]>();
  for (const p of pendencias ?? []) {
    if (!p.aluno_id || !p.documento) continue;
    const atuais = pendentesPorAluno.get(p.aluno_id) ?? [];
    if (!atuais.includes(p.documento)) pendentesPorAluno.set(p.aluno_id, [...atuais, p.documento]);
  }

  return (alunos ?? []).map((a) => {
    const ativas = a.matriculas.filter((m) => ATIVOS.includes(m.status));
    const prazos = ativas.map((m) => m.prazo_max_conclusao).filter((d): d is string => !!d).sort();
    return {
      ...a,
      pendentes: pendentesPorAluno.get(a.id) ?? [],
      prazo: prazos[0] ?? null,
      statuses: [...new Set(a.matriculas.map((m) => m.status))],
      paraRetirar: a.matriculas.some((m) => m.status === "concluido" && m.certificado_chegou_em),
    };
  });
}

export type AlunoDaLista = Awaited<ReturnType<typeof carregarAlunos>>[number];

export function prazoPerto(a: AlunoDaLista) {
  return !!a.prazo && diasAte(a.prazo) <= 30;
}

export function filtrarAlunos(lista: AlunoDaLista[], filtros: Filtros) {
  const termo = filtros.q?.toLocaleLowerCase("pt-BR");
  const digitos = filtros.q ? somenteDigitos(filtros.q) : "";
  return lista.filter((a) => {
    if (filtros.situacao && !a.statuses.includes(filtros.situacao as StatusMatricula)) return false;
    if (filtros.polo && !a.matriculas.some((m) => m.polo?.id === filtros.polo)) return false;
    if (filtros.pendentes && a.pendentes.length === 0) return false;
    if (termo) {
      const porNome = a.nome.toLocaleLowerCase("pt-BR").includes(termo);
      const porNumero = digitos !== "" && (a.cpf.includes(digitos) || String(a.matricula_numero) === String(Number(digitos)));
      if (!porNome && !porNumero) return false;
    }
    return true;
  });
}
