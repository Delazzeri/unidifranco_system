// Leads (CRM): etapas do funil, prazos de retorno e mensagens prontas de WhatsApp. Puro, sem imports: usado no
// servidor, no navegador e nos testes. No banco a tabela continua `interessados`.

export const ABERTAS = ["novo", "ex_aluno", "conversa", "proposta"] as const;
export type EtapaAberta = (typeof ABERTAS)[number];
export type Etapa = EtapaAberta | "matriculou" | "desistiu";

export const ETAPAS: Record<Etapa, { rotulo: string; cor: string; linha: string }> = {
  novo: { rotulo: "Novo", cor: "bg-azul-claro text-azul", linha: "bg-azul" },
  ex_aluno: { rotulo: "Ex-aluno", cor: "bg-[#dff3f2] text-[#0b6664]", linha: "bg-[#14a3a0]" },
  conversa: { rotulo: "Em conversa", cor: "bg-alerta-claro text-alerta", linha: "bg-[#e0a100]" },
  proposta: { rotulo: "Proposta enviada", cor: "bg-[#f0eaf8] text-[#5b2a8c]", linha: "bg-[#7b45b5]" },
  matriculou: { rotulo: "Matriculou", cor: "bg-sucesso-claro text-sucesso", linha: "bg-sucesso" },
  desistiu: { rotulo: "Desistiu", cor: "bg-perigo-claro text-perigo", linha: "bg-perigo" },
};

export function etapaAberta(e: string): e is EtapaAberta {
  return (ABERTAS as readonly string[]).includes(e);
}

// Nível de cada curso, para saber o próximo (o mesmo da função `nivel_curso` do banco).
const NIVEL: Record<string, number> = { fundamental: 1, medio: 2, "medio e fundamental": 2, tecnico: 3, "tecnico por competencia": 3, graduacao: 4, "pos graduacao": 5 };
const OFERECER: Record<number, string> = { 1: "Médio", 2: "Técnico, Técnico por Competência ou Graduação", 3: "Graduação", 4: "Pós Graduação" };

/** O que oferecer a quem concluiu estes cursos (vale o mais alto); null = não há próximo. */
export function oQueOferecer(cursos: string[]): string | null {
  const niveis = cursos.map((c) => NIVEL[c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()] ?? 0);
  return OFERECER[Math.max(0, ...niveis)] ?? null;
}

/** Lead em aberto sem contato há 3 dias (e sem data marcada) sobe no quadro com uma bolinha. */
export const DIAS_SEM_CONTATO = 3;
/** A contagem começou nesta data (decisão do usuário): contato mais antigo conta a partir dela. */
export const INICIO_CONTAGEM = "2027-01-04";

export function dia(instante: string) {
  return new Date(instante).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}
function somar(data: string, n: number) {
  return new Date(Date.parse(`${data}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
}

/** Quando o lead pede contato: a data marcada ou, sem ela, 3 dias sem contato. `desde` pode ser no futuro. */
export function cobranca(l: { situacao: string; retorno: string | null; ultimoContato: string }): { desde: string; motivo: "marcado" | "parado" } | null {
  if (!etapaAberta(l.situacao)) return null;
  if (l.retorno) return { desde: l.retorno, motivo: "marcado" };
  const ultimo = dia(l.ultimoContato);
  return { desde: somar(ultimo > INICIO_CONTAGEM ? ultimo : INICIO_CONTAGEM, DIAS_SEM_CONTATO), motivo: "parado" };
}

export type ChaveMensagem = "primeiro_contato" | "valores" | "retomar" | "documentos";
export const MENSAGENS: { chave: ChaveMensagem; rotulo: string; quando: string }[] = [
  { chave: "primeiro_contato", rotulo: "Primeiro contato", quando: "Para quem acabou de perguntar." },
  { chave: "valores", rotulo: "Valores", quando: "Passa o preço. O lead vai para “Proposta enviada”." },
  { chave: "retomar", rotulo: "Retomar conversa", quando: "Para quem parou de responder." },
  { chave: "documentos", rotulo: "Documentos", quando: "Pede as fotos para a matrícula." },
];

export const VARIAVEIS = ["nome", "atendente", "curso", "parcelas", "valor_parcela", "formas_pagamento", "documento_1", "documento_2", "documento_3"] as const;

/** Entre chaves e fora da lista (ex.: {preco}): o texto sairia com a chave para o aluno. */
export function variaveisDesconhecidas(texto: string): string[] {
  const usadas = [...texto.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]);
  return [...new Set(usadas.filter((v) => !(VARIAVEIS as readonly string[]).includes(v)))];
}

const FORMAS: Record<string, string> = { pix: "Pix", dinheiro: "dinheiro", debito: "cartão de débito", credito: "cartão de crédito", boleto: "boleto" };
export const FORMAS_PROPOSTA = Object.keys(FORMAS);

function moeda(v: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v).replace(/\u00a0/g, " ");
}
function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1).toLocaleLowerCase("pt-BR");
}
/** "Pix, boleto ou cartão de crédito". */
export function listarFormas(formas: string[]) {
  const nomes = FORMAS_PROPOSTA.filter((f) => formas.includes(f)).map((f) => FORMAS[f]);
  return nomes.length < 2 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} ou ${nomes[nomes.length - 1]}`;
}
/** "10x de R$ 150,00" ou "R$ 1.500,00 à vista". */
export function descreverProposta(parcelas: number | null, valor: number | null): string | null {
  if (!parcelas || !valor) return null;
  return parcelas === 1 ? `${moeda(valor)} à vista` : `${parcelas}x de ${moeda(valor)}`;
}

export type DadosMensagem = {
  nome: string;
  atendente: string;
  curso: string | null;
  parcelas: number | null;
  valorParcela: number | null;
  formas: string[];
  documentos: string[];
};
export type Falta = "curso" | "valor" | "formas";
export const NOME_FALTA: Record<Falta, string> = { curso: "curso", valor: "valor", formas: "formas de pagamento" };

/** Troca as variáveis pelos dados do lead. `falta` = o que precisa ser preenchido antes de abrir a conversa. */
export function montarMensagem(modelo: string, d: DadosMensagem): { texto: string; falta: Falta[] } {
  let t = modelo.replace(/\r\n/g, "\n");
  const falta: Falta[] = [];

  // Sem curso definido, "sobre o curso X" vira "sobre os nossos cursos"; nas outras frases o curso faz falta.
  if (d.curso) t = t.replaceAll("{curso}", d.curso);
  else {
    t = t.replace(/sobre o curso \{curso\}/g, "sobre os nossos cursos");
    if (t.includes("{curso}")) falta.push("curso");
  }

  if (/\{parcelas\}|\{valor_parcela\}/.test(t)) {
    if (!d.parcelas || !d.valorParcela) falta.push("valor");
    else {
      if (d.parcelas === 1) t = t.replaceAll("{parcelas} de {valor_parcela}", `${moeda(d.valorParcela)} à vista`);
      t = t.replaceAll("{parcelas}", `${d.parcelas}x`).replaceAll("{valor_parcela}", moeda(d.valorParcela));
    }
  }
  if (t.includes("{formas_pagamento}")) {
    if (d.formas.length === 0) falta.push("formas");
    else t = t.replaceAll("{formas_pagamento}", listarFormas(d.formas));
  }

  // As linhas {documento_1..3} viram a lista inteira do curso, um por linha, tenha ela 2 ou 5 documentos.
  if (/\{documento_\d\}/.test(t)) {
    const lista = d.documentos.length ? d.documentos : ["Documento de identidade (RG ou CNH)"];
    let posta = false;
    t = t
      .split("\n")
      .flatMap((linha) => {
        if (!/^\s*\{documento_\d\}\s*$/.test(linha)) return [linha];
        if (posta) return [];
        posta = true;
        return lista;
      })
      .join("\n")
      .replace(/\{documento_(\d)\}/g, (_, n: string) => lista[Number(n) - 1] ?? "");
  }

  t = t.replaceAll("{nome}", primeiroNome(d.nome)).replaceAll("{atendente}", primeiroNome(d.atendente) || "a equipe");
  return { texto: t.trim(), falta };
}

export function linkConversa(telefone: string | null, texto?: string): string | null {
  const n = (telefone ?? "").replace(/\D/g, "");
  if (n.length < 10 || n.length > 11) return null;
  return `https://api.whatsapp.com/send?phone=55${n}${texto ? `&text=${encodeURIComponent(texto)}` : ""}`;
}
