"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hojeISO, lerMoeda } from "@/lib/formatos";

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

export async function salvarDespesa(fd: FormData): Promise<Resultado> {
  const idLido = String(fd.get("id") ?? "");
  const id = UUID.test(idLido) ? idLido : null;
  const descricao = texto(fd, "descricao", 150)?.replace(/\s+/g, " ");
  if (!descricao || descricao.length < 2) return { erro: "Informe a descrição." };
  const categoria = String(fd.get("categoria_id") ?? "");
  if (!UUID.test(categoria)) return { erro: "Escolha a categoria." };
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
  const { error } = await supabase.rpc("salvar_despesa", {
    dados: {
      descricao,
      categoria_id: categoria,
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
  if (error) return { erro: FALHA };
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

/** Despesa rápida dos Ajustes: categoria (ou nome novo), valor, polo e se traz alunos. Entra como paga hoje. */
export async function lancarDespesa(fd: FormData): Promise<Resultado> {
  const escolhida = String(fd.get("categoria_id") ?? "");
  const nova = escolhida === "nova";
  if (!nova && !UUID.test(escolhida)) return { erro: "Escolha a despesa." };
  const nome = texto(fd, "nome", 60)?.replace(/\s+/g, " ") ?? "";
  if (nova && nome.length < 2) return { erro: "Informe o nome da despesa." };
  const valor = lerMoeda(String(fd.get("valor") ?? ""));
  if (!valor || valor > 99_999_999) return { erro: "Informe o valor." };
  const polo = String(fd.get("polo_id") ?? "");
  const aquisicao = fd.get("aquisicao") === "on";

  const supabase = await createClient();
  const { data: categoria, error: e1 } = nova
    ? await supabase.from("categorias_despesa").insert({ nome, aquisicao }).select("id, nome").single()
    : await supabase.from("categorias_despesa").update({ aquisicao }).eq("id", escolhida).select("id, nome").single();
  if (e1) return { erro: e1.code === "23505" ? "Essa despesa já existe. Escolha na lista." : FALHA };
  const hoje = hojeISO();
  const { error } = await supabase.rpc("salvar_despesa", {
    dados: {
      descricao: categoria.nome,
      categoria_id: categoria.id,
      polo_id: UUID.test(polo) ? polo : null,
      valor,
      vencimento: hoje,
      pago_em: hoje,
      observacao: null,
      comprovante_path: null,
    },
    repetir: false,
    proximas: false,
  });
  if (error) {
    // Sem a despesa, a categoria recém-criada impediria tentar de novo com o mesmo nome.
    if (nova) await supabase.from("categorias_despesa").delete().eq("id", categoria.id);
    return { erro: FALHA };
  }
  atualizar();
  return { erro: null };
}

export async function salvarCategoria(id: string | null, nome: string, aquisicao: boolean): Promise<Resultado> {
  const limpo = nome.trim().replace(/\s+/g, " ").slice(0, 60);
  if (limpo.length < 2) return { erro: "Informe o nome da categoria." };
  if (id !== null && !UUID.test(id)) return { erro: "Categoria inválida." };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("categorias_despesa").update({ nome: limpo, aquisicao }).eq("id", id)
    : await supabase.from("categorias_despesa").insert({ nome: limpo, aquisicao });
  if (error) return { erro: error.code === "23505" ? "Já existe uma categoria com esse nome." : FALHA };
  atualizar();
  return { erro: null };
}

export async function excluirCategoria(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Categoria inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("categorias_despesa").delete().eq("id", id);
  if (error) return { erro: error.code === "23503" ? "Essa categoria é usada em despesas e não pode ser excluída." : FALHA };
  atualizar();
  return { erro: null };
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
