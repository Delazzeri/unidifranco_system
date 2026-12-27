import { createClient } from "@/lib/supabase/server";
import { TIPOS, type TipoPendencia } from "@/lib/acompanhamento";
import { carregarAcompanhamento } from "@/lib/acompanhamento-dados";
import { respostaPlanilha } from "@/lib/planilha-resposta";

// O que está na tela de Acompanhamento (mesmos filtros de pendência e polo), em planilha.
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const tipo = sp.get("tipo") as TipoPendencia | null;
  const polo = sp.get("polo");
  const supabase = await createClient();
  const todos = await carregarAcompanhamento(supabase);
  const doPolo = polo ? todos.filter((i) => i.matricula.polo_id === polo) : todos;
  const itens = tipo && tipo in TIPOS ? doPolo.filter((i) => i.tipo === tipo) : doPolo;
  const linhas: unknown[][] = [
    ["Pendência", "Aluno", "Curso", "Polo", "Detalhe"],
    ...itens.map((i) => [TIPOS[i.tipo].rotulo, i.matricula.aluno_nome, i.matricula.curso, i.matricula.polo ?? "", i.detalhe]),
  ];
  return respostaPlanilha("acompanhamento", [{ nome: "Acompanhamento", linhas }]);
}
