// Formatos de exibição (pt-BR, fuso America/Sao_Paulo) e validações simples.
// Sem dependências de servidor: usado em telas e em server actions.

export const FUSO = "America/Sao_Paulo";

/** "2026-03-14" ou ISO completo → "14/03/2026". Vazio → "—". */
export function formatarData(valor: string | null | undefined): string {
  if (!valor) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [a, m, d] = valor.split("-");
    return `${d}/${m}/${a}`;
  }
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO }).format(new Date(valor));
}

/** Data e hora em São Paulo: "14/03/2026 09:30". */
export function formatarDataHora(valor: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(valor));
}

/** Hoje em São Paulo, no formato do banco: "2026-12-24". */
export function hojeISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date());
}

/** Dias entre hoje (São Paulo) e uma data "aaaa-mm-dd". Negativo = já passou. */
export function diasAte(data: string): number {
  const um = Date.parse(`${hojeISO()}T00:00:00Z`);
  const outro = Date.parse(`${data}T00:00:00Z`);
  return Math.round((outro - um) / 86_400_000);
}

export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

export function formatarCPF(cpf: string): string {
  const d = somenteDigitos(cpf);
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Confere os dígitos verificadores. Recebe com ou sem máscara. */
export function cpfValido(cpf: string): boolean {
  const d = somenteDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

export function formatarTelefone(tel: string | null): string {
  if (!tel) return "—";
  const d = somenteDigitos(tel);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return tel;
}

export function formatarMoeda(valor: number | null): string {
  if (valor === null) return "—";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}

/** "1.234,56" ou "1234.56" → 1234.56. Vazio ou inválido → null. */
export function lerMoeda(texto: string): number | null {
  const limpo = texto.trim().replace(/[R$\s]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Number(normal);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export function numeroMatricula(n: number): string {
  return String(n).padStart(4, "0");
}

export const STATUS_MATRICULA = {
  matriculado: { rotulo: "Matriculado", classe: "bg-[#eceefb] text-marinho" },
  em_curso: { rotulo: "Em curso", classe: "bg-azul-claro text-[#005a8e]" },
  // Na tela (29/12/2026): curso terminado sem o certificado retirado = "Retirar certificado"; tudo certo = "Concluído".
  concluido: { rotulo: "Retirar certificado", classe: "bg-[#f0eaf8] text-[#5b2a8c]" },
  certificado_retirado: { rotulo: "Concluído", classe: "bg-sucesso-claro text-sucesso" },
  trancado: { rotulo: "Trancado", classe: "bg-[#f1f2f5] text-suave" },
  // Abandono: parou sem cancelar; conta como trancado (fica nos totais do Dashboard).
  abandono: { rotulo: "Abandono", classe: "bg-alerta-claro text-alerta" },
  cancelado: { rotulo: "Cancelado", classe: "bg-perigo-claro text-perigo" },
} as const;

export type StatusMatricula = keyof typeof STATUS_MATRICULA;

export const FORMA_PAGAMENTO = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  debito: "Cartão de débito",
  credito: "Cartão de crédito",
  boleto: "Boleto",
} as const;

/** Formas que aceitam parcelamento (até 12x). */
export const PARCELAVEL = new Set(["credito", "boleto"]);

export const PROVAS = { online: "Online", presencial: "Presencial" } as const;

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
] as const;

// Nome do curso com o curso específico, quando houver (ex.: "Graduação · Pedagogia").
export function nomeDoCurso(m: { curso?: { nome: string } | null; habilitacao?: { nome: string } | null }): string {
  const curso = m.curso?.nome ?? "Curso";
  return m.habilitacao?.nome ? `${curso} · ${m.habilitacao.nome}` : curso;
}

// Palavras de ligação que ficam em minúsculas no meio do nome ("João da Silva", "Maria dos Santos e Souza").
const LIGACOES = new Set(["da", "de", "do", "das", "dos", "e"]);

/** Nome no padrão "João da Silva": cada palavra com a primeira letra maiúscula, ligações em minúsculas. */
export function formatarNome(nome: string): string {
  const maiuscula = (parte: string) => parte.replace(/(^|')(\p{L})/gu, (_, antes: string, letra: string) => antes + letra.toLocaleUpperCase("pt-BR"));
  return nome
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((p, i) => (i > 0 && LIGACOES.has(p) ? p : p.split("-").map(maiuscula).join("-")))
    .join(" ");
}
