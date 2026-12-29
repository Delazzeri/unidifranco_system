// Curso com acesso à plataforma (pedido de 29/12/2026): vem preenchido com 6 meses de acesso, prazo mínimo 3 meses e
// prazo máximo 6 meses depois da liberação do login. Tudo pode ser mudado à mão.

export const MESES_PLATAFORMA_PADRAO = 6;
export const MESES_PRAZO_MIN = 3;
export const MESES_PRAZO_MAX = 6;

/** Soma meses a uma data "aaaa-mm-dd". Dia que não existe no mês final vira o último dia (31/03 + 3 = 30/06). */
export function somarMeses(iso: string, meses: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  const [a, mes, d] = [Number(m[1]), Number(m[2]) - 1 + meses, Number(m[3])];
  const ano = a + Math.floor(mes / 12);
  const mesFinal = ((mes % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(ano, mesFinal + 1, 0)).getUTCDate();
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${ano}-${dois(mesFinal + 1)}-${dois(Math.min(d, ultimo))}`;
}

/** Prazos calculados a partir da liberação do login (vazio sem liberação). */
export function prazosDaLiberacao(liberacao: string | null | undefined) {
  return {
    min: liberacao ? somarMeses(liberacao, MESES_PRAZO_MIN) : "",
    max: liberacao ? somarMeses(liberacao, MESES_PRAZO_MAX) : "",
  };
}
