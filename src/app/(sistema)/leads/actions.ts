"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { formatarNome, hojeISO, lerMoeda, somenteDigitos } from "@/lib/formatos";
import { lerComoConheceu } from "@/lib/como-conheceu";
import { ABERTAS, FORMAS_PROPOSTA, MENSAGENS, etapaAberta, type ChaveMensagem, type EtapaAberta } from "@/lib/leads";
import { registrarContato } from "@/lib/leads-servidor";

export type Resultado = { erro: string | null; id?: string };

const UUID = /^[0-9a-f-]{36}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const FALHA = "Não foi possível salvar. Tente de novo.";

function texto(fd: FormData, nome: string, max: number): string | null {
  const v = String(fd.get(nome) ?? "").trim();
  return v ? v.slice(0, max) : null;
}
function uuid(fd: FormData, nome: string): string | null {
  const v = String(fd.get(nome) ?? "");
  return UUID.test(v) ? v : null;
}

function atualizar() {
  revalidatePath("/leads");
  revalidatePath("/ex-alunos");
  revalidatePath("/", "layout");
}

/** Valor proposto: sem valor da parcela não há proposta (as formas de pagamento podem ficar marcadas). */
function lerProposta(fd: FormData): { erro: string } | { proposta_parcelas: number | null; proposta_valor_parcela: number | null; proposta_formas: string[] } {
  const bruto = String(fd.get("proposta_valor") ?? "").trim();
  const valor = bruto ? lerMoeda(bruto) : null;
  if (bruto && !valor) return { erro: "Confira o valor da parcela." };
  const n = Number(fd.get("proposta_parcelas") || 1);
  if (!Number.isInteger(n) || n < 1 || n > 12) return { erro: "Parcelas: de 1 a 12." };
  const formas = fd.getAll("proposta_forma").map(String);
  return {
    proposta_parcelas: valor ? n : null,
    proposta_valor_parcela: valor,
    proposta_formas: FORMAS_PROPOSTA.filter((f) => formas.includes(f)),
  };
}

/** Inclui ou altera os dados de um lead (id no formulário = alterar). A etapa muda por `mudarEtapa`. */
export async function salvarLead(fd: FormData): Promise<Resultado> {
  const id = uuid(fd, "id");
  const nome = formatarNome(texto(fd, "nome", 150) ?? "");
  if (nome.length < 2) return { erro: "Informe o nome." };
  const telefone = somenteDigitos(String(fd.get("telefone") ?? ""));
  if (telefone.length < 10 || telefone.length > 11) return { erro: "Informe o WhatsApp com DDD." };
  const proposta = lerProposta(fd);
  if ("erro" in proposta) return proposta;

  const supabase = await createClient();
  const conheceu = await lerComoConheceu(supabase, fd);
  if ("erro" in conheceu) return conheceu;
  const retorno = String(fd.get("retorno_em") ?? "");
  const dados = {
    nome,
    telefone,
    ...conheceu,
    ...proposta,
    curso_id: uuid(fd, "curso_id"),
    polo_id: uuid(fd, "polo_id"),
    vendedor_id: uuid(fd, "vendedor_id"),
    observacao: texto(fd, "observacao", 1000),
    // Só existe no formulário de lead em aberto.
    ...(fd.has("retorno_em") ? { retorno_em: DATA.test(retorno) ? retorno : null } : {}),
  };
  const { data, error } = id
    ? await supabase.from("interessados").update(dados).eq("id", id).select("id").maybeSingle()
    : await supabase.from("interessados").insert(dados).select("id").single();
  if (error || !data) return { erro: FALHA };
  atualizar();
  return { erro: null, id: data.id };
}

/** Só o que falta para a mensagem de valores ou de documentos: curso, valor e formas. */
export async function completarProposta(fd: FormData): Promise<Resultado> {
  const id = uuid(fd, "id");
  if (!id) return { erro: "Lead inválido." };
  const proposta = lerProposta(fd);
  if ("erro" in proposta) return proposta;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interessados")
    .update({ ...proposta, curso_id: uuid(fd, "curso_id") })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { erro: FALHA };
  atualizar();
  return { erro: null };
}

/** Muda a etapa. Desistiu exige o motivo; "Matriculou" só acontece ao salvar o cadastro do aluno. */
export async function mudarEtapa(id: string, etapa: EtapaAberta | "desistiu", motivoId?: string, motivoTexto?: string): Promise<Resultado> {
  if (!UUID.test(id) || (etapa !== "desistiu" && !etapaAberta(etapa))) return { erro: "Lead inválido." };
  const supabase = await createClient();
  let motivo: { motivo_id: string | null; motivo: string | null } = { motivo_id: null, motivo: null };
  if (etapa === "desistiu") {
    const { data: m } = UUID.test(motivoId ?? "")
      ? await supabase.from("motivos_desistencia").select("id, pede_texto").eq("id", motivoId!).maybeSingle()
      : { data: null };
    if (!m) return { erro: "Escolha o motivo." };
    const escrito = m.pede_texto ? (motivoTexto ?? "").trim().slice(0, 200) : "";
    if (m.pede_texto && !escrito) return { erro: "Escreva o motivo." };
    motivo = { motivo_id: m.id, motivo: escrito || null };
  }
  const { data, error } = await supabase
    .from("interessados")
    .update({ situacao: etapa, ...motivo, ...(etapa === "desistiu" ? { retorno_em: null } : {}) })
    .eq("id", id)
    .in("situacao", [...ABERTAS, "desistiu"])
    .select("id");
  if (error) return { erro: FALHA };
  if (!data.length) return { erro: "Este lead já se matriculou ou foi apagado." };
  atualizar();
  return { erro: null };
}

/** Anotação da conversa e próxima data de contato (vazia = sem data). Sem texto, muda só a data. */
export async function anotar(id: string, nota: string, retorno: string | null): Promise<Resultado> {
  const t = nota.trim().slice(0, 1000);
  if (!UUID.test(id)) return { erro: "Lead inválido." };
  if (retorno && (!DATA.test(retorno) || retorno < hojeISO())) return { erro: "A próxima data precisa ser de hoje em diante." };
  const supabase = await createClient();
  const erro = t ? await registrarContato(supabase, id, { tipo: "nota", texto: t, retorno }) : null;
  if (erro) return { erro };
  const { data, error } = await supabase.from("interessados").update({ retorno_em: retorno }).eq("id", id).select("id");
  atualizar();
  return { erro: error || !data?.length ? "A data não mudou. Tente de novo." : null };
}

/** A conversa foi aberta no WhatsApp (o envio é da pessoa): fica no histórico e o lead anda na etapa. */
export async function registrarMensagem(id: string, chave: ChaveMensagem | null): Promise<Resultado> {
  const m = MENSAGENS.find((x) => x.chave === chave);
  if (!UUID.test(id) || (chave !== null && !m)) return { erro: "Lead inválido." };
  const erro = await registrarContato(await createClient(), id, {
    tipo: "mensagem",
    texto: m ? `Abriu a mensagem “${m.rotulo}”` : "Abriu a conversa no WhatsApp",
    avancar: chave === "valores" ? { de: ["novo", "conversa"], para: "proposta" } : { de: ["novo"], para: "conversa" },
  });
  atualizar();
  return { erro };
}

export type ItemHistorico = { id: number; tipo: string; texto: string; quando: string; autor: string | null };

export async function lerHistorico(id: string): Promise<ItemHistorico[]> {
  if (!UUID.test(id)) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("lead_historico")
    .select("id, tipo, texto, criado_em, autor:perfis(nome)")
    .eq("interessado_id", id)
    .order("id", { ascending: false })
    .limit(200);
  return (data ?? []).map((h) => ({ id: h.id, tipo: h.tipo, texto: h.texto, quando: h.criado_em, autor: h.autor?.nome?.split(" ")[0] ?? null }));
}

export type JaExiste = { tipo: "lead" | "aluno"; id: string; nome: string };

/** Mesmo WhatsApp em outro lead ou em aluno: a tela avisa e oferece abrir, sem bloquear. */
export async function buscarWhatsApp(telefone: string, ignorar: string | null): Promise<JaExiste[]> {
  const n = somenteDigitos(telefone);
  if (n.length < 10 || n.length > 11) return [];
  // Com e sem o 9 na frente é o mesmo aparelho.
  const iguais = [n, n.length === 11 && n[2] === "9" ? n.slice(0, 2) + n.slice(3) : `${n.slice(0, 2)}9${n.slice(2)}`].filter((x) => x.length <= 11);
  const supabase = await createClient();
  const [leads, alunos] = await Promise.all([
    supabase.from("interessados").select("id, nome").in("telefone", iguais).limit(4),
    supabase.from("alunos").select("id, nome").in("telefone", iguais).limit(3),
  ]);
  return [
    ...(leads.data ?? []).filter((l) => l.id !== ignorar).slice(0, 3).map((l) => ({ tipo: "lead" as const, ...l })),
    ...(alunos.data ?? []).map((a) => ({ tipo: "aluno" as const, ...a })),
  ];
}

export async function apagarLead(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Lead inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("interessados").delete().eq("id", id).select("id");
  if (error || !data?.length) return { erro: "Não foi possível apagar." };
  atualizar();
  return { erro: null };
}

/** Ex-aluno: "Contatado" esconde da lista por 90 dias (fica registrado quem e quando). */
export async function marcarContatado(alunoId: string): Promise<Resultado> {
  if (!UUID.test(alunoId)) return { erro: "Aluno inválido." };
  const supabase = await createClient();
  const { data: c } = await supabase.auth.getClaims();
  const eu = c?.claims?.sub;
  if (!eu) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.from("ex_alunos_contatos").insert({ aluno_id: alunoId, contatado_por: eu });
  if (error) return { erro: "Não foi possível registrar. Tente de novo." };
  atualizar();
  return { erro: null };
}

/** Ex-aluno que quer outro curso vira lead (sai da lista de ex-alunos enquanto estiver aberto). */
export async function exAlunoVirouLead(alunoId: string, cursoId: string | null): Promise<Resultado> {
  if (!UUID.test(alunoId) || (cursoId !== null && !UUID.test(cursoId))) return { erro: "Aluno inválido." };
  const supabase = await createClient();
  const { data: c } = await supabase.auth.getClaims();
  const eu = c?.claims?.sub;
  if (!eu) return { erro: "Sessão expirada. Entre de novo." };
  const [{ data: aluno }, { data: origem }, { data: vendedor }] = await Promise.all([
    supabase.from("alunos").select("nome, telefone, interesse_outro_curso").eq("id", alunoId).maybeSingle(),
    supabase.from("origens").select("id").is("pai_id", null).ilike("nome", "já foi aluno").maybeSingle(),
    supabase.from("vendedores").select("id").eq("usuario_id", eu).maybeSingle(),
  ]);
  if (!aluno) return { erro: "Aluno não encontrado." };
  const fone = somenteDigitos(aluno.telefone ?? "");
  const { data, error } = await supabase
    .from("interessados")
    .insert({
      nome: aluno.nome,
      telefone: fone.length === 10 || fone.length === 11 ? fone : null,
      curso_id: cursoId,
      origem_id: origem?.id ?? null,
      vendedor_id: vendedor?.id ?? null,
      observacao: aluno.interesse_outro_curso ? `Interesse informado no cadastro: ${aluno.interesse_outro_curso}` : null,
      situacao: "conversa",
      ex_aluno_id: alunoId,
    })
    .select("id")
    .single();
  if (error || !data) return { erro: "Não foi possível criar o lead." };
  atualizar();
  return { erro: null, id: data.id };
}
