import "server-only";
import type { Cobranca } from "@/lib/asaas-regras";

// Asaas (boletos), só no servidor. A chave decide o ambiente: "$aact_prod_..." é a conta de verdade; o resto, testes.
// No .env.local ela fica sem o "$" (o Next trocaria "$aact..." por vazio); aqui ele volta.

function chave(): string | null {
  const v = process.env.ASAAS_API_KEY?.trim().replace(/^\\?\$/, "");
  return v ? `$${v}` : null;
}

export function ambienteAsaas(): "producao" | "testes" | null {
  const c = chave();
  return c ? (c.startsWith("$aact_prod_") ? "producao" : "testes") : null;
}

export class ErroAsaas extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
  ) {
    super(mensagem);
  }
}

async function pedir<T>(metodo: "GET" | "POST" | "PUT" | "DELETE", caminho: string, corpo?: object): Promise<T> {
  const c = chave();
  if (!c) throw new ErroAsaas("O Asaas não está configurado no servidor.", 0);
  const base = ambienteAsaas() === "producao" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3";
  let r: Response;
  try {
    r = await fetch(base + caminho, {
      method: metodo,
      headers: { access_token: c, "User-Agent": "sistema-gestao-alunos", "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ErroAsaas("O Asaas não respondeu. Tente de novo.", 0);
  }
  const dados = (await r.json().catch(() => null)) as (T & { errors?: { description?: string }[] }) | null;
  if (!r.ok || !dados) {
    if (r.status === 401) throw new ErroAsaas("O Asaas recusou a chave de acesso.", 401);
    throw new ErroAsaas(dados?.errors?.[0]?.description?.slice(0, 200) ?? "O Asaas recusou o pedido.", r.status);
  }
  return dados;
}

async function listar<T>(caminho: string): Promise<T[]> {
  const tudo: T[] = [];
  for (let offset = 0; offset < 10_000; offset += 100) {
    const r = await pedir<{ data: T[]; hasMore: boolean }>("GET", `${caminho}${caminho.includes("?") ? "&" : "?"}limit=100&offset=${offset}`);
    tudo.push(...r.data);
    if (!r.hasMore) return tudo;
  }
  throw new ErroAsaas("Há cobranças demais no Asaas para conferir de uma vez.", 0);
}

export const listarCobrancas = () => listar<Cobranca>("/payments");
export const listarClientes = () => listar<{ id: string; cpfCnpj: string | null }>("/customers");

/** null = não existe mais no Asaas. */
export async function buscarCobranca(id: string): Promise<Cobranca | null> {
  try {
    return await pedir<Cobranca>("GET", `/payments/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ErroAsaas && e.status === 404) return null;
    throw e;
  }
}

/** Cliente pelo CPF. Quem fala com o aluno é a equipe: o novo é criado sem os avisos do Asaas; no que já
 *  existe eles são desligados antes (o Asaas agenda os avisos ao criar o boleto). Se não desligar, nenhum boleto é criado. */
export async function obterCliente(aluno: { id: string; nome: string; cpf: string }): Promise<string> {
  const achados = await pedir<{ data: { id: string; deleted?: boolean; notificationDisabled?: boolean }[] }>("GET", `/customers?cpfCnpj=${aluno.cpf}`);
  const cliente = achados.data.find((c) => !c.deleted);
  if (cliente && !cliente.notificationDisabled) {
    const r = await pedir<{ notificationDisabled?: boolean }>("PUT", `/customers/${encodeURIComponent(cliente.id)}`, { notificationDisabled: true });
    if (!r.notificationDisabled) throw new ErroAsaas("Não foi possível desligar os avisos do Asaas para este aluno. Nenhum boleto foi gerado.", 0);
  }
  if (cliente) return cliente.id;
  const novo = await pedir<{ id: string }>("POST", "/customers", {
    name: aluno.nome,
    cpfCnpj: aluno.cpf,
    externalReference: aluno.id,
    notificationDisabled: true,
  });
  return novo.id;
}

/** Cria o boleto da parcela. Se um pedido anterior já criou (e a resposta se perdeu), devolve o mesmo. */
export async function criarBoleto(p: { cliente: string; parcelaId: string; valor: number; vencimento: string; descricao: string }): Promise<Cobranca> {
  const jaTem = await pedir<{ data: Cobranca[] }>("GET", `/payments?externalReference=${p.parcelaId}`);
  const antiga = jaTem.data.find((c) => !c.deleted && c.status !== "REFUNDED");
  if (antiga) return antiga;
  // Sem `fine` e `interest` de propósito: valem a multa e os juros configurados na conta do Asaas (mandar vazio os apagaria).
  return pedir<Cobranca>("POST", "/payments", {
    customer: p.cliente,
    billingType: "BOLETO",
    value: p.valor,
    dueDate: p.vencimento,
    description: p.descricao,
    externalReference: p.parcelaId,
  });
}

export async function cancelarCobranca(id: string): Promise<void> {
  try {
    await pedir("DELETE", `/payments/${encodeURIComponent(id)}`);
  } catch (e) {
    if (!(e instanceof ErroAsaas && e.status === 404)) throw e;
  }
}
