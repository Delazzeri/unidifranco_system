"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hojeISO, lerMoeda } from "@/lib/formatos";
import { semAcento } from "@/lib/busca";
import { nomeDoMes, redatarCustoFixo } from "@/lib/financeiro";

export type Resultado = { erro: string | null };

const UUID = /^[0-9a-f-]{36}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ARQUIVO = /^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/i;
const FALHA = "Não foi possível salvar. Tente de novo.";

function texto(fd: FormData, nome: string, max: number): string | null {
  const v = String(fd.get(nome) ?? "").trim();
  return v ? v.slice(0, max) : null;
}

// O sino (contas a pagar) aparece em todas as telas.
function atualizar() {
  revalidatePath("/", "layout");
}

// ===== Recebimentos =====

/** data nula = cada parcela no próprio vencimento. */
export async function marcarRecebidas(ids: string[], data: string | null): Promise<Resultado> {
  if (!ids.length || ids.length > 500 || !ids.every((i) => UUID.test(i))) return { erro: "Escolha as parcelas." };
  if (data !== null && (!DATA.test(data) || data > hojeISO())) return { erro: "A data não pode ser depois de hoje." };
  const supabase = await createClient();
  const { count, error: e1 } = await supabase.from("parcelas").select("id", { count: "exact", head: true }).in("id", ids).not("asaas_id", "is", null);
  if (e1) return { erro: FALHA };
  if (count) return { erro: "Boleto do Asaas recebe a baixa sozinho. Se foi pago de outro jeito, cancele o boleto na ficha do aluno antes de marcar." };
  const { error } = await supabase.rpc("marcar_parcelas_pagas", { ids, ...(data ? { em: data } : {}) });
  if (error) return { erro: FALHA };
  atualizar();
  return { erro: null };
}

/** Parcela "a conferir" que não foi paga: passa a contar como atrasada. */
export async function marcarNaoPagas(ids: string[]): Promise<Resultado> {
  if (!ids.length || ids.length > 500 || !ids.every((i) => UUID.test(i))) return { erro: "Escolha as parcelas." };
  const supabase = await createClient();
  const { error } = await supabase.from("parcelas").update({ conferir: false }).in("id", ids).is("pago_em", null);
  if (error) return { erro: FALHA };
  atualizar();
  return { erro: null };
}

/** Desfaz a baixa de uma parcela de boleto (marcada por engano). */
export async function desfazerRecebida(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Parcela inválida." };
  const supabase = await createClient();
  const { data } = await supabase.from("parcelas_lista").select("forma, asaas_id").eq("id", id).maybeSingle();
  if (data?.forma !== "boleto") return { erro: "Só parcela de boleto pode ser desfeita." };
  if (data.asaas_id) return { erro: "Este recebimento veio do Asaas e só muda por lá." };
  const { error } = await supabase.from("parcelas").update({ pago_em: null }).eq("id", id);
  if (error) return { erro: FALHA };
  atualizar();
  return { erro: null };
}

// ===== Despesas =====

type Banco = Awaited<ReturnType<typeof createClient>>;

/** Categoria pelo nome escrito (sem ligar para acento ou maiúscula); se não existe, cria. */
async function acharCategoria(supabase: Banco, nome: string): Promise<{ id: string; nova: boolean } | null> {
  const { data } = await supabase.from("categorias_despesa").select("id, nome");
  if (!data) return null;
  const existente = data.find((c) => semAcento(c.nome) === semAcento(nome));
  if (existente) return { id: existente.id, nova: false };
  const { data: criada } = await supabase.from("categorias_despesa").insert({ nome }).select("id").single();
  return criada && { id: criada.id, nova: true };
}

export async function salvarDespesa(fd: FormData): Promise<Resultado> {
  const idLido = String(fd.get("id") ?? "");
  const id = UUID.test(idLido) ? idLido : null;
  const descricao = texto(fd, "descricao", 150)?.replace(/\s+/g, " ");
  if (!descricao || descricao.length < 2) return { erro: "Informe a descrição." };
  const nomeCategoria = texto(fd, "categoria", 60)?.replace(/\s+/g, " ") ?? "";
  if (nomeCategoria.length < 2) return { erro: "Informe a categoria." };
  const polo = String(fd.get("polo_id") ?? "");
  const valor = lerMoeda(String(fd.get("valor") ?? ""));
  if (!valor || valor > 99_999_999) return { erro: "Informe o valor." };
  const vencimento = String(fd.get("vencimento") ?? "");
  if (!DATA.test(vencimento)) return { erro: "Informe o vencimento." };
  const pago = String(fd.get("pago_em") ?? "");
  if (pago && (!DATA.test(pago) || pago > hojeISO())) return { erro: "A data do pagamento não pode ser depois de hoje." };
  const repetir = !id && fd.get("repetir") === "on";
  // Só meses por perto: uma data antiga criaria uma despesa para cada mês desde então.
  if (repetir && Math.abs(Date.parse(vencimento) - Date.parse(hojeISO())) > 92 * 864e5) {
    return { erro: "Para repetir todo mês, use um vencimento de até 3 meses antes ou depois de hoje." };
  }
  const arquivo = String(fd.get("comprovante_path") ?? "");
  if (arquivo && !ARQUIVO.test(arquivo)) return { erro: "Comprovante inválido." };

  const supabase = await createClient();
  const antigo = id ? (await supabase.from("despesas").select("comprovante_path").eq("id", id).maybeSingle()).data : null;
  if (id && !antigo) return { erro: "Despesa não encontrada." };
  const categoria = await acharCategoria(supabase, nomeCategoria);
  if (!categoria) return { erro: FALHA };
  const { error } = await supabase.rpc("salvar_despesa", {
    dados: {
      descricao,
      categoria_id: categoria.id,
      polo_id: UUID.test(polo) ? polo : null,
      valor,
      vencimento,
      pago_em: pago || null,
      observacao: texto(fd, "observacao", 500),
      comprovante_path: arquivo || null,
    },
    ...(id ? { alvo: id } : {}),
    repetir,
    proximas: fd.get("proximas") === "on",
  });
  if (error) {
    if (categoria.nova) await supabase.from("categorias_despesa").delete().eq("id", categoria.id);
    return { erro: FALHA };
  }
  if (antigo?.comprovante_path && antigo.comprovante_path !== arquivo) {
    await supabase.storage.from("comprovantes").remove([antigo.comprovante_path]);
  }
  atualizar();
  return { erro: null };
}

/** Marca como paga hoje, ou desfaz. */
export async function pagarDespesa(id: string, paga: boolean): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Despesa inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("despesas").update({ pago_em: paga ? hojeISO() : null }).eq("id", id);
  if (error) return { erro: FALHA };
  atualizar();
  return { erro: null };
}

export async function excluirDespesa(id: string, proximas: boolean): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Despesa inválida." };
  const supabase = await createClient();
  const { data } = await supabase.from("despesas").select("comprovante_path").eq("id", id).maybeSingle();
  const { error } = await supabase.rpc("excluir_despesa", { alvo: id, proximas });
  if (error) return { erro: "Não foi possível excluir. Tente de novo." };
  if (data?.comprovante_path) await supabase.storage.from("comprovantes").remove([data.comprovante_path]);
  atualizar();
  return { erro: null };
}

/** Comprovante enviado e não salvo (formulário fechado sem salvar). */
export async function descartarComprovante(caminho: string): Promise<void> {
  if (!ARQUIVO.test(caminho)) return;
  const supabase = await createClient();
  const { count, error } = await supabase.from("despesas").select("id", { count: "exact", head: true }).eq("comprovante_path", caminho);
  if (!error && count === 0) await supabase.storage.from("comprovantes").remove([caminho]);
}

// ===== Ajustes =====

/** Custo fixo dos Ajustes: nome escrito, polo (ou Geral) e valor. O vencimento é sempre informado pela pessoa e
 *  define o dia de todos os meses. Alterar muda também as contas ainda não pagas de hoje em diante, a partir do próximo
 *  vencimento escolhido (as não pagas antes dele saem); pagas e vencidas ficam como estão. */
export async function salvarCustoFixo(id: string | null, fd: FormData): Promise<Resultado> {
  if (id !== null && !UUID.test(id)) return { erro: "Custo inválido." };
  const nome = texto(fd, "nome", 60)?.replace(/\s+/g, " ") ?? "";
  if (nome.length < 2) return { erro: "Informe o nome do custo." };
  const valor = lerMoeda(String(fd.get("valor") ?? ""));
  if (!valor || valor > 99_999_999) return { erro: "Informe o valor." };
  const lido = String(fd.get("polo_id") ?? "");
  const polo_id = UUID.test(lido) ? lido : null;
  const vencimento = String(fd.get("vencimento") ?? "");
  if (!DATA.test(vencimento)) return { erro: "Informe o vencimento." };
  const hoje = hojeISO();
  if (id && vencimento < hoje) return { erro: "O próximo vencimento não pode ser antes de hoje." };
  if (!id && Math.abs(Date.parse(vencimento) - Date.parse(hoje)) > 92 * 864e5) {
    return { erro: "Use um vencimento de até 3 meses antes ou depois de hoje." };
  }

  const supabase = await createClient();
  const antigo = id ? (await supabase.from("despesas_fixas").select("descricao, categoria_id, dia, gerado_ate").eq("id", id).maybeSingle()).data : null;
  if (id && !antigo) return { erro: "Custo não encontrado." };
  if (antigo && vencimento.slice(0, 7) > antigo.gerado_ate.slice(0, 7)) {
    return { erro: `O próximo vencimento pode ser até ${nomeDoMes(antigo.gerado_ate.slice(0, 7))}.` };
  }
  const categoria = antigo?.descricao === nome ? { id: antigo.categoria_id, nova: false } : await acharCategoria(supabase, nome);
  if (!categoria) return { erro: FALHA };
  const dados = { descricao: nome, categoria_id: categoria.id, polo_id, valor };

  if (id && antigo) {
    const { data: abertas, error: e1 } = await supabase
      .from("despesas")
      .select("id, vencimento, comprovante_path")
      .eq("fixa_id", id)
      .is("pago_em", null)
      .gte("vencimento", hoje)
      .order("vencimento");
    if (e1) return { erro: FALHA };
    const plano = redatarCustoFixo(abertas, vencimento, antigo.dia);
    const { error } = await supabase.from("despesas_fixas").update({ ...dados, dia: plano.dia }).eq("id", id);
    if (error) return { erro: FALHA };
    const respostas = await Promise.all([
      ...plano.mudar.map((d) => supabase.from("despesas").update({ ...dados, valor_previsto: valor, vencimento: d.vencimento }).eq("id", d.id)),
      ...(plano.tirar.length ? [supabase.from("despesas").delete().in("id", plano.tirar.map((d) => d.id))] : []),
    ]);
    const falhou = respostas.some((r) => r.error);
    const arquivos = plano.tirar.flatMap((d) => d.comprovante_path ?? []);
    if (!falhou && arquivos.length) await supabase.storage.from("comprovantes").remove(arquivos);
    atualizar();
    return { erro: falhou ? FALHA : null };
  }

  const { error } = await supabase.rpc("salvar_despesa", {
    dados: { ...dados, vencimento, pago_em: null, observacao: null, comprovante_path: null },
    repetir: true,
    proximas: false,
  });
  if (error) {
    if (categoria.nova) await supabase.from("categorias_despesa").delete().eq("id", categoria.id);
    return { erro: FALHA };
  }
  atualizar();
  return { erro: null };
}

/** Para de repetir e tira as contas não pagas que vencem de hoje em diante. Pagas e vencidas ficam. */
export async function excluirCustoFixo(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Custo inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("despesas_fixas").update({ ativa: false }).eq("id", id);
  if (error) return { erro: "Não foi possível excluir. Tente de novo." };
  const { data, error: e2 } = await supabase
    .from("despesas")
    .delete()
    .eq("fixa_id", id)
    .is("pago_em", null)
    .gte("vencimento", hojeISO())
    .select("comprovante_path");
  const arquivos = (data ?? []).flatMap((d) => d.comprovante_path ?? []);
  if (arquivos.length) await supabase.storage.from("comprovantes").remove(arquivos);
  atualizar();
  return { erro: e2 ? "Parou de repetir, mas as próximas contas não saíram. Exclua em Despesas." : null };
}

export async function salvarTaxas(fd: FormData): Promise<Resultado> {
  const taxas: { forma: string; parcelas: number; taxa: number | null }[] = [];
  for (const [forma, max] of [["debito", 1], ["credito", 12]] as const) {
    for (let n = 1; n <= max; n++) {
      const lido = String(fd.get(`${forma}_${n}`) ?? "").replace("%", "").trim();
      const taxa = lido ? lerMoeda(lido) : null;
      if (lido && (taxa === null || taxa >= 100)) return { erro: `Confira a porcentagem de ${forma === "debito" ? "débito" : `crédito ${n}x`}.` };
      taxas.push({ forma, parcelas: n, taxa });
    }
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("salvar_taxas_cartao", { taxas });
  if (error) return { erro: FALHA };
  atualizar();
  return { erro: null };
}

/** Valores do repasse de uma instituição. Campo em branco = sem valor definido. */
export async function salvarRepasses(instituicaoId: string, fd: FormData): Promise<Resultado> {
  if (!UUID.test(instituicaoId)) return { erro: "Escolha a instituição." };
  const itens: { curso_id: string; prova_unica: boolean; valor: number | null }[] = [];
  for (const [chave, v] of fd.entries()) {
    const [modo, curso] = chave.split("_");
    if ((modo !== "plataforma" && modo !== "prova") || !UUID.test(curso ?? "")) continue;
    const lido = String(v).trim();
    const valor = lido ? lerMoeda(lido) : null;
    if (lido && (valor === null || valor > 99_999_999)) return { erro: "Confira os valores: só números, como 240,00." };
    itens.push({ curso_id: curso, prova_unica: modo === "prova", valor });
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("salvar_repasse_valores", { instituicao: instituicaoId, itens });
  if (error) return { erro: FALHA };
  atualizar();
  return { erro: null };
}
