import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { STATUS_MATRICULA, diasAte, formatarData, somenteDigitos, type StatusMatricula } from "@/lib/formatos";

// Lista de alunos com os mesmos filtros da tela; usada pela página e pela exportação para Excel.

export type Filtros = { q?: string; situacao?: string; polo?: string; pendentes?: string; ordem?: Ordem };

/** Ordens da lista de alunos (a primeira é a padrão). */
export const ORDENS = {
  "matricula-desc": "Matrícula: mais nova primeiro",
  "matricula-asc": "Matrícula: mais antiga primeiro",
  nome: "Nome: A a Z",
  "nome-desc": "Nome: Z a A",
  polo: "Polo",
  situacao: "Situação",
  prazo: "Prazo máximo mais perto",
} as const;
export type Ordem = keyof typeof ORDENS;

const ATIVOS: StatusMatricula[] = ["matriculado", "em_curso"];
const ENCERRADOS: StatusMatricula[] = ["concluido", "certificado_retirado"];

export function primeiro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

export function lerFiltros(valor: (chave: string) => string | undefined): Filtros {
  return {
    q: valor("q")?.trim() || undefined,
    situacao: valor("situacao"),
    polo: valor("polo"),
    pendentes: valor("pendentes"),
    ordem: (Object.keys(ORDENS) as Ordem[]).find((o) => o === valor("ordem") && o !== "matricula-desc"),
  };
}

export async function carregarAlunos(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [{ data: alunos }, { data: pendencias }] = await Promise.all([
    supabase
      .from("alunos")
      .select(
        "id, nome, cpf, telefone, matricula_numero, matriculas(id, status, prazo_max_conclusao, certificado_chegou_em, prova_unica, data_prova, curso:cursos(nome), habilitacao:habilitacoes(nome), polo:polos(id, nome), instituicao:instituicoes_certificadoras(nome))",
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
      // Curso já terminado: o prazo só como informação (cinza; fora do "prazo perto" e da ordem por prazo).
      prazoEncerrado:
        a.matriculas
          .filter((m) => ENCERRADOS.includes(m.status))
          .map((m) => m.prazo_max_conclusao)
          .filter((d): d is string => !!d)
          .sort()
          .at(-1) ?? null,
      statuses: [...new Set(a.matriculas.map((m) => m.status))],
      semDataProva: ativas.some((m) => m.prova_unica && !m.data_prova),
      // Prova única (sem prazo máximo): a data da prova mais perto, mostrada na coluna do prazo.
      dataProva: ativas.map((m) => m.data_prova).filter((d): d is string => !!d).sort()[0] ?? null,
      provaUnica: ativas.some((m) => m.prova_unica),
    };
  });
}

export type AlunoDaLista = Awaited<ReturnType<typeof carregarAlunos>>[number];

/** Texto da coluna "Prazo máx.": o prazo; sem ele, a data da prova única ("Prova 05/01/2027" ou "Prova sem data");
 *  sem nada disso, o prazo de um curso já concluído (mostrado em cinza). */
export function textoPrazo(a: AlunoDaLista): string | null {
  if (a.prazo) return formatarData(a.prazo);
  if (a.dataProva) return `Prova ${formatarData(a.dataProva)}`;
  if (a.provaUnica) return "Prova sem data";
  if (a.prazoEncerrado) return formatarData(a.prazoEncerrado);
  return null;
}

/** Prazo mostrado só de informação: curso já concluído, sem prazo nem prova em andamento. */
export function prazoSoInformativo(a: AlunoDaLista) {
  return !a.prazo && !a.dataProva && !a.provaUnica && !!a.prazoEncerrado;
}

/** Instituições intermediadoras das matrículas do aluno, sem repetir. */
export function textoInstituicoes(a: AlunoDaLista): string {
  return [...new Set(a.matriculas.map((m) => m.instituicao?.nome).filter(Boolean))].join(", ");
}

export function prazoPerto(a: AlunoDaLista) {
  return !!a.prazo && diasAte(a.prazo) <= 30;
}

const ORDEM_SITUACAO = Object.keys(STATUS_MATRICULA) as StatusMatricula[];
const porNome = (a: AlunoDaLista, b: AlunoDaLista) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });

function ordenar(lista: AlunoDaLista[], ordem: Ordem = "matricula-desc") {
  // Situação do aluno com várias matrículas: a que vem primeiro (matriculado antes de concluído...).
  const situacao = (a: AlunoDaLista) => Math.min(...a.statuses.map((s) => ORDEM_SITUACAO.indexOf(s)), 99);
  const polo = (a: AlunoDaLista) => a.matriculas.map((m) => m.polo?.nome).filter((p): p is string => !!p).sort()[0] ?? "\uffff";
  const comparar: Record<Ordem, (a: AlunoDaLista, b: AlunoDaLista) => number> = {
    "matricula-desc": (a, b) => b.matricula_numero - a.matricula_numero,
    "matricula-asc": (a, b) => a.matricula_numero - b.matricula_numero,
    nome: porNome,
    "nome-desc": (a, b) => porNome(b, a),
    polo: (a, b) => polo(a).localeCompare(polo(b), "pt-BR") || porNome(a, b),
    situacao: (a, b) => situacao(a) - situacao(b) || porNome(a, b),
    // Sem prazo (concluídos, cancelados...) vão para o fim.
    prazo: (a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || porNome(a, b),
  };
  return [...lista].sort(comparar[ordem]);
}

export function filtrarAlunos(lista: AlunoDaLista[], filtros: Filtros) {
  return ordenar(filtrarSemOrdem(lista, filtros), filtros.ordem);
}

function filtrarSemOrdem(lista: AlunoDaLista[], filtros: Filtros) {
  const termo = filtros.q?.toLocaleLowerCase("pt-BR");
  const digitos = filtros.q ? somenteDigitos(filtros.q) : "";
  return lista.filter((a) => {
    if (filtros.situacao && !a.statuses.includes(filtros.situacao as StatusMatricula)) return false;
    if (filtros.polo && !a.matriculas.some((m) => m.polo?.id === filtros.polo)) return false;
    if (filtros.pendentes && a.pendentes.length === 0) return false;
    if (termo) {
      const porNome = a.nome.toLocaleLowerCase("pt-BR").includes(termo);
      // Até 4 dígitos (ex.: 0040) é número de matrícula; a partir de 5, também procura no CPF.
      const porNumero =
        digitos !== "" &&
        (String(a.matricula_numero) === String(Number(digitos)) || (digitos.length >= 5 && a.cpf.includes(digitos)));
      if (!porNome && !porNumero) return false;
    }
    return true;
  });
}
