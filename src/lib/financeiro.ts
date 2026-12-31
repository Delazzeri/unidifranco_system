// Regras do Financeiro sem acesso ao banco (usadas nas telas, nas ações e nos testes).

export const SITUACOES = {
  atrasada: { rotulo: "Atrasadas", um: "Atrasada", classe: "bg-perigo-claro text-perigo" },
  conferir: { rotulo: "A conferir", um: "A conferir", classe: "bg-alerta-claro text-alerta" },
  aberta: { rotulo: "A receber", um: "A receber", classe: "bg-azul-claro text-[#005a8e]" },
  paga: { rotulo: "Recebidas", um: "Recebida", classe: "bg-sucesso-claro text-sucesso" },
  sem_data: { rotulo: "Sem vencimento", um: "Sem vencimento", classe: "bg-[#f1f2f5] text-suave" },
  cancelada: { rotulo: "Canceladas", um: "Cancelada", classe: "bg-[#f1f2f5] text-suave" },
} as const;
export type Situacao = keyof typeof SITUACOES;

const NOMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "aaaa-mm" do endereço; inválido ou ausente = mês de `hoje` ("aaaa-mm-dd"). */
export function lerMes(v: unknown, hoje: string): string {
  return typeof v === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v) ? v : hoje.slice(0, 7);
}

export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function nomeDoMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  return `${NOMES[m - 1]} de ${a}`;
}

/** Primeiro dia do mês e primeiro dia do mês seguinte. */
export function limitesDoMes(mes: string): { de: string; ate: string } {
  return { de: `${mes}-01`, ate: `${somarMeses(mes, 1)}-01` };
}

export function situacaoDespesa(d: { vencimento: string; pago_em: string | null }, hoje: string): "paga" | "vencida" | "aberta" {
  if (d.pago_em) return "paga";
  return d.vencimento < hoje ? "vencida" : "aberta";
}

/** Dia do mês ("aaaa-mm"); dia que não existe vira o último. */
export function diaNoMes(mes: string, dia: number): string {
  const [a, m] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/**
 * Novo "próximo vencimento" de um custo fixo. `abertas`: contas não pagas de hoje em diante, em ordem de vencimento.
 * As dos meses antes do escolhido saem; as outras vão para o novo dia. Data sem mudança mantém o dia da regra (31 continua
 * 31 mesmo quando o próximo vencimento é 28/02).
 */
export function redatarCustoFixo<D extends { id: string; vencimento: string }>(abertas: D[], proximo: string, diaAtual: number) {
  const dia = abertas[0]?.vencimento === proximo ? diaAtual : Number(proximo.slice(8));
  const mes = proximo.slice(0, 7);
  return {
    dia,
    tirar: abertas.filter((d) => d.vencimento.slice(0, 7) < mes),
    mudar: abertas.filter((d) => d.vencimento.slice(0, 7) >= mes).map((d) => ({ ...d, vencimento: diaNoMes(d.vencimento.slice(0, 7), dia) })),
  };
}

/** O que sobra do cartão depois da porcentagem do banco. */
export function valorLiquido(valor: number, taxa: number | null): number {
  return Math.round(valor * (100 - (taxa ?? 0))) / 100;
}

type Base = { forma: string; valor: number; parcelas: number; primeiro_vencimento: string | null };

/**
 * Liga cada pagamento do formulário ao que já existe, para alterar em vez de apagar e criar de novo (as parcelas já
 * recebidas ficam). Primeiro os iguais, depois os da mesma forma. O que não casa entra como novo; o que sobra sai.
 */
export function cruzarPagamentos<A extends Base & { id: string }, N extends Base>(antigos: A[], novos: N[]) {
  const livres = [...antigos];
  const pares: { antigo: A; novo: N }[] = [];
  const tirar = (n: N, igual: (a: A) => boolean) => {
    const i = livres.findIndex((a) => a.forma === n.forma && igual(a));
    if (i < 0) return false;
    pares.push({ antigo: livres.splice(i, 1)[0], novo: n });
    return true;
  };
  const resto = novos.filter(
    (n) => !tirar(n, (a) => a.valor === n.valor && a.parcelas === n.parcelas && a.primeiro_vencimento === n.primeiro_vencimento),
  );
  const incluir = resto.filter((n) => !tirar(n, () => true));
  return { pares, incluir, excluir: livres };
}

/** Texto do WhatsApp com o link do boleto. */
export function mensagemBoleto(b: { nome: string; numero: number; total: number; valor: number; vencimento: string; link: string; atrasado: boolean }): string {
  const p = b.nome.trim().split(/\s+/)[0] ?? "";
  const nome = p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
  const valor = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(b.valor);
  const data = b.vencimento.split("-").reverse().join("/");
  const parcela = b.total > 1 ? ` ${b.numero}/${b.total}` : "";
  return b.atrasado
    ? `Olá, ${nome}! Aqui é da UniDiFranco. O boleto${parcela}, de ${valor}, venceu em ${data} e ainda aparece em aberto para nós. Se já pagou, pode desconsiderar. O link é este:\n\n${b.link}`
    : `Olá, ${nome}! Aqui é da UniDiFranco. Segue o seu boleto${parcela}, de ${valor}, que vence em ${data}:\n\n${b.link}`;
}
