"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Listas editáveis pela equipe. Nada é excluído: item fora de uso é desativado
// (some das opções do cadastro, mas continua nos alunos antigos).
const LISTAS = ["polos", "vendedores", "instituicoes_certificadoras", "habilitacoes"] as const;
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
  let error;
  if (lista === "habilitacoes") {
    // Curso específico pertence a um curso (ex.: Graduação → Pedagogia).
    const cursoId = String(formData.get("curso_id") ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(cursoId)) return { erro: "Escolha o curso." };
    ({ error } = await supabase.from("habilitacoes").insert({ nome, curso_id: cursoId }));
  } else {
    ({ error } = await supabase.from(lista).insert({ nome }));
  }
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

export async function adicionarTipoDocumento(_: Resultado, formData: FormData): Promise<Resultado> {
  const nome = nomeDo(formData);
  if (nome.length < 2 || nome.length > 120) return { erro: "Informe o nome do documento." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("tipos_documento")
    .insert({ nome });
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

export async function renomearTipoDocumento(_: Resultado, formData: FormData): Promise<Resultado> {
  const id = String(formData.get("id") ?? "");
  const nome = nomeDo(formData);
  if (!id) return { erro: "Documento inválido." };
  if (nome.length < 2 || nome.length > 120) return { erro: "Informe o nome do documento." };

  const supabase = await createClient();
  const { error } = await supabase.from("tipos_documento").update({ nome }).eq("id", id);
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

const UUID = /^[0-9a-f-]{36}$/i;

// Cria ou altera uma exigência: nome, cursos em que vale e documentos aceitos (basta um).
export async function salvarExigencia(_: Resultado, formData: FormData): Promise<Resultado> {
  const id = String(formData.get("id") ?? "");
  const nome = nomeDo(formData);
  const todos = formData.get("abrangencia") === "todos";
  const cursos = [...new Set(formData.getAll("cursos").map(String))].filter((c) => UUID.test(c));
  const tipos = [...new Set(formData.getAll("tipos").map(String))].filter((t) => UUID.test(t));
  if (id && !UUID.test(id)) return { erro: "Exigência inválida." };
  if (nome.length < 2 || nome.length > 120) return { erro: "Dê um nome à exigência (ex.: Documento com CPF)." };
  if (!todos && cursos.length === 0) return { erro: "Escolha ao menos um curso ou marque todos os cursos." };
  if (tipos.length === 0) return { erro: "Marque ao menos um documento que cumpre a exigência." };

  const supabase = await createClient();
  let exigenciaId = id;
  if (id) {
    const { error } = await supabase.from("exigencias").update({ nome, todos_cursos: todos }).eq("id", id);
    if (error) return { erro: mensagem(error.code) };
  } else {
    const { data, error } = await supabase.from("exigencias").insert({ nome, todos_cursos: todos }).select("id").single();
    if (error) return { erro: mensagem(error.code) };
    exigenciaId = data.id;
  }

  const cursosFinal = todos ? [] : cursos;
  const [{ data: cursosAtuais }, { data: tiposAtuais }] = await Promise.all([
    supabase.from("exigencia_cursos").select("id, curso_id").eq("exigencia_id", exigenciaId),
    supabase.from("exigencia_documentos").select("id, tipo_id").eq("exigencia_id", exigenciaId),
  ]);
  const sairCursos = (cursosAtuais ?? []).filter((c) => !cursosFinal.includes(c.curso_id)).map((c) => c.id);
  const entrarCursos = cursosFinal.filter((c) => !(cursosAtuais ?? []).some((a) => a.curso_id === c));
  const sairTipos = (tiposAtuais ?? []).filter((t) => !tipos.includes(t.tipo_id)).map((t) => t.id);
  const entrarTipos = tipos.filter((t) => !(tiposAtuais ?? []).some((a) => a.tipo_id === t));

  const passos = await Promise.all([
    sairCursos.length ? supabase.from("exigencia_cursos").delete().in("id", sairCursos) : null,
    entrarCursos.length
      ? supabase.from("exigencia_cursos").insert(entrarCursos.map((curso_id) => ({ exigencia_id: exigenciaId, curso_id })))
      : null,
    sairTipos.length ? supabase.from("exigencia_documentos").delete().in("id", sairTipos) : null,
    entrarTipos.length
      ? supabase.from("exigencia_documentos").insert(entrarTipos.map((tipo_id) => ({ exigencia_id: exigenciaId, tipo_id })))
      : null,
  ]);
  const falha = passos.find((r) => r?.error);
  if (falha?.error) return { erro: mensagem(falha.error.code) };

  revalidatePath("/", "layout");
  return { erro: null };
}

export async function alternarExigencia(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.from("exigencias").update({ ativo: formData.get("ativo") === "true" }).eq("id", id);
  revalidatePath("/", "layout");
}
