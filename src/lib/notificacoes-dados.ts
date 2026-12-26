import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { hojeISO } from "@/lib/formatos";
import { carregarAcompanhamento } from "@/lib/acompanhamento-dados";
import { LISTA_TIPOS_AVISO, TIPOS_AVISO, fazAniversario, montarAviso, type Aviso, type TipoAviso } from "@/lib/notificacoes";

type Cliente = SupabaseClient<Database>;

/** Tipos que o usuário recebe: o que ele escolheu em Notificações, ou o padrão de cada tipo. */
export async function tiposAtivos(supabase: Cliente, usuarioId: string): Promise<Set<TipoAviso>> {
  const { data } = await supabase.from("notificacao_preferencias").select("tipo, ativo").eq("usuario_id", usuarioId);
  const escolhas = new Map((data ?? []).map((p) => [p.tipo, p.ativo]));
  return new Set(LISTA_TIPOS_AVISO.filter((t) => escolhas.get(t) ?? TIPOS_AVISO[t].padrao));
}

// Avisos do sino: aniversários do dia + o que o Acompanhamento aponta, só dos tipos escolhidos
// (ou todos, em Registros) e sem os que alguém já marcou como feitos.
export async function carregarAvisos(supabase: Cliente, usuarioId: string, todosOsTipos = false): Promise<Aviso[]> {
  const hoje = hojeISO();
  const [ativos, itens, { data: alunos }] = await Promise.all([
    todosOsTipos ? new Set(LISTA_TIPOS_AVISO) : tiposAtivos(supabase, usuarioId),
    carregarAcompanhamento(supabase),
    supabase.from("alunos").select("id, nome, telefone, nascimento, matriculas(status)"),
  ]);
  const telefone = new Map((alunos ?? []).map((a) => [a.id, a.telefone]));

  const avisos: Aviso[] = [];
  if (ativos.has("aniversario")) {
    for (const a of alunos ?? []) {
      const ativo = a.matriculas.some((m) => m.status !== "cancelado");
      if (!ativo || !a.nascimento || !fazAniversario(a.nascimento, hoje)) continue;
      avisos.push(
        montarAviso({
          chave: `aniversario-${a.id}-${hoje.slice(0, 4)}`,
          tipo: "aniversario",
          alunoId: a.id,
          matriculaId: null,
          nome: a.nome,
          curso: "",
          detalhe: "Faz aniversário hoje",
          desde: hoje,
          telefone: a.telefone,
        }),
      );
    }
  }
  for (const i of itens) {
    if (!ativos.has(i.tipo)) continue;
    avisos.push(
      montarAviso({
        chave: i.chave,
        tipo: i.tipo,
        alunoId: i.matricula.aluno_id,
        matriculaId: i.matricula.id,
        nome: i.matricula.aluno_nome,
        curso: i.matricula.curso,
        detalhe: i.detalhe,
        desde: i.desde,
        telefone: telefone.get(i.matricula.aluno_id) ?? null,
      }),
    );
  }

  if (avisos.length === 0) return avisos;
  const { data: feitas } = await supabase
    .from("tarefas_feitas")
    .select("chave")
    .in(
      "chave",
      avisos.map((a) => a.chave),
    );
  const ja = new Set((feitas ?? []).map((f) => f.chave));
  return avisos.filter((a) => !ja.has(a.chave));
}
