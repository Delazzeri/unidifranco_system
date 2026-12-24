"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Listas editáveis pela equipe. Nada é excluído: item fora de uso é desativado
// (some das opções do cadastro, mas continua nos alunos antigos).
const LISTAS = ["polos", "vendedores", "instituicoes_certificadoras"] as const;
export type Lista = (typeof LISTAS)[number];

export type Resultado = { erro: string | null };

function listaValida(valor: unknown): valor is Lista {
  return LISTAS.includes(valor as Lista);
}

function mensagem(codigo: string | undefined): string {
  if (codigo === "23505") return "Já existe um item com esse nome.";
  if (codigo === "42501") return "Sem permissão para alterar.";
  return "Não foi possível salvar. Tente de novo.";
}

function nomeDo(formData: FormData): string {
  return String(formData.get("nome") ?? "").trim().replace(/\s+/g, " ");
}

export async function adicionarItem(_: Resultado, formData: FormData): Promise<Resultado> {
  const lista = formData.get("lista");
  const nome = nomeDo(formData);
  if (!listaValida(lista)) return { erro: "Lista inválida." };
  if (nome.length < 2 || nome.length > 80) return { erro: "Informe um nome (2 a 80 letras)." };

  const supabase = await createClient();
  const { error } = await supabase.from(lista).insert({ nome });
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

export async function renomearItem(_: Resultado, formData: FormData): Promise<Resultado> {
  const lista = formData.get("lista");
  const id = String(formData.get("id") ?? "");
  const nome = nomeDo(formData);
  if (!listaValida(lista) || !id) return { erro: "Item inválido." };
  if (nome.length < 2 || nome.length > 80) return { erro: "Informe um nome (2 a 80 letras)." };

  const supabase = await createClient();
  const { error } = await supabase.from(lista).update({ nome }).eq("id", id);
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

export async function alternarAtivo(formData: FormData): Promise<void> {
  const lista = formData.get("lista");
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "true";
  if (!listaValida(lista) || !id) return;

  const supabase = await createClient();
  await supabase.from(lista).update({ ativo }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function alternarObrigatorio(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const obrigatorio = formData.get("obrigatorio") === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("tipos_documento").update({ obrigatorio }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function adicionarTipoDocumento(_: Resultado, formData: FormData): Promise<Resultado> {
  const nome = nomeDo(formData);
  if (nome.length < 2 || nome.length > 120) return { erro: "Informe o nome do documento." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("tipos_documento")
    .insert({ nome, obrigatorio: formData.get("obrigatorio") === "on" });
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}
