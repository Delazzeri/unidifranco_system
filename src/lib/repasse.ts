// Repasse às instituições intermediadoras: prévia na tela. Quem grava é o banco (função calcular_repasses, mesmas regras).
// Nunca mostrar na ficha impressa nem no ficha.pdf: o aluno recebe esses papéis.

export type ValorRepasse = { instituicao_id: string; curso_id: string; prova_unica: boolean; valor: number };

const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

/** Soma dos cursos de um mesmo contrato. Fundamental e Médio separados pagam juntos o valor de "Médio e fundamental". */
export function preverRepasse(valores: ValorRepasse[], instituicaoId: string, provaUnica: boolean, cursos: { id: string; nome: string; quantidade: number }[]) {
  const valorDe = (cursoId: string | undefined) =>
    valores.find((v) => v.instituicao_id === instituicaoId && v.curso_id === cursoId && v.prova_unica === provaUnica)?.valor ?? null;
  const achar = (nome: string) => cursos.find((c) => simples(c.nome) === nome);
  const fundamental = achar("fundamental");
  const medio = achar("medio");
  const juntos = Math.min(fundamental?.quantidade ?? 0, medio?.quantidade ?? 0);
  let total = 0;
  let semValor = 0;
  const somar = (valor: number | null, n: number) => {
    if (valor === null) semValor += n;
    else total += valor * n;
  };
  if (juntos > 0) somar(valorDe(achar("medio e fundamental")?.id), juntos);
  for (const c of cursos) somar(valorDe(c.id), c.quantidade - (c === fundamental || c === medio ? juntos : 0));
  return { total, semValor };
}
