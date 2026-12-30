import { createClient } from "@/lib/supabase/server";
import { STATUS_MATRICULA, nomeDoCurso, numeroMatricula } from "@/lib/formatos";
import { respostaPlanilha } from "@/lib/planilha-resposta";
import { carregarAlunos, filtrarAlunos, lerFiltros, textoInstituicoes, textoPrazo } from "../lista";

// Lista de alunos da tela, com os mesmos filtros, em planilha. RLS: usuário inativo recebe a planilha vazia.
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const supabase = await createClient();
  const lista = filtrarAlunos(await carregarAlunos(supabase), lerFiltros((k) => sp.get(k) ?? undefined));
  const linhas: unknown[][] = [
    ["Matrícula", "Aluno", "CPF", "Telefone", "Instituição", "Curso", "Polo", "Situação", "Prazo máximo", "Documentos pendentes"],
    ...lista.map((a) => [
      numeroMatricula(a.matricula_numero),
      a.nome,
      a.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4"),
      a.telefone ?? "",
      textoInstituicoes(a),
      [...new Set(a.matriculas.map((m) => nomeDoCurso(m)))].join(", "),
      [...new Set(a.matriculas.map((m) => m.polo?.nome).filter(Boolean))].join(", "),
      a.statuses.map((s) => STATUS_MATRICULA[s].rotulo).join(", "),
      textoPrazo(a) ?? "",
      a.pendentes.join(", "),
    ]),
  ];
  return respostaPlanilha("alunos", [{ nome: "Alunos", linhas }]);
}
