// Regras de data do aviso de aniversário. Puro e sem importações, para os testes (npm test).
// Datas no formato do banco ("aaaa-mm-dd"); "hoje" é o dia em São Paulo.

/** Dias de atraso em que o aniversário ainda fica no sino; depois vira "Não feito" em Registros. */
export const ANIVERSARIO_DIAS_ABERTO = 3;

/** Último aniversário até `hoje` (inclusive), "aaaa-mm-dd". Quem nasceu em 29/02 comemora em 28/02 nos anos comuns. */
export function ultimoAniversario(nascimento: string, hoje: string): string {
  const em = (ano: number) => {
    const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
    const md = nascimento.slice(5) === "02-29" && !bissexto ? "02-28" : nascimento.slice(5);
    return `${ano}-${md}`;
  };
  const ano = Number(hoje.slice(0, 4));
  return em(ano) <= hoje ? em(ano) : em(ano - 1);
}

/** Faz aniversário em `hoje` ("aaaa-mm-dd")? */
export function fazAniversario(nascimento: string, hoje: string): boolean {
  return ultimoAniversario(nascimento, hoje) === hoje;
}

/** Dias entre duas datas "aaaa-mm-dd" (nunca negativo). */
export function diasDesde(de: string, ate: string): number {
  return Math.max(0, Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000));
}

/** Último aniversário de cada aluno com matrícula não cancelada, se foi depois do cadastro (antes não havia aviso). */
export function aniversarios<A extends { id: string; nascimento: string | null; criado_em: string; matriculas: { status: string }[] }>(
  alunos: A[],
  hoje: string,
) {
  return alunos.flatMap((a) => {
    if (!a.nascimento || !a.matriculas.some((m) => m.status !== "cancelado")) return [];
    const dia = ultimoAniversario(a.nascimento, hoje);
    if (dia < a.criado_em.slice(0, 10)) return [];
    return [{ aluno: a, dia, atraso: diasDesde(dia, hoje), chave: `aniversario-${a.id}-${dia.slice(0, 4)}` }];
  });
}
