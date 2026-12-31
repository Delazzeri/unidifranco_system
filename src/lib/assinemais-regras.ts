// Regras da ligação com a Assine Mais, sem rede nem banco (testadas em testes/assinemais.test.mjs).

export type Signatario = {
  id: number;
  signatoryName: string;
  signatoryStatusCode: string; // PENDING | DONE
  signatoryStatusDate: string | null;
  signatoryLink: string | null;
};
export type Solicitacao = {
  id: number;
  description: string;
  requestStatusCode: string; // CREATED | WAITING_FOR_SIGNATURES | PARTIALLY_SIGNED | FULLY_SIGNED | CANCELLED
  requestStatusDate: string | null;
  signatories: Signatario[] | null;
};
export type Saldo = { status: string; amount: number; amountMax: number; validityStartTime: string; validityEndTime: string };
export type PessoaQueAssina = { nome: string; cpf: string; telefone: string | null; email: string | null };

export type SituacaoContrato = "preparado" | "aguardando" | "assinado" | "cancelado";

/** Só "assinado" com todas as assinaturas. Situação que o sistema não conhece vira erro, nunca "assinado". */
export function situacaoContrato(s: Pick<Solicitacao, "requestStatusCode">): SituacaoContrato {
  switch (s.requestStatusCode) {
    case "CREATED":
      return "preparado";
    case "WAITING_FOR_SIGNATURES":
    case "PARTIALLY_SIGNED":
      return "aguardando";
    case "FULLY_SIGNED":
      return "assinado";
    case "CANCELLED":
      return "cancelado";
    default:
      throw new Error("Situação desconhecida na Assine Mais.");
  }
}

/** Contratos que ainda cabem no plano hoje (`amount` é o que já foi usado). */
export function saldoRestante(saldos: Saldo[], agora: Date): number {
  return saldos
    .filter((s) => s.status === "ACTIVE" && new Date(s.validityStartTime) <= agora && agora <= new Date(s.validityEndTime))
    .reduce((total, s) => total + Math.max(0, s.amountMax - s.amount), 0);
}

/** Dados de quem assina no formato da API: telefone com +55 e CPF com pontos. */
export function corpoSignatario(p: PessoaQueAssina) {
  const fone = p.telefone?.replace(/\D/g, "") ?? "";
  const comPais = fone.length === 10 || fone.length === 11 ? `+55${fone}` : fone.length > 11 ? `+${fone}` : undefined;
  return {
    signatoryName: p.nome,
    signatoryDocument: p.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4"),
    signatoryMobilePhone: comPais,
    signatoryEmail: p.email || undefined,
  };
}
