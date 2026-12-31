// Regras da ligação com o Asaas, sem rede nem banco (testadas em testes/asaas.test.mjs).

export type Cobranca = {
  id: string;
  customer: string;
  value: number;
  /** Valor do boleto quando o aluno pagou outro (juros e multa por atraso): `value` passa a ser o que foi pago. */
  originalValue?: number | null;
  netValue: number | null;
  status: string;
  billingType: string;
  dueDate: string;
  originalDueDate: string | null;
  paymentDate: string | null;
  clientPaymentDate: string | null;
  invoiceUrl: string | null;
  externalReference: string | null;
  deleted: boolean;
};
export type ParcelaAsaas = { id: string; valor: number; vencimento: string | null; pago_em: string | null; asaas_id: string | null };
export type ItemAsaas = {
  id: string;
  asaas_id: string | null;
  asaas_link: string | null;
  tarifa: number | null;
  vencimento: string | null;
  pago_em: string | null;
};

const PAGA = new Set(["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH", "DUNNING_RECEIVED"]);
const ABERTA = new Set(["PENDING", "OVERDUE", "DUNNING_REQUESTED"]);

export const estaPaga = (c: Cobranca) => !c.deleted && PAGA.has(c.status);

/** O que gravar na parcela para ela ficar igual à cobrança. Cobrança cancelada no Asaas desliga a parcela. */
export function itemDaCobranca(parcela: ParcelaAsaas, c: Cobranca, hoje: string): ItemAsaas {
  if (c.deleted) return { id: parcela.id, asaas_id: null, asaas_link: null, tarifa: null, vencimento: null, pago_em: null };
  const paga = estaPaga(c);
  return {
    id: parcela.id,
    asaas_id: c.id,
    asaas_link: c.invoiceUrl,
    tarifa: paga && c.netValue !== null ? Math.max(0, Math.round((c.value - c.netValue) * 100) / 100) : null,
    vencimento: c.dueDate,
    pago_em: paga ? (c.clientPaymentDate ?? c.paymentDate ?? hoje) : null,
  };
}

/**
 * Descobre qual cobrança é de qual parcela de um mesmo aluno, da pista mais forte para a mais fraca:
 * referência do sistema; mesmo valor e vencimento; mesmo valor e mês; e, para parcela sem vencimento, a ordem, só quando
 * a quantidade é a mesma. Entre cobranças iguais, a paga vem primeiro. Parcela já recebida aqui com cobrança aberta lá não é ligada (vai em `divergentes`).
 */
export function casarCobrancas(parcelas: ParcelaAsaas[], cobrancas: Cobranca[]) {
  let ps = [...parcelas].sort((a, b) => (a.vencimento ?? "").localeCompare(b.vencimento ?? ""));
  let cs = cobrancas
    .filter((c) => !c.deleted && (PAGA.has(c.status) || ABERTA.has(c.status)))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
  const pares: { parcela: ParcelaAsaas; cobranca: Cobranca }[] = [];
  const divergentes: { parcela: ParcelaAsaas; cobranca: Cobranca }[] = [];
  const perto = (a: number, b: number) => Math.abs(a - b) <= 0.12; // centavos da divisão ficam na última parcela
  const doBoleto = (c: Cobranca) => c.originalValue ?? c.value;
  const ligar = (parcela: ParcelaAsaas, cobranca: Cobranca) => {
    ps = ps.filter((p) => p !== parcela);
    cs = cs.filter((c) => c !== cobranca);
    (parcela.pago_em && !parcela.asaas_id && !estaPaga(cobranca) ? divergentes : pares).push({ parcela, cobranca });
  };
  const rodada = (igual: (p: ParcelaAsaas, c: Cobranca) => boolean) => {
    for (const p of [...ps]) {
      const iguais = cs.filter((x) => igual(p, x));
      const c = iguais.find(estaPaga) ?? iguais[0];
      if (c) ligar(p, c);
    }
  };
  rodada((p, c) => p.asaas_id === c.id);
  ps = ps.filter((p) => !p.asaas_id);
  rodada((p, c) => c.externalReference === p.id);
  rodada((p, c) => perto(p.valor, doBoleto(c)) && (p.vencimento === c.dueDate || p.vencimento === c.originalDueDate));
  rodada((p, c) => perto(p.valor, doBoleto(c)) && !!p.vencimento && p.vencimento.slice(0, 7) === (c.originalDueDate ?? c.dueDate).slice(0, 7));
  const semData = ps.filter((p) => !p.vencimento);
  if (semData.length > 0 && semData.length === cs.length && semData.every((p, i) => perto(p.valor, doBoleto(cs[i])))) {
    const alvo = [...cs];
    semData.forEach((p, i) => ligar(p, alvo[i]));
  }
  // Cobrança repetida no Asaas (mesmo valor e mês): se a ligada está em aberto e a que sobrou foi paga, vale a paga.
  for (const par of pares) {
    const aberta = par.cobranca;
    if (estaPaga(aberta) || par.parcela.pago_em) continue;
    const mes = (c: Cobranca) => (c.originalDueDate ?? c.dueDate).slice(0, 7);
    const paga = cs.find((c) => estaPaga(c) && perto(doBoleto(c), doBoleto(aberta)) && mes(c) === mes(aberta));
    if (!paga) continue;
    par.cobranca = paga;
    cs = cs.map((c) => (c === paga ? aberta : c));
  }
  return { pares, divergentes, semParcela: cs };
}
