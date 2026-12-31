import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { formatarData, formatarMoeda, hojeISO } from "@/lib/formatos";
import { carregarAcompanhamento } from "@/lib/acompanhamento-dados";
import { aniversarios } from "@/lib/aniversario";
import { ABERTAS, DIAS_PARADO, cobranca, linkConversa, montarMensagem } from "@/lib/leads";
import {
  ANIVERSARIO_DIAS_ABERTO,
  LISTA_TIPOS_AVISO,
  NOVO_ALUNO_DIAS_ABERTO,
  TIPOS_AVISO,
  diasDesde,
  montarAviso,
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
// Aniversários primeiro; depois os atrasados, do mais recente para o mais antigo.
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
  if (ativos.has("novo_aluno")) avisos.push(...(await novosAlunos(supabase, usuarioId, hoje)));
  if (ativos.has("lembrete")) avisos.push(...(await lembretesDoDia(supabase, hoje)));
  if (ativos.has("interessado")) {
    // No sino, só os leads da própria pessoa e os sem responsável. Registros e o resumo recebem todos.
    const leads = await leadsParaFalar(supabase, usuarioId, hoje);
    avisos.push(...leads.filter((l) => todosOsTipos || !l.paraId || l.paraId === usuarioId));
  }
  if (ativos.has("conta_pagar")) avisos.push(...(await contasAPagar(supabase, hoje)));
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
        prova: i.prova,
      }),
    );
  }

  const ja = await jaFeitas(
    supabase,
    avisos.map((a) => a.chave),
  );
  return avisos
    .filter((a) => !ja.has(a.chave))
    // Aniversário sempre no topo e logo abaixo os lembretes (prioridades pedidas em 29/12/2026); depois os atrasados,
    // do mais recente ao mais antigo.
    .sort(
      (a, b) =>
        Number(b.tipo === "aniversario") - Number(a.tipo === "aniversario") ||
        Number(b.tipo === "lembrete") - Number(a.tipo === "lembrete") ||
        Number(b.atraso > 0) - Number(a.atraso > 0) ||
        (a.atraso > 0 ? b.desde.localeCompare(a.desde) : 0),
    );
}

// Alunos cadastrados nos últimos dias, com quem cadastrou (pelo histórico). Não aparece para o próprio autor
// (usuarioId vazio = todos, usado pelo resumo das 9h, que filtra por autorId).
async function novosAlunos(supabase: Cliente, usuarioId: string, hoje: string): Promise<Aviso[]> {
  const desde = new Date(Date.now() - (NOVO_ALUNO_DIAS_ABERTO + 1) * 864e5).toISOString();
  const [{ data: criados }, { data: perfis }] = await Promise.all([
    supabase
      .from("historico")
      .select("aluno_id, usuario_id, criado_em, aluno:alunos(nome, telefone)")
      .eq("tabela", "alunos")
      .eq("acao", "INSERT")
      .gte("criado_em", desde),
    supabase.from("perfis").select("id, nome"),
  ]);
  const nomes = new Map((perfis ?? []).map((p) => [p.id, p.nome]));
  const avisos: Aviso[] = [];
  for (const c of criados ?? []) {
    if (!c.aluno || !c.usuario_id || c.usuario_id === usuarioId) continue;
    const dia = new Date(c.criado_em).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    if (diasDesde(dia, hoje) > NOVO_ALUNO_DIAS_ABERTO) continue;
    const hora = new Date(c.criado_em).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    const aviso = montarAviso({
      chave: `novo_aluno:${c.aluno_id}`,
      tipo: "novo_aluno",
      alunoId: c.aluno_id,
      matriculaId: null,
      nome: c.aluno.nome,
      curso: "",
      detalhe: `Cadastrado por ${(nomes.get(c.usuario_id) ?? "alguém da equipe").split(" ")[0]} em ${formatarData(dia).slice(0, 5)} às ${hora}`,
      desde: dia,
      atraso: 0, // some sozinho depois de alguns dias; nunca fica "atrasado"
      telefone: null,
    });
    avisos.push({ ...aviso, autorId: c.usuario_id });
  }
  return avisos;
}

// Lembretes da equipe com data até hoje e ainda não feitos (passou do dia = atrasado).
async function lembretesDoDia(supabase: Cliente, hoje: string): Promise<Aviso[]> {
  const { data } = await supabase
    .from("lembretes")
    .select("id, texto, data, aluno_id, aluno:alunos(nome, telefone), autor:perfis!lembretes_criado_por_fkey(nome)")
    .is("feito_em", null)
    .lte("data", hoje)
    .order("data");
  return (data ?? []).map((l) => {
    const autor = (l.autor?.nome ?? "alguém da equipe").split(" ")[0];
    const fone = (l.aluno?.telefone ?? "").replace(/\D/g, "");
    return {
      chave: `lembrete-${l.id}`,
      tipo: "lembrete",
      alunoId: l.aluno_id,
      matriculaId: null,
      nome: l.aluno?.nome ?? l.texto,
      titulo: `Lembrete: ${l.texto}`,
      detalhe: l.aluno ? `${l.texto} · criado por ${autor}` : `Criado por ${autor}`,
      desde: l.data,
      atraso: diasDesde(l.data, hoje),
      // Lembrete com aluno: abre a conversa (sem texto pronto).
      whatsapp: fone.length >= 10 && fone.length <= 11 ? `https://api.whatsapp.com/send?phone=55${fone}` : null,
    } satisfies Aviso;
  });
}

// Leads em aberto que pedem contato: data marcada até hoje, novo sem contato há 1 dia ou parado há 3 dias.
// `usuarioId` vazio = resumo das 9h: vem de todos, com `paraId` para filtrar por pessoa.
async function leadsParaFalar(supabase: Cliente, usuarioId: string, hoje: string): Promise<Aviso[]> {
  const [{ data }, { data: modelos }, { data: perfil }] = await Promise.all([
    supabase
      .from("interessados")
      .select("id, nome, telefone, situacao, retorno_em, ultimo_contato_em, curso:cursos(nome), vendedor:vendedores(usuario_id, conta:perfis(ativo))")
      .in("situacao", [...ABERTAS]),
    supabase.from("mensagens_leads").select("chave, texto"),
    usuarioId ? supabase.from("perfis").select("nome").eq("id", usuarioId).maybeSingle() : { data: null },
  ]);
  const modelo = new Map((modelos ?? []).map((m) => [m.chave, m.texto]));
  return (data ?? [])
    .flatMap((l) => {
      const c = cobranca({ situacao: l.situacao, retorno: l.retorno_em, ultimoContato: l.ultimo_contato_em });
      if (!c || c.desde > hoje) return [];
      // Ex-aluno não tem mensagem pronta: só abre a conversa.
      const texto = l.situacao === "ex_aluno" ? null : modelo.get(l.situacao === "novo" ? "primeiro_contato" : "retomar");
      const mensagem = texto
        ? montarMensagem(texto, { nome: l.nome, atendente: perfil?.nome ?? "", curso: l.curso?.nome ?? null, parcelas: null, valorParcela: null, formas: [], documentos: [] })
        : null;
      const motivo = c.motivo === "novo" ? "ainda sem contato" : c.motivo === "parado" ? `parado há ${diasDesde(c.desde, hoje) + DIAS_PARADO} dias` : "dia marcado para falar";
      return [{
        chave: `interessado-${l.id}`,
        tipo: "interessado",
        alunoId: null,
        matriculaId: null,
        nome: l.nome,
        titulo: `Falar com ${l.nome}`,
        detalhe: `${l.situacao === "ex_aluno" ? "Ex-aluno" : (l.curso?.nome ?? "Lead")} · ${motivo}`,
        desde: c.desde,
        atraso: diasDesde(c.desde, hoje),
        // Mensagem editada que peça um dado que falta (ex.: valor): só abre a conversa.
        whatsapp: linkConversa(l.telefone, mensagem && mensagem.falta.length === 0 ? mensagem.texto : undefined),
        link: `/leads?abrir=${l.id}`,
        // Conta desligada não recebe nada: o aviso volta a ser de todos.
        paraId: l.vendedor?.conta?.ativo ? (l.vendedor.usuario_id ?? undefined) : undefined,
      } satisfies Aviso];
    })
    .sort((a, b) => a.desde.localeCompare(b.desde));
}

const CONTA_DIAS_ANTES = 3;

function somarDias(data: string, n: number) {
  return new Date(Date.parse(`${data}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
}

// Despesas em aberto que vencem em até 3 dias ou já venceram.
async function contasAPagar(supabase: Cliente, hoje: string): Promise<Aviso[]> {
  const { data } = await supabase
    .from("despesas")
    .select("id, descricao, valor, vencimento")
    .is("pago_em", null)
    .lte("vencimento", somarDias(hoje, CONTA_DIAS_ANTES))
    .order("vencimento");
  return (data ?? []).map((d) => {
    const venceu = d.vencimento < hoje;
    const venceHoje = d.vencimento === hoje;
    return {
      chave: `conta_pagar-${d.id}`,
      tipo: "conta_pagar",
      alunoId: null,
      matriculaId: null,
      nome: d.descricao,
      titulo: `Conta para pagar: ${d.descricao}`,
      detalhe: `${formatarMoeda(d.valor)} · ${venceHoje ? "vence hoje" : `${venceu ? "venceu" : "vence"} em ${formatarData(d.vencimento)}`}`,
      desde: venceu ? d.vencimento : somarDias(d.vencimento, -CONTA_DIAS_ANTES),
      atraso: venceu ? diasDesde(d.vencimento, hoje) : 0,
      whatsapp: null,
      link: `/financeiro/despesas?mes=${d.vencimento.slice(0, 7)}`,
      venceHoje,
    } satisfies Aviso;
  });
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
