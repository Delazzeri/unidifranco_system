import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { formatarData, hojeISO } from "@/lib/formatos";
import { carregarAcompanhamento } from "@/lib/acompanhamento-dados";
import {
  ANIVERSARIO_DIAS_ABERTO,
  LISTA_TIPOS_AVISO,
  TIPOS_AVISO,
  diasDesde,
  montarAviso,
  ultimoAniversario,
  type Aviso,
  type TipoAviso,
} from "@/lib/notificacoes";

type Cliente = SupabaseClient<Database>;

/** Tipos que o usuário recebe: o que ele escolheu em Notificações, ou o padrão de cada tipo. */
export async function tiposAtivos(supabase: Cliente, usuarioId: string): Promise<Set<TipoAviso>> {
  const { data } = await supabase.from("notificacao_preferencias").select("tipo, ativo").eq("usuario_id", usuarioId);
  const escolhas = new Map((data ?? []).map((p) => [p.tipo, p.ativo]));
  return new Set(LISTA_TIPOS_AVISO.filter((t) => escolhas.get(t) ?? TIPOS_AVISO[t].padrao));
}

type AlunoAniv = { id: string; nome: string; telefone: string | null; nascimento: string; criado_em: string; matriculas: { status: string }[] };

/** Último aniversário de cada aluno com matrícula não cancelada, depois do cadastro (antes disso não havia aviso). */
function aniversarios(alunos: AlunoAniv[], hoje: string) {
  return alunos.flatMap((a) => {
    if (!a.nascimento || !a.matriculas.some((m) => m.status !== "cancelado")) return [];
    const dia = ultimoAniversario(a.nascimento, hoje);
    if (dia < a.criado_em.slice(0, 10)) return [];
    return [{ aluno: a, dia, atraso: diasDesde(dia, hoje), chave: `aniversario-${a.id}-${dia.slice(0, 4)}` }];
  });
}

function detalheAniversario(dia: string, atraso: number) {
  if (atraso === 0) return "Faz aniversário hoje";
  return `Fez aniversário em ${formatarData(dia).slice(0, 5)} (${atraso === 1 ? "ontem" : `há ${atraso} dias`})`;
}

async function jaFeitas(supabase: Cliente, chaves: string[]) {
  if (chaves.length === 0) return new Set<string>();
  const { data } = await supabase.from("tarefas_feitas").select("chave").in("chave", chaves);
  return new Set((data ?? []).map((f) => f.chave));
}

const SELECAO_ALUNOS = "id, nome, telefone, nascimento, criado_em, matriculas(status)";

// Avisos do sino: aniversários (do dia e dos últimos dias, até serem feitos) + o que o Acompanhamento
// aponta, só dos tipos escolhidos (ou todos, em Registros) e sem os que alguém já marcou como feitos.
// Atrasados primeiro, do mais recente para o mais antigo.
export async function carregarAvisos(supabase: Cliente, usuarioId: string, todosOsTipos = false): Promise<Aviso[]> {
  const hoje = hojeISO();
  const [ativos, itens, { data: alunos }] = await Promise.all([
    todosOsTipos ? new Set(LISTA_TIPOS_AVISO) : tiposAtivos(supabase, usuarioId),
    carregarAcompanhamento(supabase),
    supabase.from("alunos").select(SELECAO_ALUNOS),
  ]);
  const telefone = new Map((alunos ?? []).map((a) => [a.id, a.telefone]));

  const avisos: Aviso[] = [];
  if (ativos.has("aniversario")) {
    for (const n of aniversarios(alunos ?? [], hoje)) {
      if (n.atraso > ANIVERSARIO_DIAS_ABERTO) continue;
      avisos.push(
        montarAviso({
          chave: n.chave,
          tipo: "aniversario",
          alunoId: n.aluno.id,
          matriculaId: null,
          nome: n.aluno.nome,
          curso: "",
          detalhe: detalheAniversario(n.dia, n.atraso),
          desde: n.dia,
          atraso: n.atraso,
          telefone: n.aluno.telefone,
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
        atraso: diasDesde(i.desde, hoje),
        telefone: telefone.get(i.matricula.aluno_id) ?? null,
      }),
    );
  }

  const ja = await jaFeitas(
    supabase,
    avisos.map((a) => a.chave),
  );
  return avisos
    .filter((a) => !ja.has(a.chave))
    .sort((a, b) => Number(b.atraso > 0) - Number(a.atraso > 0) || (a.atraso > 0 ? b.desde.localeCompare(a.desde) : 0));
}

/** Aniversários que passaram do prazo sem ninguém marcar como feito (aparecem como "Não feito" em Registros). */
export async function aniversariosNaoFeitos(supabase: Cliente) {
  const hoje = hojeISO();
  const { data: alunos } = await supabase.from("alunos").select(SELECAO_ALUNOS);
  const vencidos = aniversarios(alunos ?? [], hoje).filter((n) => n.atraso > ANIVERSARIO_DIAS_ABERTO);
  const ja = await jaFeitas(
    supabase,
    vencidos.map((n) => n.chave),
  );
  return vencidos
    .filter((n) => !ja.has(n.chave))
    .map((n) => ({ chave: n.chave, alunoId: n.aluno.id, nome: n.aluno.nome, dia: n.dia, atraso: n.atraso }));
}
