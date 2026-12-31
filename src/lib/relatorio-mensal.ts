import "server-only";
import { etapaAberta } from "@/lib/leads";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { FORMA_PAGAMENTO, STATUS_MATRICULA, formatarData, hojeISO, type StatusMatricula } from "@/lib/formatos";
import { createAdminClient } from "@/lib/supabase/admin";
import { criarPasta, driveConfigurado, enviarArquivo, listarArquivos } from "@/lib/google/drive";
import { enviarPush, pushConfigurado } from "@/lib/push";

// Etapa D: relatório do mês em PDF, só com números (nenhum nome, CPF ou contato de aluno).
// Os números vêm de `painel_dashboard`, os mesmos do Dashboard.

type Cliente = SupabaseClient<Database>;
type Painel = {
  totais: { matriculas: number; alunos: number; faturamento: number; ticket_medio: number; cancelados: number };
  por_situacao: Record<string, number>;
  por_mes: { mes: string; matriculas: number; faturamento: number }[];
  por_curso: { nome: string; n: number }[];
  por_vendedor: { nome: string; n: number; total: number }[];
  por_polo: { nome: string; n: number; total: number }[];
  por_forma: { forma: string; n: number; total: number }[];
  como_conheceu: { nome: string; n: number }[];
  por_cidade: { nome: string; n: number }[];
  por_bairro?: { nome: string; n: number }[];
  por_idade: { nome: string; n: number }[];
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;

/** "2026-11" → "novembro de 2026". */
export function nomeDoMes(mes: string) {
  return `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;
}

/** Mês fechado mais recente ("aaaa-mm"): o anterior ao de hoje, no horário de Brasília. */
export function mesAnterior(base = hojeISO().slice(0, 7)) {
  const [a, m] = base.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}

function somarMeses(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

function ultimoDia(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

async function painel(supabase: Cliente, de?: string, ate?: string): Promise<Painel> {
  const { data, error } = await supabase.rpc("painel_dashboard", { de, ate });
  if (error || !data) throw new Error("Falha ao ler os números do painel");
  return data as unknown as Painel;
}

export async function carregarRelatorio(supabase: Cliente, mes: string) {
  const de = `${mes}-01`;
  const ate = ultimoDia(mes);
  const anterior = somarMeses(mes, -1);
  const [doMes, doAnterior, doze, geral, concluidos, entregues, { data: interessados }] = await Promise.all([
    painel(supabase, de, ate),
    painel(supabase, `${anterior}-01`, ultimoDia(anterior)),
    painel(supabase, `${somarMeses(mes, -11)}-01`, ate),
    painel(supabase),
    supabase.from("matriculas").select("id", { count: "exact", head: true }).gte("data_conclusao", de).lte("data_conclusao", ate),
    supabase.from("matriculas").select("id", { count: "exact", head: true }).gte("data_retirada_certificado", de).lte("data_retirada_certificado", ate),
    supabase.from("interessados").select("situacao, criado_em, etapa_em, ex_aluno_id"),
  ]);
  // Dia do mês em Brasília de um timestamp.
  const noMes = (t: string) => new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7) === mes;
  const lista = interessados ?? [];
  return {
    mes,
    doMes,
    doAnterior,
    doze,
    situacaoAtual: geral.por_situacao,
    concluidos: concluidos.count ?? 0,
    entregues: entregues.count ?? 0,
    interessados: {
      // Ex-aluno entra sozinho ao concluir o curso: não é gente nova.
      novos: lista.filter((i) => !i.ex_aluno_id && noMes(i.criado_em)).length,
      matricularam: lista.filter((i) => i.situacao === "matriculou" && noMes(i.etapa_em)).length,
      desistiram: lista.filter((i) => i.situacao === "desistiu" && noMes(i.etapa_em)).length,
      emAberto: lista.filter((i) => etapaAberta(i.situacao)).length,
    },
  };
}

type Relatorio = Awaited<ReturnType<typeof carregarRelatorio>>;

// As fontes padrão do PDF só têm o alfabeto latino (WinAnsi).
function limpar(texto: string): string {
  return texto
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "");
}

const MARINHO = rgb(0, 23 / 255, 128 / 255);
const AZUL = rgb(0, 115 / 255, 180 / 255);
const AZUL_CLARO = rgb(0.9, 0.94, 0.98);
const CINZA = rgb(0.42, 0.45, 0.52);
const LINHA = rgb(0.85, 0.88, 0.92);
const VERDE = rgb(0.11, 0.42, 0.27);
const VERMELHO = rgb(0.7, 0.15, 0.15);

const real = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const inteiro = (v: number) => Number(v).toLocaleString("pt-BR");

export async function gerarRelatorioPdf(r: Relatorio): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Relatório de ${nomeDoMes(r.mes)}`);
  pdf.setAuthor("UniDiFranco");
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);

  const A4: [number, number] = [595.28, 841.89];
  const margem = 40;
  const largura = A4[0] - margem * 2;
  let pagina: PDFPage = pdf.addPage(A4);
  let y = A4[1] - margem;

  const texto = (t: string, x: number, yy: number, fonte: PDFFont, tamanho: number, cor = rgb(0.1, 0.12, 0.2)) =>
    pagina.drawText(limpar(t), { x, y: yy, size: tamanho, font: fonte, color: cor });
  const larguraDe = (t: string, fonte: PDFFont, tamanho: number) => fonte.widthOfTextAtSize(limpar(t), tamanho);
  const direita = (t: string, xFim: number, yy: number, fonte: PDFFont, tamanho: number, cor?: ReturnType<typeof rgb>) =>
    texto(t, xFim - larguraDe(t, fonte, tamanho), yy, fonte, tamanho, cor);

  function espaco(altura: number) {
    if (y - altura < margem + 20) {
      pagina = pdf.addPage(A4);
      y = A4[1] - margem;
    }
  }

  function secao(titulo: string, altura = 60) {
    espaco(altura);
    y -= 22;
    texto(titulo, margem, y, negrito, 12, MARINHO);
    y -= 6;
    pagina.drawLine({ start: { x: margem, y }, end: { x: margem + largura, y }, thickness: 0.7, color: LINHA });
    y -= 14;
  }

  // Cabeçalho
  pagina.drawRectangle({ x: 0, y: A4[1] - 92, width: A4[0], height: 92, color: MARINHO });
  texto("UniDiFranco", margem, A4[1] - 42, negrito, 20, rgb(1, 1, 1));
  texto(`Relatório de ${nomeDoMes(r.mes)}`, margem, A4[1] - 66, normal, 13, rgb(0.85, 0.9, 1));
  direita(`Gerado em ${formatarData(hojeISO())}`, margem + largura, A4[1] - 66, normal, 9, rgb(0.75, 0.82, 1));
  y = A4[1] - 92 - 8;

  // Números do mês, com comparação ao mês anterior
  secao("Resumo do mês", 120);
  const t = r.doMes.totais;
  const a = r.doAnterior.totais;
  const cartoes: [string, string, number, number][] = [
    ["Matrículas", inteiro(t.matriculas), t.matriculas, a.matriculas],
    ["Alunos novos", inteiro(t.alunos), t.alunos, a.alunos],
    ["Faturamento", real(t.faturamento), Number(t.faturamento), Number(a.faturamento)],
    ["Ticket médio", real(t.ticket_medio), Number(t.ticket_medio), Number(a.ticket_medio)],
  ];
  const lc = (largura - 3 * 10) / 4;
  cartoes.forEach(([rotulo, valor, atual, antes], i) => {
    const x = margem + i * (lc + 10);
    pagina.drawRectangle({ x, y: y - 62, width: lc, height: 66, color: AZUL_CLARO });
    texto(rotulo, x + 10, y - 12, normal, 9, CINZA);
    texto(valor, x + 10, y - 34, negrito, valor.length > 12 ? 12 : 15, MARINHO);
    let comp = "Sem comparação";
    let cor = CINZA;
    if (antes > 0) {
      const p = Math.round(((atual - antes) / antes) * 100);
      comp = `${p > 0 ? "+" : ""}${p}% vs mês anterior`;
      cor = p > 0 ? VERDE : p < 0 ? VERMELHO : CINZA;
    } else if (atual > 0) comp = "Mês anterior sem dados";
    texto(comp, x + 10, y - 52, normal, 8, cor);
  });
  y -= 76;
  texto(`Canceladas no mês: ${inteiro(t.cancelados)} (fora dos totais).`, margem, y, normal, 9, CINZA);
  y -= 6;

  // Andamento
  secao("Andamento", 90);
  const linhasAndamento: [string, string][] = [
    ["Concluíram o curso no mês", inteiro(r.concluidos)],
    ["Certificados entregues no mês", inteiro(r.entregues)],
    ["Leads novos no mês", inteiro(r.interessados.novos)],
    ["Leads que se matricularam no mês", inteiro(r.interessados.matricularam)],
    ["Leads que desistiram no mês", inteiro(r.interessados.desistiram)],
    ["Leads em aberto hoje", inteiro(r.interessados.emAberto)],
  ];
  for (const [rotulo, valor] of linhasAndamento) {
    texto(rotulo, margem, y, normal, 10);
    direita(valor, margem + largura, y, negrito, 10);
    y -= 16;
  }

  // Barras horizontais: rótulo à esquerda, barra proporcional e valor à direita.
  function barras(titulo: string, itens: { nome: string; valor: number; rotulo: string }[], limite = 8) {
    if (itens.length === 0) return;
    const lista = itens.length > limite
      ? [...itens.slice(0, limite - 1), { nome: "Outros", valor: itens.slice(limite - 1).reduce((s, x) => s + x.valor, 0), rotulo: "" }]
      : itens;
    if (lista.at(-1)?.nome === "Outros" && !lista.at(-1)!.rotulo) {
      const o = lista.at(-1)!;
      o.rotulo = itens[0].rotulo.startsWith("R$") ? real(o.valor) : inteiro(o.valor);
    }
    secao(titulo, 30 + lista.length * 18);
    const max = Math.max(...lista.map((x) => x.valor), 1);
    const colNome = 170;
    const colValor = 90;
    const larguraBarra = largura - colNome - colValor - 10;
    for (const item of lista) {
      espaco(18);
      let nome = limpar(item.nome);
      while (larguraDe(nome, normal, 9.5) > colNome - 8 && nome.length > 4) nome = nome.slice(0, -2);
      if (nome !== limpar(item.nome)) nome = `${nome.trimEnd()}...`;
      texto(nome, margem, y, normal, 9.5);
      const w = Math.max((item.valor / max) * larguraBarra, item.valor > 0 ? 2 : 0);
      pagina.drawRectangle({ x: margem + colNome, y: y - 2, width: w, height: 10, color: AZUL });
      direita(item.rotulo, margem + largura, y, negrito, 9.5);
      y -= 18;
    }
  }

  const contagem = (l: { nome: string; n: number }[]) => l.map((x) => ({ nome: x.nome, valor: x.n, rotulo: inteiro(x.n) }));
  const valores = (l: { nome: string; n: number; total: number }[]) =>
    l.map((x) => ({ nome: `${x.nome} (${x.n})`, valor: Number(x.total), rotulo: real(Number(x.total)) }));

  barras("Matrículas por curso", contagem(r.doMes.por_curso));
  barras("Faturamento por vendedor", valores(r.doMes.por_vendedor));
  barras("Faturamento por polo", valores(r.doMes.por_polo));
  barras(
    "Pagamentos por forma",
    r.doMes.por_forma.map((f) => ({
      nome: `${FORMA_PAGAMENTO[f.forma as keyof typeof FORMA_PAGAMENTO] ?? f.forma} (${f.n})`,
      valor: Number(f.total),
      rotulo: real(Number(f.total)),
    })),
  );
  barras("Como conheceram a escola", contagem(r.doMes.como_conheceu));
  barras("Cidades", contagem(r.doMes.por_cidade), 6);
  barras("Bairros", contagem(r.doMes.por_bairro ?? []), 6);
  barras("Faixa de idade", contagem(r.doMes.por_idade));

  // Últimos 12 meses
  const meses = r.doze.por_mes;
  secao("Últimos 12 meses", 150);
  const altura = 90;
  const base = y - altura;
  const maxM = Math.max(...meses.map((m) => m.matriculas), 1);
  const passo = largura / Math.max(meses.length, 1);
  meses.forEach((m, i) => {
    const h = (m.matriculas / maxM) * (altura - 14);
    const x = margem + i * passo + passo * 0.2;
    const w = passo * 0.6;
    pagina.drawRectangle({ x, y: base, width: w, height: Math.max(h, m.matriculas > 0 ? 1.5 : 0), color: m.mes === r.mes ? MARINHO : AZUL });
    if (m.matriculas > 0) {
      const v = inteiro(m.matriculas);
      texto(v, x + w / 2 - larguraDe(v, negrito, 8) / 2, base + h + 3, negrito, 8);
    }
    const rot = MESES_CURTOS[Number(m.mes.slice(5)) - 1];
    texto(rot, x + w / 2 - larguraDe(rot, normal, 8) / 2, base - 12, normal, 8, CINZA);
  });
  pagina.drawLine({ start: { x: margem, y: base }, end: { x: margem + largura, y: base }, thickness: 0.6, color: LINHA });
  y = base - 26;
  texto("Matrículas por mês (barra escura = mês do relatório).", margem, y, normal, 8.5, CINZA);
  y -= 6;

  // Situação atual de todas as matrículas
  barras(
    "Situação de todas as matrículas hoje",
    (Object.keys(STATUS_MATRICULA) as StatusMatricula[])
      .map((s) => ({ nome: STATUS_MATRICULA[s].rotulo, valor: r.situacaoAtual[s] ?? 0, rotulo: inteiro(r.situacaoAtual[s] ?? 0) }))
      .filter((x) => x.valor > 0),
  );

  // Rodapé em todas as páginas
  const paginas = pdf.getPages();
  paginas.forEach((p, i) => {
    p.drawText(limpar(`UniDiFranco · Relatório de ${nomeDoMes(r.mes)} · Somente números, sem dados de alunos · Página ${i + 1} de ${paginas.length}`), {
      x: margem,
      y: 22,
      size: 7.5,
      font: normal,
      color: CINZA,
    });
  });

  return pdf.save();
}

const PASTA = "RELATÓRIOS";

async function pastaRelatorios(): Promise<string> {
  const achadas = await listarArquivos(
    `name = '${PASTA}' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents and trashed = false`,
  );
  return achadas[0]?.id ?? (await criarPasta(PASTA, "root"));
}

export type ResultadoRelatorio = { ok: true; nome: string; jaExistia?: boolean } | { ok: false; erro: string };

/** Gera o relatório do mês (padrão: o mês que acabou), guarda no Drive e avisa a equipe pelo push. */
export async function gerarESalvarRelatorio(origem: "agendado" | "manual", mes = mesAnterior()): Promise<ResultadoRelatorio> {
  const admin = createAdminClient();
  const nome = `relatorio-${mes}.pdf`;
  try {
    if (!MES_VALIDO.test(mes)) throw new Error("Mês inválido");
    const { data: existe } = await admin.from("relatorios").select("nome").eq("mes", `${mes}-01`).eq("ok", true).maybeSingle();
    if (existe) return { ok: true, nome, jaExistia: true };
    if (!driveConfigurado()) throw new Error("Google Drive não configurado no servidor");

    const conteudo = await gerarRelatorioPdf(await carregarRelatorio(admin, mes));
    const arquivoId = await enviarArquivo({ nome, mimeType: "application/pdf", conteudo, pastaId: await pastaRelatorios() });
    const { error } = await admin.from("relatorios").insert({ mes: `${mes}-01`, ok: true, arquivo_id: arquivoId, nome, origem });
    // Outra chamada ao mesmo tempo já gravou: este arquivo fica como cópia, sem segundo aviso.
    if (error?.code === "23505") return { ok: true, nome, jaExistia: true };

    await avisarEquipe(admin, mes);
    return { ok: true, nome };
  } catch (e) {
    const erro = (e instanceof Error ? e.message : "erro").slice(0, 300);
    await admin.from("relatorios").insert({ mes: MES_VALIDO.test(mes) ? `${mes}-01` : `${mesAnterior()}-01`, ok: false, erro, origem });
    return { ok: false, erro };
  }
}

async function avisarEquipe(admin: ReturnType<typeof createAdminClient>, mes: string) {
  try {
    if (!pushConfigurado()) return;
    const { data } = await admin
      .from("push_inscricoes")
      .select("id, usuario_id, endpoint, p256dh, auth, perfil:perfis!inner(ativo)")
      .eq("perfil.ativo", true);
    const porUsuario = new Map<string, NonNullable<typeof data>>();
    for (const i of data ?? []) porUsuario.set(i.usuario_id, [...(porUsuario.get(i.usuario_id) ?? []), i]);
    for (const [usuarioId, aparelhos] of porUsuario) {
      const r = await enviarPush(aparelhos, {
        titulo: "Relatório do mês pronto",
        texto: `O relatório de ${nomeDoMes(mes)} está no Dashboard e na pasta RELATÓRIOS do Drive.`,
        url: "/dashboard",
        tag: `relatorio-${mes}`,
      });
      await admin.from("push_envios").insert({ usuario_id: usuarioId, dia: hojeISO(), tipo: "relatorio", aparelhos: aparelhos.length, falhas: r.falhas });
    }
  } catch (e) {
    console.error("push relatório:", e instanceof Error ? e.message : "erro");
  }
}
