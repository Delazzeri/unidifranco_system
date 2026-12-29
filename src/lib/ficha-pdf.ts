import "server-only";

import { textoComoConheceu } from "@/lib/como-conheceu";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  PROVAS,
  STATUS_MATRICULA,
  formatarCPF,
  formatarData,
  formatarMoeda,
  formatarTelefone,
  nomeDoCurso,
  numeroMatricula,
} from "@/lib/formatos";
import { descreverPagamento } from "@/lib/pagamentos";
import { carregarExigencias, documentosParaFicha, exigenciasDoAluno } from "@/lib/exigencias";

type Cliente = SupabaseClient<Database>;

// Mesmo conteúdo da ficha de impressão (/alunos/[id]/imprimir). Nunca inclui a senha da plataforma.
export async function carregarDadosFicha(supabase: Cliente, alunoId: string) {
  const [{ data: aluno }, { data: matriculas }, { data: tipos }, { data: documentos }, { data: pagamentos }, exigencias] =
    await Promise.all([
      supabase.from("alunos").select("*, origem:origens!alunos_origem_id_fkey(nome), detalhe:origens!alunos_origem_detalhe_fkey(nome)").eq("id", alunoId).maybeSingle(),
      supabase
        .from("matriculas")
        .select(
          "curso_id, status, data_inicio, liberacao_login, periodo_plataforma_meses, prazo_min_conclusao, prazo_max_conclusao, nivelamento, plataforma_email, data_conclusao, instituicao_certificadora, preco, provas, prova_unica, data_prova, curso:cursos(nome, modalidade), habilitacao:habilitacoes(nome), polo:polos(nome), instituicao:instituicoes_certificadoras(nome), vendedor:vendedores(nome)",
        )
        .eq("aluno_id", alunoId)
        .order("data_inicio"),
      supabase.from("tipos_documento").select("id, nome").order("nome"),
      supabase.from("documentos").select("tipo_id, status, enviado_em").eq("aluno_id", alunoId),
      supabase.from("pagamentos").select("forma, valor, parcelas, primeiro_vencimento, cobranca").eq("aluno_id", alunoId).order("criado_em"),
      carregarExigencias(supabase),
    ]);
  if (!aluno) return null;
  return { aluno, matriculas: matriculas ?? [], tipos: tipos ?? [], documentos: documentos ?? [], pagamentos: pagamentos ?? [], exigencias };
}

type Dados = NonNullable<Awaited<ReturnType<typeof carregarDadosFicha>>>;

// As fontes padrão do PDF só têm o alfabeto latino (WinAnsi): troca o que não couber.
function limpar(texto: string): string {
  return texto
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e\xa0-\xff\u2022]/g, "");
}

const MARINHO = rgb(0, 23 / 255, 128 / 255);
const CINZA = rgb(0.42, 0.45, 0.52);
const LINHA = rgb(0.85, 0.88, 0.92);

export async function gerarFichaPdf(d: Dados): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Ficha - ${d.aluno.nome}`);
  pdf.setAuthor("UniDiFranco");
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);

  const A4: [number, number] = [595.28, 841.89];
  const margem = 30;
  const largura = A4[0] - margem * 2;
  let pagina: PDFPage = pdf.addPage(A4);
  let y = A4[1] - margem;

  function novaPaginaSePreciso(altura: number) {
    if (y - altura < margem + 16) {
      pagina = pdf.addPage(A4);
      y = A4[1] - margem;
    }
  }

  function texto(t: string, x: number, yy: number, fonte: PDFFont, tamanho: number, cor = rgb(0, 0, 0)) {
    pagina.drawText(limpar(t), { x, y: yy, size: tamanho, font: fonte, color: cor });
  }

  // Quebra o texto em linhas que caibam na largura dada.
  function quebrar(t: string, fonte: PDFFont, tamanho: number, max: number): string[] {
    const palavras = limpar(t).split(/\s+/);
    const linhas: string[] = [];
    let atual = "";
    for (const p of palavras) {
      const tentativa = atual ? `${atual} ${p}` : p;
      if (fonte.widthOfTextAtSize(tentativa, tamanho) > max && atual) {
        linhas.push(atual);
        atual = p;
      } else atual = tentativa;
    }
    if (atual) linhas.push(atual);
    return linhas.length ? linhas : ["-"];
  }

  function secao(titulo: string) {
    novaPaginaSePreciso(30);
    y -= 15;
    texto(titulo, margem, y, negrito, 10, MARINHO);
    y -= 4;
    pagina.drawLine({ start: { x: margem, y }, end: { x: margem + largura, y }, thickness: 0.6, color: LINHA });
    y -= 2;
  }

  // Grade de 4 colunas, rótulo pequeno em cima e valor embaixo. O terceiro item diz quantas
  // colunas o campo ocupa (true = a linha inteira).
  function grade(campos: [string, string | null | undefined, (boolean | number)?][]) {
    const COLUNAS = 4;
    const coluna = largura / COLUNAS;
    let col = 0;
    let alturaLinha = 0;
    const fecharLinha = () => {
      y -= alturaLinha;
      col = 0;
      alturaLinha = 0;
    };
    for (const [rotulo, valor, tamanho] of campos) {
      const ocupa = tamanho === true ? COLUNAS : typeof tamanho === "number" ? tamanho : 1;
      if (col + ocupa > COLUNAS) fecharLinha();
      const w = coluna * ocupa - 8;
      const linhas = quebrar(valor || "-", negrito, 8.5, w);
      const altura = 9 + linhas.length * 10 + 4;
      if (col === 0) novaPaginaSePreciso(altura);
      const x = margem + col * coluna;
      texto(rotulo.toUpperCase(), x, y - 8, normal, 6.5, CINZA);
      linhas.forEach((l, i) => texto(l, x, y - 18 - i * 10, negrito, 8.5));
      alturaLinha = Math.max(alturaLinha, altura);
      col += ocupa;
      if (col >= COLUNAS) fecharLinha();
    }
    if (col > 0) fecharLinha();
  }

  // Cabeçalho
  texto("UniDiFranco", margem, y - 15, negrito, 16, MARINHO);
  texto("Ficha do aluno", margem + largura - negrito.widthOfTextAtSize("Ficha do aluno", 12), y - 10, negrito, 12, MARINHO);
  const num = `Matrícula nº ${numeroMatricula(d.aluno.matricula_numero)}`;
  texto(num, margem + largura - normal.widthOfTextAtSize(limpar(num), 8.5), y - 22, normal, 8.5);
  y -= 28;
  pagina.drawLine({ start: { x: margem, y }, end: { x: margem + largura, y }, thickness: 1.5, color: MARINHO });

  const a = d.aluno;
  secao("Dados pessoais");
  grade([
    ["Nome completo", a.nome, 2],
    ["CPF", formatarCPF(a.cpf)],
    ["Nascimento", formatarData(a.nascimento)],
    ["WhatsApp", formatarTelefone(a.telefone)],
    ["E-mail", a.email],
    ["Cidade/UF", a.cidade ? `${a.cidade}/${a.uf ?? ""}` : null],
    ["Bairro", a.bairro],
    ["CEP", a.cep ? `${a.cep.slice(0, 5)}-${a.cep.slice(5)}` : null],
    ["Gênero", a.genero],
    ["Como conheceu", textoComoConheceu(a)],
  ]);

  d.matriculas.forEach((m, i) => {
    secao(`Curso${d.matriculas.length > 1 ? ` ${i + 1}` : ""}: ${nomeDoCurso(m)}`);
    grade([
      ["Modalidade", m.curso?.modalidade],
      ["Situação", STATUS_MATRICULA[m.status].rotulo],
      ["Polo", m.polo?.nome],
      ["Intermediadora", m.instituicao?.nome],
      ["Certificadora", m.instituicao_certificadora],
      ["Vendedor", m.vendedor?.nome],
      ["Provas", m.provas ? PROVAS[m.provas] : null],
      ["Contrato", formatarData(m.data_inicio)],
      ...((m.prova_unica
        ? [
            ["Modalidade da matrícula", "Somente prova única"],
            ["Data da prova", formatarData(m.data_prova)],
            ["Precisa de nivelamento", m.nivelamento ? "Sim" : "Não"],
          ]
        : [
            ["Liberação do login", formatarData(m.liberacao_login)],
            ["Acesso à plataforma", m.periodo_plataforma_meses === 0 ? "Sem acesso" : m.periodo_plataforma_meses ? `${m.periodo_plataforma_meses} meses` : null],
            ["Prazo mínimo", formatarData(m.prazo_min_conclusao)],
            ["Prazo máximo", formatarData(m.prazo_max_conclusao)],
            ["Precisa de nivelamento", m.nivelamento ? "Sim" : "Não"],
            ["Login da plataforma", m.plataforma_email],
          ]) as [string, string | null][]),
      ["Conclusão", formatarData(m.data_conclusao)],
      ["Valor", formatarMoeda(m.preco)],
    ]);
  });

  const total = d.matriculas.filter((m) => m.status !== "cancelado").reduce((s, m) => s + (m.preco ?? 0), 0);
  secao("Financeiro");
  grade([
    ["Total", formatarMoeda(total)],
    ...(d.pagamentos.length === 0
      ? ([["Forma de pagamento", null]] as [string, null][])
      : d.pagamentos.map(
          (p, i) =>
            [
              d.pagamentos.length > 1 ? `Pagamento ${i + 1}` : "Pagamento",
              [
                descreverPagamento(p),
                p.primeiro_vencimento ? `1º venc. ${formatarData(p.primeiro_vencimento)}` : "",
                p.cobranca ? `cobrança: ${p.cobranca}` : "",
              ]
                .filter(Boolean)
                .join(" · "),
              2,
            ] as [string, string, number],
        )),
    ...(a.pagamento_observacao ? ([["Observações do pagamento", a.pagamento_observacao, true]] as [string, string, boolean][]) : []),
  ]);

  if (a.observacao) {
    secao("Observações");
    for (const paragrafo of a.observacao.split(/\r?\n/)) {
      for (const l of quebrar(paragrafo || " ", normal, 8.5, largura)) {
        novaPaginaSePreciso(11);
        y -= 11;
        texto(l, margem, y, normal, 8.5);
      }
    }
    y -= 2;
  }

  const entregues = new Map(d.documentos.filter((x) => x.status !== "pendente").map((x) => [x.tipo_id, x]));
  const docs = documentosParaFicha(exigenciasDoAluno(d.exigencias, d.matriculas, new Set(entregues.keys())), d.tipos, entregues);
  secao("Documentos");
  if (docs.length === 0) {
    y -= 12;
    texto("Nenhum documento exigido ou entregue.", margem, y, normal, 8.5);
  }
  docs.forEach((t, i) => {
    const col = i % 2;
    if (col === 0) {
      novaPaginaSePreciso(12);
      y -= 12;
    }
    const x = margem + col * (largura / 2);
    pagina.drawRectangle({ x, y: y - 1.5, width: 7.5, height: 7.5, borderColor: rgb(0, 0, 0), borderWidth: 0.7 });
    if (t.entregue) texto("X", x + 1.6, y - 0.3, negrito, 6.5);
    const rotulo = quebrar(`${t.nome} ${t.entregue ? (t.data ? `(${formatarData(t.data)})` : "") : "(pendente)"}`, normal, 8.5, largura / 2 - 16)[0];
    texto(rotulo, x + 12, y, normal, 8.5);
  });

  // Assinaturas e rodapé
  novaPaginaSePreciso(50);
  y -= 38;
  const meia = largura / 2 - 20;
  pagina.drawLine({ start: { x: margem, y }, end: { x: margem + meia, y }, thickness: 0.8 });
  pagina.drawLine({ start: { x: margem + largura - meia, y }, end: { x: margem + largura, y }, thickness: 0.8 });
  texto("Assinatura do aluno", margem + meia / 2 - normal.widthOfTextAtSize("Assinatura do aluno", 8) / 2, y - 10, normal, 8);
  texto("UniDiFranco", margem + largura - meia / 2 - normal.widthOfTextAtSize("UniDiFranco", 8) / 2, y - 10, normal, 8);

  for (const p of pdf.getPages()) {
    p.drawText(limpar("Instagram @unidifranco · www.unidifranco.com.br · facebook.com/unidifranco"), {
      x: margem,
      y: 16,
      size: 7,
      font: normal,
      color: CINZA,
    });
  }

  return pdf.save();
}
