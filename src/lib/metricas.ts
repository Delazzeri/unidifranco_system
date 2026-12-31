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

export type Alvo = "bom" | "medio" | "ruim";
export type Nivel = Alvo | "cedo";

// Réguas: a partir de quanto é bom e a partir de quanto é médio.
const RETORNO = { bom: 3, medio: 1 }; // vezes o que custou
const CONVERSAO = { bom: 20, medio: 10 }; // %
const MARGEM = { bom: 20, medio: 0 }; // % do que entrou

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
    nivelRetorno: (retorno === null || poucos ? "cedo" : porNota(retorno, RETORNO.bom, RETORNO.medio)) as Nivel,
    nivelConversao: (conversao === null || m.leads < MINIMO_LEADS ? "cedo" : porNota(conversao, CONVERSAO.bom, CONVERSAO.medio)) as Nivel,
    // Sem despesa lançada, sobrar tudo não quer dizer nada.
    nivelSobra: (saiu === 0 ? "cedo" : margem === null ? "ruim" : porNota(margem, MARGEM.bom, MARGEM.medio)) as Nivel,
  };
}

const real = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
const ORDEM: Record<Alvo, number> = { ruim: 0, medio: 1, bom: 2 };
const NOME: Record<Alvo, string> = { ruim: "ruim", medio: "médio", bom: "bom" };

/** O que falta para cada situação. `subir` recebe o alvo; `cair`, o limite de cima do alvo (a régua do nível logo acima). */
function alvos(atual: Nivel, regra: Record<Alvo, string>, falta: string, subir: (a: "bom" | "medio") => string, cair: (acima: "bom" | "medio") => string): Record<Alvo, string> {
  const texto = (a: Alvo) => {
    if (atual === "cedo") return `${regra[a]} ${falta}`;
    if (a === atual) return `É onde está hoje. ${regra[a]}`;
    if (ORDEM[a] > ORDEM[atual]) return `Para ficar ${NOME[a]}: ${subir(a as "bom" | "medio")}`;
    return `Fica ${NOME[a]} se ${cair(a === "medio" ? "bom" : "medio")}`;
  };
  return { bom: texto("bom"), medio: texto("medio"), ruim: texto("ruim") };
}

/** Textos das três situações de cada métrica, com o que falta para mudar de uma para outra. */
export function comoMudar(m: Metricas) {
  const r = calcular(m);
  const cac = r.cac ?? 0;
  const ltv = r.ltv ?? 0;
  const faltamAlunos = Math.max(0, MINIMO_ALUNOS - m.alunos_novos);
  const faltaRetorno = [
    faltamAlunos > 0 && `${faltamAlunos === 1 ? "mais 1 aluno novo" : `mais ${faltamAlunos} alunos novos`}`,
    m.aquisicao === 0 && "uma despesa de Placas paga",
  ].filter(Boolean);
  const regraRetorno = { bom: "O aluno rende 3 vezes ou mais o que custou.", medio: "Rende de 1 a 3 vezes o que custou.", ruim: "Rende menos do que custou." };
  const avaliarRetorno = `Para avaliar, ${faltamAlunos > 1 ? "faltam" : "falta"} ${faltaRetorno.join(" e ")}.`;

  const matriculas = (pct: number) => Math.ceil((pct / 100) * m.leads - 1e-9);
  const faltamLeads = Math.max(0, MINIMO_LEADS - m.leads);

  return {
    cac: alvos(
      r.nivelRetorno,
      regraRetorno,
      avaliarRetorno,
      (a) => (ltv < 1 ? "os alunos novos precisam começar a pagar." : `cada aluno pode custar até ${real(Math.floor(ltv / RETORNO[a]))}. Hoje custa ${real(cac)}.`),
      (a) => `cada aluno passar a custar mais de ${real(ltv / RETORNO[a])}. Hoje custa ${real(cac)}.`,
    ),
    ltv: alvos(
      r.nivelRetorno,
      regraRetorno,
      avaliarRetorno,
      (a) => `cada aluno precisa render ${real(Math.ceil(cac * RETORNO[a]))}. Faltam ${real(Math.ceil(cac * RETORNO[a] - ltv))} por aluno.`,
      (a) => `cada aluno render menos de ${real(cac * RETORNO[a])}. Hoje rende ${real(ltv)}.`,
    ),
    leads: alvos(
      r.nivelConversao,
      { bom: "20% ou mais se matriculam.", medio: "De 10% a 20% se matriculam.", ruim: "Menos de 10% se matriculam." },
      `Para avaliar, ${faltamLeads === 1 ? "falta mais 1 lead" : `faltam mais ${faltamLeads} leads`}.`,
      (a) => {
        const n = matriculas(CONVERSAO[a]) - m.leads_matriculados;
        return `${n === 1 ? "falta 1 matrícula" : `faltam ${n} matrículas`} entre os ${m.leads} leads do período.`;
      },
      (a) => `menos de ${CONVERSAO[a]}% se matricularem. Hoje são ${Math.floor(r.conversao ?? 0)}%.`,
    ),
    sobra: alvos(
      r.nivelSobra,
      { bom: "Sobram 20% ou mais do que entrou.", medio: "Sobram até 20% do que entrou.", ruim: "Saiu mais do que entrou." },
      "Para avaliar, falta uma despesa paga.",
      (a) => {
        const mais = real(Math.ceil(r.saiu / (1 - MARGEM[a] / 100) - r.entrou));
        const menos = Math.ceil(r.saiu - r.entrou * (1 - MARGEM[a] / 100));
        return r.entrou > 0 ? `falta entrar mais ${mais} ou gastar ${real(menos)} a menos.` : `falta entrar ${mais}.`;
      },
      (a) => `gastar mais ${real(r.entrou * (1 - MARGEM[a] / 100) - r.saiu)} sem entrar nada novo.`,
    ),
  };
}
