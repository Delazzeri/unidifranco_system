"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { MENSAGENS, variaveisDesconhecidas } from "@/lib/leads";

// Listas editáveis pela equipe. Item ligado a alguma ficha não pode ser excluído:
// a tela diz onde ele é usado (e o banco também barra, pelas chaves estrangeiras).
const LISTAS = ["polos", "vendedores", "origens", "instituicoes_certificadoras", "habilitacoes", "tipos_documento", "motivos_desistencia"] as const;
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
  if (nome.length < 2 || nome.length > 120) return { erro: "Informe um nome (2 a 120 letras)." };

  const supabase = await createClient();
  let error;
  if (lista === "habilitacoes") {
    // Curso específico pertence a um curso (ex.: Graduação → Pedagogia).
    const cursoId = String(formData.get("curso_id") ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(cursoId)) return { erro: "Escolha o curso." };
    ({ error } = await supabase.from("habilitacoes").insert({ nome, curso_id: cursoId }));
  } else if (lista === "origens") {
    // Com tópico escolhido, é uma opção dentro dele (ex.: Rede social → Instagram); sem, é um tópico.
    const paiId = String(formData.get("curso_id") ?? "");
    ({ error } = await supabase.from("origens").insert({ nome, pai_id: /^[0-9a-f-]{36}$/i.test(paiId) ? paiId : null }));
  } else if (lista === "tipos_documento") {
    // Obrigatoriedade vem das exigências; a coluna antiga fica sempre falsa.
    ({ error } = await supabase.from("tipos_documento").insert({ nome, obrigatorio: false }));
  } else if (lista === "instituicoes_certificadoras") {
    // Modalidades da instituição: acesso à plataforma, prova única ou as duas (ao menos uma).
    const tem_plataforma = formData.get("tem_plataforma") === "on";
    const tem_prova_unica = formData.get("tem_prova_unica") === "on";
    if (!tem_plataforma && !tem_prova_unica) return { erro: "Marque ao menos uma: Acesso à plataforma ou Somente prova única." };
    ({ error } = await supabase.from("instituicoes_certificadoras").insert({ nome, tem_plataforma, tem_prova_unica }));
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
  if (nome.length < 2 || nome.length > 120) return { erro: "Informe um nome (2 a 120 letras)." };

  const supabase = await createClient();
  if (lista === "motivos_desistencia" && (await motivoFixo(supabase, id))) return { erro: "Este motivo é fixo do sistema (abre o campo para escrever)." };
  const { error } = await supabase.from(lista).update({ nome }).eq("id", id);
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Liga ou desliga uma modalidade da instituição (o banco exige ao menos uma). */
export async function mudarModalidade(id: string, campo: "tem_plataforma" | "tem_prova_unica", valor: boolean): Promise<Resultado> {
  if (!UUID.test(id) || (campo !== "tem_plataforma" && campo !== "tem_prova_unica")) return { erro: "Item inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("instituicoes_certificadoras").update(campo === "tem_plataforma" ? { tem_plataforma: valor } : { tem_prova_unica: valor }).eq("id", id);
  if (error?.code === "23514") return { erro: "A instituição precisa ter ao menos uma modalidade." };
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

/** "Outro": o motivo que abre o campo para escrever não muda de nome nem sai. */
async function motivoFixo(supabase: Awaited<ReturnType<typeof createClient>>, id: string) {
  const { data } = await supabase.from("motivos_desistencia").select("pede_texto").eq("id", id).maybeSingle();
  return !!data?.pede_texto;
}

/** Conta do vendedor: recebe os avisos dos leads dele. Vazio = avisos para todos. */
export async function ligarContaVendedor(vendedorId: string, usuarioId: string | null): Promise<Resultado> {
  if (!UUID.test(vendedorId) || (usuarioId !== null && !UUID.test(usuarioId))) return { erro: "Item inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("vendedores").update({ usuario_id: usuarioId }).eq("id", vendedorId);
  if (error?.code === "23505") return { erro: "Esta conta já está ligada a outro vendedor." };
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

/** Texto de uma mensagem pronta de WhatsApp dos leads. */
export async function salvarMensagemLead(chave: string, texto: string): Promise<Resultado> {
  const t = texto.replace(/\r\n/g, "\n").trim();
  if (!MENSAGENS.some((m) => m.chave === chave)) return { erro: "Mensagem inválida." };
  if (!t) return { erro: "Escreva a mensagem." };
  if (t.length > 1500) return { erro: "Mensagem muito longa (até 1500 letras)." };
  const erradas = variaveisDesconhecidas(t);
  if (erradas.length) return { erro: `Não conheço ${erradas.map((v) => `{${v}}`).join(", ")}. Use só os campos da lista.` };
  const supabase = await createClient();
  const { data, error } = await supabase.from("mensagens_leads").update({ texto: t }).eq("chave", chave).select("chave");
  if (error || !data.length) return { erro: mensagem(error?.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}

const ROTULO: Record<Lista, string> = {
  polos: "O polo",
  vendedores: "O vendedor",
  origens: "A opção",
  instituicoes_certificadoras: "A instituição",
  habilitacoes: "O curso específico",
  tipos_documento: "O documento",
  motivos_desistencia: "O motivo",
};

type Aluno = { nome: string; matricula_numero: number } | null;

// "nº 12 João da Silva, nº 15 Maria Souza e mais 3"
function listarAlunos(alunos: Aluno[], total: number): string {
  const vistos = new Map<string, string>();
  for (const a of alunos) if (a) vistos.set(String(a.matricula_numero), `nº ${a.matricula_numero} ${a.nome}`);
  const nomes = [...vistos.values()];
  const resto = total - alunos.length;
  return nomes.join(", ") + (resto > 0 ? ` e mais ${resto}` : "");
}

/** Onde o item é usado; null = livre para excluir. */
async function usoDoItem(supabase: Awaited<ReturnType<typeof createClient>>, lista: Lista, id: string): Promise<string | null> {
  const MAX = 5;
  if (lista === "origens") {
    const { count: filhos } = await supabase.from("origens").select("id", { count: "exact", head: true }).eq("pai_id", id);
    if (filhos) return `tem ${filhos} ${filhos === 1 ? "opção" : "opções"} dentro (exclua-as antes)`;
    const { data, count } = await supabase
      .from("alunos")
      .select("nome, matricula_numero", { count: "exact" })
      .or(`origem_id.eq.${id},origem_detalhe_id.eq.${id}`)
      .limit(MAX);
    return count ? `está vinculada ${count === 1 ? "ao aluno" : "aos alunos"} ${listarAlunos(data ?? [], count)}` : null;
  }
  if (lista === "tipos_documento") {
    const [docs, exig] = await Promise.all([
      supabase.from("documentos").select("aluno:alunos(nome, matricula_numero)", { count: "exact" }).eq("tipo_id", id).limit(MAX),
      supabase.from("exigencia_documentos").select("exigencia:exigencias(nome)").eq("tipo_id", id),
    ]);
    const partes: string[] = [];
    if (docs.count) partes.push(`está anexado na ficha de ${listarAlunos((docs.data ?? []).map((d) => d.aluno), docs.count)}`);
    const exigencias = (exig.data ?? []).map((e) => e.exigencia?.nome).filter(Boolean);
    if (exigencias.length) partes.push(`faz parte ${exigencias.length === 1 ? "da exigência" : "das exigências"} ${exigencias.join(", ")}`);
    return partes.length ? partes.join(" e ") : null;
  }
  if (lista === "motivos_desistencia") {
    const { count } = await supabase.from("interessados").select("id", { count: "exact", head: true }).eq("motivo_id", id);
    return count ? `foi escolhido em ${count} ${count === 1 ? "lead" : "leads"} que ${count === 1 ? "desistiu" : "desistiram"}` : null;
  }
  const coluna = { polos: "polo_id", vendedores: "vendedor_id", instituicoes_certificadoras: "instituicao_id", habilitacoes: "habilitacao_id" }[lista];
  const { data, count } = await supabase
    .from("matriculas")
    .select("aluno:alunos(nome, matricula_numero)", { count: "exact" })
    .eq(coluna, id)
    .limit(MAX);
  return count ? `está vinculado ${count === 1 ? "à matrícula de" : `a ${count} matrículas:`} ${listarAlunos((data ?? []).map((m) => m.aluno), count)}` : null;
}

export async function excluirItem(lista: string, id: string): Promise<Resultado> {
  if (!listaValida(lista) || !UUID.test(id)) return { erro: "Item inválido." };
  const supabase = await createClient();
  const { data: item } = await supabase.from(lista).select("nome").eq("id", id).maybeSingle();
  if (!item) return { erro: "Item não encontrado." };
  if (lista === "tipos_documento") {
    const { data: fixo } = await supabase.from("tipos_documento").select("papel").eq("id", id).maybeSingle();
    if (fixo?.papel) return { erro: `Não dá para excluir: “${item.nome}” é fixo do sistema (ícone na ficha do aluno).` };
  }

  if (lista === "motivos_desistencia" && (await motivoFixo(supabase, id))) return { erro: `Não dá para excluir: “${item.nome}” é fixo do sistema (abre o campo para escrever).` };

  const uso = await usoDoItem(supabase, lista, id);
  if (uso) return { erro: `Não dá para excluir: ${ROTULO[lista].toLowerCase()} “${item.nome}” ${uso}.${uso.startsWith("tem ") ? "" : lista === "motivos_desistencia" ? "" : " Troque nessas fichas antes."}` };

  const { error } = await supabase.from(lista).delete().eq("id", id);
  if (error) {
    if (error.code === "23503") return { erro: `Não dá para excluir: “${item.nome}” está em uso em alguma ficha ou lead.` };
    return { erro: mensagem(error.code) };
  }
  revalidatePath("/", "layout");
  return { erro: null };
}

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

/** Exigência é regra de configuração: sai junto com seus cursos e documentos aceitos. */
export async function excluirExigencia(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Exigência inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("exigencias").delete().eq("id", id);
  if (error) return { erro: mensagem(error.code) };
  revalidatePath("/", "layout");
  return { erro: null };
}
