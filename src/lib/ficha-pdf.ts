import "server-only";

import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  PROVAS,
  STATUS_MATRICULA,
  formatarCPF,
  formatarData,
  formatarDataHora,
  formatarMoeda,
  formatarTelefone,
  numeroMatricula,
} from "@/lib/formatos";
import { descreverPagamento } from "@/lib/pagamentos";

type Cliente = SupabaseClient<Database>;

// Mesmo conteúdo da ficha de impressão (/alunos/[id]/imprimir). Nunca inclui a senha da plataforma.
export async function carregarDadosFicha(supabase: Cliente, alunoId: string) {
  const [{ data: aluno }, { data: matriculas }, { data: tipos }, { data: documentos }, { data: pagamentos }] =
    await Promise.all([
      supabase.from("alunos").select("*").eq("id", alunoId).maybeSingle(),
      supabase
        .from("matriculas")
        .select(
          "status, data_inicio, liberacao_login, periodo_plataforma_meses, prazo_min_conclusao, prazo_max_conclusao, nivelamento, plataforma_email, data_conclusao, preco, provas, curso:cursos(nome, modalidade), polo:polos(nome), instituicao:instituicoes_certificadoras(nome), vendedor:vendedores(nome)",
        )
        .eq("aluno_id", alunoId)
        .order("data_inicio"),
      supabase.from("tipos_documento").select("id, nome, obrigatorio").order("nome"),
      supabase.from("documentos").select("tipo_id, status, enviado_em").eq("aluno_id", alunoId),
      supabase.from("pagamentos").select("forma, valor, parcelas, primeiro_vencimento, cobranca").eq("aluno_id", alunoId).order("criado_em"),
    ]);
  if (!aluno) return null;
  return { aluno, matriculas: matriculas ?? [], tipos: tipos ?? [], documentos: documentos ?? [], pagamentos: pagamentos ?? [] };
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
  const margem = 42;
  const largura = A4[0] - margem * 2;
  let pagina: PDFPage = pdf.addPage(A4);
  let y = A4[1] - margem;

  function novaPaginaSePreciso(altura: number) {
    if (y - altura < margem + 30) {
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
    novaPaginaSePreciso(40);
    y -= 22;
    texto(titulo, margem, y, negrito, 12, MARINHO);
    y -= 6;
    pagina.drawLine({ start: { x: margem, y }, end: { x: margem + largura, y }, thickness: 0.7, color: LINHA });
    y -= 4;
  }

  // Grade de 3 colunas com rótulo pequeno em cima e valor embaixo.
  function grade(campos: [string, string | null | undefined, boolean?][]) {
    const coluna = largura / 3;
    let col = 0;
    let alturaLinha = 0;
    for (const [rotulo, valor, largo] of campos) {
      const w = largo ? largura : coluna - 10;
      if (largo && col > 0) {
        y -= alturaLinha;
        col = 0;
        alturaLinha = 0;
      }
      const linhas = quebrar(valor || "-", negrito, 10, w);
      const altura = 12 + linhas.length * 12 + 6;
      if (col === 0) novaPaginaSePreciso(altura);
      const x = margem + col * coluna;
      texto(rotulo.toUpperCase(), x, y - 10, normal, 7.5, CINZA);
      linhas.forEach((l, i) => texto(l, x, y - 22 - i * 12, negrito, 10));
      alturaLinha = Math.max(alturaLinha, altura);
      col = largo ? 3 : col + 1;
      if (col >= 3) {
        y -= alturaLinha;
        col = 0;
        alturaLinha = 0;
      }
    }
    if (col > 0) y -= alturaLinha;
  }

  // Cabeçalho
  texto("UniDiFranco", margem, y - 18, negrito, 20, MARINHO);
  texto("Ficha do aluno", margem + largura - negrito.widthOfTextAtSize("Ficha do aluno", 14), y - 12, negrito, 14, MARINHO);
  const num = `Matrícula nº ${numeroMatricula(d.aluno.matricula_numero)}`;
  texto(num, margem + largura - normal.widthOfTextAtSize(limpar(num), 10), y - 27, normal, 10);
  y -= 36;
  pagina.drawLine({ start: { x: margem, y }, end: { x: margem + largura, y }, thickness: 1.5, color: MARINHO });

  const a = d.aluno;
  secao("Dados pessoais");
  grade([
    ["Nome completo", a.nome, true],
    ["CPF", formatarCPF(a.cpf)],
    ["Nascimento", formatarData(a.nascimento)],
    ["WhatsApp", formatarTelefone(a.telefone)],
    ["E-mail", a.email],
    ["Cidade/UF", a.cidade ? `${a.cidade}/${a.uf ?? ""}` : null],
    ["Bairro", a.bairro],
    ["CEP", a.cep ? `${a.cep.slice(0, 5)}-${a.cep.slice(5)}` : null],
    ["Gênero", a.genero],
    ["Escolaridade", a.escolaridade],
    ["Como conheceu", a.como_conheceu],
  ]);

  d.matriculas.forEach((m, i) => {
    secao(`Curso${d.matriculas.length > 1 ? ` ${i + 1}` : ""}: ${m.curso?.nome ?? ""}`);
    grade([
      ["Modalidade", m.curso?.modalidade],
      ["Situação", STATUS_MATRICULA[m.status].rotulo],
      ["Polo", m.polo?.nome],
      ["Certificadora", m.instituicao?.nome],
      ["Vendedor", m.vendedor?.nome],
      ["Provas", m.provas ? PROVAS[m.provas] : null],
      ["Contrato", formatarData(m.data_inicio)],
      ["Liberação do login", formatarData(m.liberacao_login)],
      ["Acesso à plataforma", m.periodo_plataforma_meses ? `${m.periodo_plataforma_meses} meses` : null],
      ["Prazo mínimo", formatarData(m.prazo_min_conclusao)],
      ["Prazo máximo", formatarData(m.prazo_max_conclusao)],
      ["Nivelamento", m.nivelamento ? "Sim" : "Não"],
      ["Login da plataforma", m.plataforma_email],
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
              true,
            ] as [string, string, boolean],
        )),
    ...(a.pagamento_observacao ? ([["Observações", a.pagamento_observacao, true]] as [string, string, boolean][]) : []),
  ]);

  const entregues = new Map(d.documentos.filter((x) => x.status !== "pendente").map((x) => [x.tipo_id, x]));
  const docs = d.tipos.filter((t) => t.obrigatorio || entregues.has(t.id));
  secao("Documentos");
  if (docs.length === 0) {
    y -= 14;
    texto("Nenhum documento obrigatório definido.", margem, y, normal, 10);
  }
  docs.forEach((t, i) => {
    const col = i % 2;
    if (col === 0) {
      novaPaginaSePreciso(16);
      y -= 16;
    }
    const x = margem + col * (largura / 2);
    const doc = entregues.get(t.id);
    pagina.drawRectangle({ x, y: y - 2, width: 9, height: 9, borderColor: rgb(0, 0, 0), borderWidth: 0.8 });
    if (doc) texto("X", x + 1.8, y - 0.5, negrito, 8);
    texto(`${t.nome} ${doc ? `(${formatarData(doc.enviado_em)})` : "(pendente)"}`, x + 15, y, normal, 10);
  });

  // Assinaturas e rodapé
  novaPaginaSePreciso(90);
  y -= 70;
  const meia = largura / 2 - 20;
  pagina.drawLine({ start: { x: margem, y }, end: { x: margem + meia, y }, thickness: 0.8 });
  pagina.drawLine({ start: { x: margem + largura - meia, y }, end: { x: margem + largura, y }, thickness: 0.8 });
  texto("Assinatura do aluno", margem + meia / 2 - normal.widthOfTextAtSize("Assinatura do aluno", 9) / 2, y - 12, normal, 9);
  texto("UniDiFranco", margem + largura - meia / 2 - normal.widthOfTextAtSize("UniDiFranco", 9) / 2, y - 12, normal, 9);

  for (const p of pdf.getPages()) {
    p.drawText(limpar(`UniDiFranco · unidifranco@gmail.com · Gerado em ${formatarDataHora(new Date().toISOString())}`), {
      x: margem,
      y: 24,
      size: 8,
      font: normal,
      color: CINZA,
    });
  }

  return pdf.save();
}
