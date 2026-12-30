// Lê os dados do aluno no texto do "Contrato Educacional" da UniDiFranco (modelo do Word, também assinado pelo
// Assine Mais). Sem IA: procura pelos padrões do modelo. O texto vem de `contrato-texto.ts` (PDF ou Word); no PDF
// alguns rótulos saem partidos ("N OME", "C URSO") e certos valores ficam na linha de cima do rótulo, por isso a leitura
// se apoia nos valores ("D N : 8.2.2003", "( x ) EJA Médio"...) e não só nos rótulos.

export type CursoContrato = "fundamental" | "medio" | "medio_fundamental";

export type DadosContrato = {
  nome: string | null;
  nascimento: string | null; // aaaa-mm-dd
  cpf: string | null; // só números
  telefone: string | null; // só números, com DDD
  email: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null; // só números
  curso: CursoContrato | null;
  provaUnica: boolean;
  mesesMaximo: number | null;
  provas: "online" | "presencial" | null;
  preco: number | null;
  forma: "boleto" | "credito" | null;
  entrada: number | null;
  parcelas: number | null;
  valorParcela: number | null;
  condicoes: string | null;
  vencimento: string | null; // aaaa-mm-dd
  dataContrato: string | null; // aaaa-mm-dd
  /** Começo do contrato (dados do aluno), para achar o nome da instituição entre as cadastradas. */
  cabecalho: string;
};

const MESES: Record<string, number> = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
};

const MARCADO = String.raw`\(\s*[xX✓✔]\s*\)\s*`;

function semAcento(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function data(dia: number, mes: number, ano: number): string | null {
  if (ano < 100) ano += ano > 40 ? 1900 : 2000;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function dataPorExtenso(dia: string, mes: string, ano: string): string | null {
  const m = MESES[semAcento(mes.toLowerCase())];
  return m ? data(Number(dia), m, Number(ano)) : null;
}

/** "1.739,00", "199" ou "220," → número. */
function dinheiro(v: string | undefined): number | null {
  if (!v) return null;
  const limpo = v.replace(/\./g, "").replace(/,$/, "").replace(",", ".");
  const n = Number(limpo);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const digitos = (s: string) => s.replace(/\D/g, "");

export function lerContrato(texto: string): DadosContrato {
  const t = texto.replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ");
  const fim = t.search(/\n\s*DO OBJETO\b/);
  const cab = fim > 0 ? t.slice(0, fim) : t.slice(0, 6000);
  const achar = (re: RegExp, onde = cab) => onde.match(re);

  // Nome e nascimento: "Fulano de Tal D N : 8.2.2003" (no Word: "NOME Fulano de Tal D N: 8.2.2003").
  const dn = achar(/^(.*?)\s*D\s*\.?\s*N\s*:\s*(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{2,4})/im);
  const nome = dn?.[1].replace(/^\s*N\s*OME\b\s*/i, "").trim() || null;
  const nascimento = dn ? data(Number(dn[2]), Number(dn[3]), Number(dn[4])) : null;

  const cpfAchado = achar(/\bCPF\b\s*:?\s*([\d][\d .-]{9,16}\d)/i);
  const cpf = cpfAchado && digitos(cpfAchado[1]).length === 11 ? digitos(cpfAchado[1]) : null;

  const tel = achar(/Celular\s*\/?\s*Whats\w*\s*:?\s*([\d(+][\d ().+-]{8,20}\d)/i);
  let telefone = tel ? digitos(tel[1]) : null;
  if (telefone && telefone.length >= 12 && telefone.startsWith("55")) telefone = telefone.slice(2);
  if (telefone && (telefone.length < 10 || telefone.length > 11)) telefone = null;

  const emails = [...cab.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0]).filter((e) => !/unidifranco|assinemais/i.test(e));
  const email = emails[0]?.toLowerCase() ?? null;

  const bairroAchado = achar(/\bBAIRRO\s*:?\s*([^\n]+)/i);
  const bairro = bairroAchado?.[1].replace(/\bMUNIC.*$/i, "").trim() || null;

  const mun = achar(/UNIC[ÍI]PIO\s*\/\s*ESTADO\s*:?\s*([^\n/]+?)\s*\/\s*([A-Za-z]{2})\b/i);
  const cidade = mun?.[1].trim() || null;
  const uf = mun?.[2].toUpperCase() ?? null;

  const cepAchado = achar(/\bCEP\s*:?\s*(\d[\d .-]{6,10}\d)/i);
  const cep = cepAchado && digitos(cepAchado[1]).length === 8 ? digitos(cepAchado[1]) : null;

  const cursoAchado = achar(new RegExp(`${MARCADO}EJA\\s+(Fundamental\\s+e\\s+M[ée]dio|Fundamental|M[ée]dio)`, "i"));
  const curso: CursoContrato | null = !cursoAchado
    ? null
    : /e\s+m/i.test(cursoAchado[1])
      ? "medio_fundamental"
      : /fund/i.test(cursoAchado[1])
        ? "fundamental"
        : "medio";

  const provaUnica = new RegExp(`${MARCADO}M[ÍI]NIMO\\s*30\\s*dias`, "i").test(cab);
  const maximo = achar(new RegExp(`${MARCADO}M[ÁA]XIMO\\s*(\\d{1,2})\\s*MESES`, "i"));
  const provas = new RegExp(`${MARCADO}PROVAS\\s+ONLINE`, "i").test(cab)
    ? "online"
    : new RegExp(`${MARCADO}PROVAS\\s+PRESENCIA`, "i").test(cab)
      ? "presencial"
      : null;

  const preco = dinheiro(achar(/R\s*E\s*[ÇC]\s*O\s+DO\s+C?\s*URSO\s*R\$\s*:?\s*([\d.]+(?:,\d{0,2})?)/i)?.[1]);
  const forma = new RegExp(`${MARCADO}PAGTO\\s+NO\\s+BOLETO`, "i").test(cab)
    ? "boleto"
    : new RegExp(`${MARCADO}PAGTO\\s+NO\\s+CART`, "i").test(cab)
      ? "credito"
      : null;
  // Condições preenchidas (as do campo vazio ficam "xxxxxxxxx").
  const condicoes =
    [...cab.matchAll(/CONDI[ÇC][ÕO]ES\s*:\s*([^\n]*)/gi)]
      .map((m) => m[1].replace(/\(\s*[xX ]?\s*\)\s*PAGTO.*$/i, "").trim().replace(/,$/, ""))
      .find((c) => c && !/^x+$/i.test(c)) ?? null;
  const entrada = dinheiro(condicoes?.match(/entrada\s*(?:de\s*)?R\$\s*([\d.]+(?:,\d{0,2})?)/i)?.[1]);
  const parc = condicoes?.match(/(\d{1,2})\s*x\s*(?:de\s*)?R\$\s*([\d.]+(?:,\d{0,2})?)/i);
  const parcelas = parc ? Number(parc[1]) : null;
  const valorParcela = dinheiro(parc?.[2]);

  const venc = achar(/Vencimento\s+das\s+parcelas[^:\n]*:\s*(\d{1,2})\s+(?:de\s+)?([A-Za-zçÇ]+)\s+(?:de\s+)?(\d{4})/i);
  const vencimento = venc ? dataPorExtenso(venc[1], venc[2], venc[3]) : null;

  // Data do contrato: "Cachoeirinha/RS, 10 novembro de 2026", no fim.
  const assinatura = [...t.matchAll(/[A-Za-zÀ-ú ]+\/[A-Z]{2}\s*,\s*(\d{1,2})\s+(?:de\s+)?([A-Za-zçÇ]+)\s+(?:de\s+)?(\d{4})/g)].at(-1);
  const dataContrato = assinatura ? dataPorExtenso(assinatura[1], assinatura[2], assinatura[3]) : null;

  return {
    nome,
    nascimento,
    cpf,
    telefone,
    email,
    bairro,
    cidade,
    uf,
    cep,
    curso,
    provaUnica,
    mesesMaximo: maximo ? Number(maximo[1]) : null,
    provas,
    preco,
    forma,
    entrada,
    parcelas,
    valorParcela,
    condicoes,
    vencimento,
    dataContrato,
    cabecalho: cab,
  };
}

/** Quantos dados do aluno vieram (para saber se o arquivo era mesmo o contrato com texto). */
export function camposAchados(d: DadosContrato): number {
  return [d.nome, d.nascimento, d.cpf, d.telefone, d.email, d.cidade, d.cep, d.curso].filter(Boolean).length;
}

/** Valor total: o preço escrito; sem ele, entrada + parcelas. */
export function totalDoContrato(d: DadosContrato): number | null {
  if (d.preco) return d.preco;
  if (d.parcelas && d.valorParcela) return Math.round(((d.entrada ?? 0) + d.parcelas * d.valorParcela) * 100) / 100;
  return null;
}
