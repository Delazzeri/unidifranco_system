// Métricas do Financeiro (etapa 6): contas e avaliação, sem banco. Usado na tela e nos testes.

/** A conta começa aqui (decisão do usuário): antes não havia despesas lançadas. */
export const INICIO_METRICAS = "2027-01";
/** Com menos que isso, um caso só muda tudo: não dá para dizer se está bom ou ruim. */
export const MINIMO_ALUNOS = 5;
export const MINIMO_LEADS = 10;

export type Metricas = {
  alunos_novos: number;
  sem_pagamento: number;
  aquisicao: number;
  recebido_novos: number;
  a_receber_novos: number;
  cartao_sem_taxa: number;
  leads: number;
  leads_matriculados: number;
  origens: { nome: string; leads: number; matriculados: number }[];
  meses: { mes: string; entrou: number; saiu: number }[];
};

export type Nivel = "bom" | "medio" | "ruim" | "cedo";

const porNota = (v: number, bom: number, medio: number): Nivel => (v >= bom ? "bom" : v >= medio ? "medio" : "ruim");

export function calcular(m: Metricas) {
  const cac = m.alunos_novos > 0 && m.aquisicao > 0 ? m.aquisicao / m.alunos_novos : null;
  const ltv = m.alunos_novos > 0 ? m.recebido_novos / m.alunos_novos : null;
  // Quantos reais voltaram para cada real gasto para trazer o aluno.
  const retorno = cac !== null && ltv !== null ? ltv / cac : null;
  const conversao = m.leads > 0 ? (m.leads_matriculados / m.leads) * 100 : null;
  const entrou = m.meses.reduce((s, x) => s + x.entrou, 0);
  const saiu = m.meses.reduce((s, x) => s + x.saiu, 0);
  const sobra = entrou - saiu;
  const margem = entrou > 0 ? (sobra / entrou) * 100 : null;
  const poucos = m.alunos_novos < MINIMO_ALUNOS;
  return {
    cac,
    ltv,
    aReceber: m.alunos_novos > 0 ? m.a_receber_novos / m.alunos_novos : null,
    retorno,
    conversao,
    entrou,
    saiu,
    sobra,
    margem,
    nivelRetorno: (retorno === null || poucos ? "cedo" : porNota(retorno, 3, 1)) as Nivel,
    nivelConversao: (conversao === null || m.leads < MINIMO_LEADS ? "cedo" : porNota(conversao, 20, 10)) as Nivel,
    // Sem despesa lançada, sobrar tudo não quer dizer nada.
    nivelSobra: (saiu === 0 ? "cedo" : margem === null ? "ruim" : porNota(margem, 20, 0)) as Nivel,
  };
}
