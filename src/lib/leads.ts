// Leads (CRM): etapas do funil, prazos de retorno e mensagens prontas de WhatsApp. Puro, sem imports: usado no
// servidor, no navegador e nos testes. No banco a tabela continua `interessados`.

export const ABERTAS = ["novo", "conversa", "proposta", "matricular"] as const;
export type EtapaAberta = (typeof ABERTAS)[number];
export type Etapa = EtapaAberta | "matriculou" | "desistiu";

export const ETAPAS: Record<Etapa, { rotulo: string; cor: string }> = {
  novo: { rotulo: "Novo", cor: "bg-azul-claro text-azul" },
  conversa: { rotulo: "Em conversa", cor: "bg-alerta-claro text-alerta" },
  proposta: { rotulo: "Proposta enviada", cor: "bg-[#f0eaf8] text-[#5b2a8c]" },
  matricular: { rotulo: "Vai matricular", cor: "bg-[#eceefb] text-marinho" },
  matriculou: { rotulo: "Matriculou", cor: "bg-sucesso-claro text-sucesso" },
  desistiu: { rotulo: "Desistiu", cor: "bg-fundo text-suave" },
};

export function etapaAberta(e: string): e is EtapaAberta {
  return (ABERTAS as readonly string[]).includes(e);
}

/** Lead novo sem contato em 1 dia e lead em aberto parado há 3 dias (sem retorno marcado) pedem retorno. */
export const DIAS_NOVO = 1;
export const DIAS_PARADO = 3;

function dia(instante: string) {
  return new Date(instante).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}
function somar(data: string, n: number) {
  return new Date(Date.parse(`${data}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
}

/** Quando o lead pede contato: a data marcada ou, sem ela, o prazo automático. `desde` pode ser no futuro. */
export function cobranca(l: { situacao: string; retorno: string | null; ultimoContato: string }): { desde: string; motivo: "marcado" | "novo" | "parado" } | null {
  if (!etapaAberta(l.situacao)) return null;
  if (l.retorno) return { desde: l.retorno, motivo: "marcado" };
  const ultimo = dia(l.ultimoContato);
  return l.situacao === "novo" ? { desde: somar(ultimo, DIAS_NOVO), motivo: "novo" } : { desde: somar(ultimo, DIAS_PARADO), motivo: "parado" };
}

/** Dos leads que entraram no mês ("aaaa-mm"), quantos já se matricularam. */
export function conversaoDoMes(leads: { criadoEm: string; situacao: string }[], mes: string) {
  const doMes = leads.filter((l) => dia(l.criadoEm).slice(0, 7) === mes);
  const matricularam = doMes.filter((l) => l.situacao === "matriculou").length;
  return { total: doMes.length, matricularam, porcento: doMes.length ? Math.round((matricularam / doMes.length) * 100) : null };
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
