// Leitura dos pagamentos vindos do formulário (cadastro e edição).
// Uma linha por forma; "combinado" = várias linhas. Parcelas de 1 a 12.
import { Constants } from "@/lib/supabase/database.types";
import { PARCELAVEL, formatarMoeda, lerMoeda } from "@/lib/formatos";

export type Pagamento = {
  forma: (typeof Constants.public.Enums.forma_pagamento)[number];
  valor: number;
  parcelas: number;
  primeiro_vencimento: string | null;
  cobranca: string | null;
};

const FORMAS = Constants.public.Enums.forma_pagamento as readonly string[];

export function lerPagamentos(fd: FormData): { pagamentos: Pagamento[]; erro: string | null } {
  const formas = fd.getAll("pag_forma").map(String);
  const valores = fd.getAll("pag_valor").map(String);
  const parcelas = fd.getAll("pag_parcelas").map(String);
  const vencimentos = fd.getAll("pag_vencimento").map(String);
  const cobrancas = fd.getAll("pag_cobranca").map(String);

  const pagamentos: Pagamento[] = [];
  for (let i = 0; i < formas.length; i++) {
    const forma = formas[i];
    if (!forma) continue;
    if (!FORMAS.includes(forma)) return { pagamentos: [], erro: "Forma de pagamento inválida." };
    const valor = lerMoeda(valores[i] ?? "");
    if (valor === null) return { pagamentos: [], erro: `Informe o valor do pagamento ${i + 1}.` };
    const n = PARCELAVEL.has(forma) ? Number(parcelas[i] || 1) : 1;
    if (!Number.isInteger(n) || n < 1 || n > 12) return { pagamentos: [], erro: "Parcelas: de 1 a 12." };
    const venc = /^\d{4}-\d{2}-\d{2}$/.test(vencimentos[i] ?? "") ? vencimentos[i] : null;
    const cobranca = forma === "boleto" ? (cobrancas[i] ?? "").trim().slice(0, 200) || null : null;
    pagamentos.push({ forma: forma as Pagamento["forma"], valor, parcelas: n, primeiro_vencimento: forma === "boleto" ? venc : null, cobranca });
  }
  if (pagamentos.length > 10) return { pagamentos: [], erro: "No máximo 10 formas de pagamento." };
  return { pagamentos, erro: null };
}

/** Confere se a soma bate com o total dos cursos (quando há total). */
export function conferirSoma(pagamentos: Pagamento[], total: number): string | null {
  if (pagamentos.length === 0) return "Informe ao menos uma forma de pagamento.";
  const soma = Math.round(pagamentos.reduce((s, p) => s + p.valor, 0) * 100) / 100;
  const alvo = Math.round(total * 100) / 100;
  if (alvo > 0 && soma !== alvo) {
    return `A soma dos pagamentos (${formatarMoeda(soma)}) é diferente do total dos cursos (${formatarMoeda(alvo)}).`;
  }
  return null;
}

export function descreverPagamento(p: { forma: string; valor: number; parcelas: number }): string {
  const nomes: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito", boleto: "Boleto" };
  const parcela = p.parcelas > 1 ? ` em ${p.parcelas}x de ${formatarMoeda(Math.round((p.valor / p.parcelas) * 100) / 100)}` : " à vista";
  return `${nomes[p.forma] ?? p.forma}: ${formatarMoeda(p.valor)}${parcela}`;
}
