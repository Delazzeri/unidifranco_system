import "server-only";
import { corpoSignatario, saldoRestante, type PessoaQueAssina, type Saldo, type Solicitacao } from "@/lib/assinemais-regras";

// Assine Mais (assinatura de contratos), só no servidor. DESLIGADA: nenhuma tela usa, e criar, enviar ou cancelar só
// funciona com ASSINEMAIS_LIGADO=sim (decisão do usuário, 31/12/2026: falta combinar com Frank e Glores).
// Manual: https://app.assinemais.com/electronicsignature/api-docs (abre com a conta logada).

const BASE = "https://app.assinemais.com/api/rest/electronicSignature";

export class ErroAssineMais extends Error {
  constructor(
    mensagem: string,
    readonly status: number,
  ) {
    super(mensagem);
  }
}

export const assineMaisLigada = () => process.env.ASSINEMAIS_LIGADO === "sim" && !!process.env.ASSINEMAIS_API_KEY;

async function pedir(metodo: "GET" | "POST" | "DELETE", caminho: string, corpo?: object): Promise<string> {
  if (metodo !== "GET" && !assineMaisLigada()) throw new ErroAssineMais("A assinatura de contratos ainda não está ligada.", 0);
  const chave = process.env.ASSINEMAIS_API_KEY?.trim();
  if (!chave) throw new ErroAssineMais("A Assine Mais não está configurada no servidor.", 0);
  let r: Response;
  let texto: string;
  try {
    r = await fetch(BASE + caminho, {
      method: metodo,
      headers: { "api-key": chave, accept: "application/json", "Content-Type": "application/json" },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    texto = await r.text();
  } catch {
    throw new ErroAssineMais("A Assine Mais não respondeu. Confira lá antes de tentar de novo.", 0);
  }
  if (r.ok) return texto;
  if (r.status === 401) throw new ErroAssineMais("A Assine Mais recusou a chave de acesso.", 401);
  if (r.status === 429) throw new ErroAssineMais("Muitos pedidos à Assine Mais. Espere um minuto e tente de novo.", 429);
  throw new ErroAssineMais(r.headers.get("error-detail")?.slice(0, 200) || "A Assine Mais recusou o pedido.", r.status);
}

async function pedirJson<T>(metodo: "GET" | "POST", caminho: string, corpo?: object): Promise<T> {
  const texto = await pedir(metodo, caminho, corpo);
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new ErroAssineMais("A Assine Mais respondeu algo inesperado.", 0);
  }
}

export const contratosRestantes = async () => saldoRestante(await pedirJson<Saldo[]>("GET", "/balance/active-balance-instances"), new Date());

export const buscarSolicitacao = (id: number) => pedirJson<Solicitacao>("GET", `/signature-requests/${id}`);

export async function cancelarSolicitacao(id: number, motivo: string): Promise<void> {
  await pedir("DELETE", `/signature-requests/${id}?reason=${encodeURIComponent(motivo)}`);
}

/** Cria a solicitação com quem assina e o PDF, sem enviar a ninguém e sem lembrete automático. Se um passo falhar, cancela
 *  o que ficou pela metade (o cancelamento devolve o saldo). */
export async function prepararContrato(c: { descricao: string; arquivo: string; pdf: Uint8Array; pessoas: PessoaQueAssina[] }): Promise<Solicitacao> {
  if (c.pessoas.length === 0) throw new ErroAssineMais("Falta dizer quem assina o contrato.", 0);
  const { id } = await pedirJson<{ id?: number }>("POST", "/signature-requests", { description: c.descricao, sendReminder: false, contactChannel: "WHATSAPP" });
  if (!Number.isSafeInteger(id)) throw new ErroAssineMais("A Assine Mais não devolveu o número da solicitação.", 0);
  const numero = id as number;
  try {
    for (const p of c.pessoas) await pedir("POST", `/signature-requests/${numero}/signatory`, corpoSignatario(p));
    await pedir("POST", `/signature-requests/${numero}/documents`, { fileName: c.arquivo, fileContentBase64: Buffer.from(c.pdf).toString("base64") });
    return await buscarSolicitacao(numero);
  } catch (e) {
    await cancelarSolicitacao(numero, "Falha ao preparar o contrato").catch(() => {});
    throw e;
  }
}
