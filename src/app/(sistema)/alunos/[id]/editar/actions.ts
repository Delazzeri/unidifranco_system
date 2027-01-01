"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cifrarSenha, conferirLiberacao, plataformaConfigurada } from "@/lib/cripto/plataforma";
import { cpfValido, formatarMoeda, formatarNome, hojeISO, lerMoeda, somenteDigitos, UFS } from "@/lib/formatos";
import { Constants, type Database } from "@/lib/supabase/database.types";
import { conferirSoma, lerPagamentos } from "@/lib/pagamentos";
import { cruzarPagamentos } from "@/lib/financeiro";
import { lerComoConheceu } from "@/lib/como-conheceu";
import { sincronizarDepois } from "@/lib/drive-aluno";

export type EstadoEdicao = { erro: string | null; ok?: boolean };

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

function texto(fd: FormData, nome: string, max = 200): string | null {
  const v = String(fd.get(nome) ?? "").trim().replace(/\s+/g, " ");
  return v ? v.slice(0, max) : null;
}
function data(fd: FormData, nome: string): string | null {
  const v = texto(fd, nome);
  return v && DATA.test(v) ? v : null;
}
function id(fd: FormData, nome: string): string | null {
  const v = texto(fd, nome);
  return v && UUID.test(v) ? v : null;
}
function opcao<T extends readonly string[]>(fd: FormData, nome: string, valores: T): T[number] | null {
  const v = texto(fd, nome);
  return v && (valores as readonly string[]).includes(v) ? (v as T[number]) : null;
}

function erroBanco(codigo: string | undefined): string {
  if (codigo === "23505") return "Já existe outro aluno com este CPF.";
  if (codigo === "23514") return "Alguma data ou valor está fora do esperado. Confira as datas.";
  if (codigo === "42501") return "Sua conta não tem permissão.";
  return "Não foi possível salvar. Tente de novo.";
}

export async function salvarAluno(_: EstadoEdicao, fd: FormData): Promise<EstadoEdicao> {
  const alunoId = id(fd, "aluno_id");
  // Nome sempre no padrão "João da Silva", mesmo digitado todo em maiúsculas ou minúsculas.
  const nome = formatarNome(texto(fd, "nome", 150) ?? "") || null;
  const cpf = somenteDigitos(String(fd.get("cpf") ?? ""));
  const nascimento = data(fd, "nascimento");
  const telefone = somenteDigitos(String(fd.get("telefone") ?? ""));
  const uf = opcao(fd, "uf", UFS);
  const cidade = texto(fd, "cidade", 100);
  const bairro = texto(fd, "bairro", 100);
  const cep = somenteDigitos(String(fd.get("cep") ?? ""));
  if (cep && cep.length !== 8) return { erro: "CEP precisa ter 8 números." };

  if (!alunoId) return { erro: "Aluno inválido." };
  if (!nome || nome.length < 3) return { erro: "Informe o nome completo." };
  if (!cpfValido(cpf)) return { erro: "CPF inválido." };
  if (!nascimento) return { erro: "Informe a data de nascimento." };
  if (telefone.length < 10 || telefone.length > 11) return { erro: "Informe o WhatsApp com DDD." };
  if (!uf || !cidade || !bairro) return { erro: "Informe estado, cidade e bairro." };
  const genero = texto(fd, "genero", 50);
  if (!genero) return { erro: "Informe o gênero." };

  const supabase = await createClient();
  const comoConheceu = await lerComoConheceu(supabase, fd);
  if ("erro" in comoConheceu) return { erro: comoConheceu.erro };
  const { data: atual } = await supabase
    .from("alunos")
    .select("nome")
    .eq("id", alunoId)
    .maybeSingle();
  if (!atual) return { erro: "Aluno não encontrado." };

  const { error } = await supabase
    .from("alunos")
    .update({
      nome,
      cpf,
      nascimento,
      telefone,
      email: texto(fd, "email", 150),
      uf,
      cidade,
      cidade_ibge: Number(fd.get("cidade_ibge")) || null,
      bairro,
      cep: cep || null,
      genero,
      ...comoConheceu,
      indicado_por_id: comoConheceu.indicado_por_id === alunoId ? null : comoConheceu.indicado_por_id,
      interesse_outro_curso: texto(fd, "interesse_outro_curso", 150),
    })
    .eq("id", alunoId);
  if (error) return { erro: erroBanco(error.code) };
  sincronizarDepois(supabase, alunoId, atual.nome !== nome);

  revalidatePath("/", "layout");
  return { erro: null, ok: true };
}

// Com boleto aberto no Asaas, o preço do curso só muda se o total continuar igual ao que está sendo cobrado.
async function conferirPrecoComBoletos(supabase: Awaited<ReturnType<typeof createClient>>, matriculaId: string, preco: number): Promise<string | null> {
  const { data: atual, error } = await supabase.from("matriculas").select("aluno_id, preco").eq("id", matriculaId).maybeSingle();
  if (error) return erroBanco(error.code);
  if (!atual || (atual.preco ?? 0) === preco) return null;
  const [boletos, cursos, pagamentos] = await Promise.all([
    supabase.from("parcelas").select("id", { count: "exact", head: true }).eq("aluno_id", atual.aluno_id).not("asaas_id", "is", null).is("pago_em", null),
    supabase.from("matriculas").select("id, preco, status").eq("aluno_id", atual.aluno_id),
    supabase.from("pagamentos").select("valor").eq("aluno_id", atual.aluno_id),
  ]);
  const falha = boletos.error ?? cursos.error ?? pagamentos.error;
  if (falha) return erroBanco(falha.code);
  if (!boletos.count) return null;
  const total = (cursos.data ?? []).filter((m) => m.status !== "cancelado").reduce((s, m) => s + (m.id === matriculaId ? preco : (m.preco ?? 0)), 0);
  const cobrado = (pagamentos.data ?? []).reduce((s, p) => s + p.valor, 0);
  if (Math.round(total * 100) === Math.round(cobrado * 100)) return null;
  return `Há boletos abertos no Asaas e o pagamento combinado é ${formatarMoeda(cobrado)}. Para mudar o preço, cancele os boletos na ficha, em Cursos, mude o preço e o pagamento e gere de novo.`;
}

export async function salvarMatricula(_: EstadoEdicao, fd: FormData): Promise<EstadoEdicao> {
  const matriculaId = id(fd, "matricula_id");
  // Situação não se escolhe: só Trancado, Abandono ou Cancelado. Fora isso, ela sai das datas de cada etapa (veja abaixo).
  const especial = opcao(fd, "situacao_especial", ["normal", "trancado", "abandono", "cancelado"] as const);
  const conclusao = data(fd, "data_conclusao");
  const retirada = data(fd, "data_retirada_certificado");
  const solicitado = data(fd, "certificado_solicitado_em");
  const chegou = data(fd, "certificado_chegou_em");
  const agendada = data(fd, "retirada_agendada");
  const inicio = data(fd, "data_inicio");
  const canceladoEm = especial === "cancelado" ? data(fd, "cancelado_em") : null;
  if (!matriculaId || !especial) return { erro: "Matrícula inválida." };
  const supabase = await createClient();

  // Modalidade pela instituição: com as duas, vale a escolhida; prova única não tem login, plataforma, meses nem prazos.
  const instituicaoId = id(fd, "instituicao_id");
  let provaUnica = false;
  if (instituicaoId) {
    const { data: inst } = await supabase.from("instituicoes_certificadoras").select("tem_plataforma, tem_prova_unica").eq("id", instituicaoId).maybeSingle();
    if (!inst) return { erro: "Instituição intermediadora não encontrada." };
    const modo = fd.get("modo");
    if (inst.tem_plataforma && inst.tem_prova_unica && modo !== "plataforma" && modo !== "prova_unica") {
      return { erro: "Escolha a modalidade: acesso à plataforma ou somente prova única." };
    }
    provaUnica = inst.tem_prova_unica && (!inst.tem_plataforma || modo === "prova_unica");
  }
  const meses = !provaUnica && texto(fd, "periodo_plataforma_meses") ? Number(fd.get("periodo_plataforma_meses")) : null;
  const prazoMin = provaUnica ? null : data(fd, "prazo_min_conclusao");
  const prazoMax = provaUnica ? null : data(fd, "prazo_max_conclusao");
  const liberacao = provaUnica ? null : data(fd, "liberacao_login");
  const dataProva = provaUnica ? data(fd, "data_prova") : null;
  if (!inicio) return { erro: "Informe a data do contrato." };
  // Etapas só depois de acontecerem: nenhuma data de etapa no futuro.
  const hoje = hojeISO();
  const futuras = (
    [
      [liberacao, "liberação do login"],
      [conclusao, "conclusão"],
      [solicitado, "certificado solicitado"],
      [chegou, "certificado chegou"],
      [retirada, "certificado retirado"],
    ] as const
  ).filter(([d]) => d && d > hoje);
  if (futuras.length) {
    return { erro: `A data de ${futuras.map(([, n]) => n).join(", ")} não pode ser depois de hoje. Preencha no dia em que acontecer.` };
  }
  if (canceladoEm && (canceladoEm > hoje || canceladoEm < inicio)) return { erro: "A data do cancelamento precisa ficar entre a data do contrato e hoje." };
  if (retirada && !conclusao) return { erro: "Para informar a retirada do certificado, informe também a conclusão." };
  if (conclusao && conclusao < inicio) return { erro: "A conclusão não pode ser antes do contrato." };
  if (retirada && conclusao && retirada < conclusao) return { erro: "A retirada não pode ser antes da conclusão." };
  if (agendada && conclusao && agendada < conclusao) return { erro: "A retirada agendada não pode ser antes da conclusão." };
  if (solicitado && chegou && chegou < solicitado) return { erro: "O certificado não pode chegar antes de ser solicitado." };
  if (prazoMin && prazoMax && prazoMax < prazoMin) return { erro: "O prazo máximo precisa ser depois do mínimo." };
  if (meses !== null && (!Number.isInteger(meses) || meses < 0 || meses > 120)) {
    return { erro: "Período da plataforma: de 0 a 120 meses (0 = sem acesso, prova única)." };
  }

  // Situação pelas datas: retirada → certificado_retirado ("Concluído" na tela); conclusão → concluido ("Retirar certificado"); login liberado (ou, na prova única,
  // data da prova marcada) → Em curso.
  const status =
    especial !== "normal"
      ? especial
      : retirada
        ? "certificado_retirado"
        : conclusao
          ? "concluido"
          : liberacao || dataProva
            ? "em_curso"
            : "matriculado";
  const dados: Database["public"]["Tables"]["matriculas"]["Update"] = {
    status,
    data_inicio: inicio,
    data_conclusao: conclusao,
    data_retirada_certificado: retirada,
    certificado_solicitado_em: solicitado,
    certificado_chegou_em: chegou,
    retirada_agendada: agendada,
    // Em branco, o banco põe o dia de hoje.
    cancelado_em: canceladoEm,
    polo_id: id(fd, "polo_id"),
    instituicao_id: instituicaoId,
    instituicao_certificadora: texto(fd, "instituicao_certificadora", 150),
    vendedor_id: id(fd, "vendedor_id"),
    ...(fd.has("habilitacao_id") ? { habilitacao_id: id(fd, "habilitacao_id") } : {}),
    provas: opcao(fd, "provas", Constants.public.Enums.modalidade_prova),
    nivelamento: fd.get("nivelamento") === "on",
    liberacao_login: liberacao,
    periodo_plataforma_meses: meses,
    prazo_min_conclusao: prazoMin,
    prazo_max_conclusao: prazoMax,
    preco: lerMoeda(String(fd.get("preco") ?? "")),
    plataforma_email: provaUnica ? null : texto(fd, "plataforma_email", 150),
    prova_unica: provaUnica,
    data_prova: dataProva,
    ...(provaUnica ? { plataforma_senha_cifrada: null } : {}),
  };

  const erroPreco = await conferirPrecoComBoletos(supabase, matriculaId, dados.preco ?? 0);
  if (erroPreco) return { erro: erroPreco };

  // Senha: em branco mantém a atual; nova é cifrada. Trocar uma senha já salva exige a liberação dada ao confirmar
  // a própria senha de acesso (vale 10 minutos, só para esta matrícula e este usuário).
  const novaSenha = provaUnica ? "" : String(fd.get("plataforma_senha") ?? "");
  if (provaUnica) {
    // Passar para prova única apaga a senha salva: exige a mesma confirmação de quem troca a senha.
    const { data: atual } = await supabase.from("matriculas").select("plataforma_senha_cifrada").eq("id", matriculaId).maybeSingle();
    if (atual?.plataforma_senha_cifrada) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !conferirLiberacao(String(fd.get("plataforma_liberacao") ?? ""), matriculaId, user.id)) {
        return { erro: "Esta matrícula tem senha da plataforma salva. Para passar para prova única, clique no olho e confirme a sua senha de acesso." };
      }
    }
  }
  if (novaSenha) {
    if (!plataformaConfigurada()) return { erro: "Chave de cifra não configurada no servidor." };
    const { data: atual } = await supabase.from("matriculas").select("plataforma_senha_cifrada").eq("id", matriculaId).maybeSingle();
    if (atual?.plataforma_senha_cifrada) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !conferirLiberacao(String(fd.get("plataforma_liberacao") ?? ""), matriculaId, user.id)) {
        return { erro: "Para trocar a senha da plataforma, clique no olho e confirme a sua senha de acesso (vale 10 minutos)." };
      }
    }
    dados.plataforma_senha_cifrada = cifrarSenha(novaSenha.slice(0, 200));
  }

  const { data: salva, error } = await supabase
    .from("matriculas")
    .update(dados)
    .eq("id", matriculaId)
    .select("aluno_id")
    .maybeSingle();
  if (error) return { erro: erroBanco(error.code) };
  if (salva) sincronizarDepois(supabase, salva.aluno_id);

  revalidatePath("/", "layout");
  return { erro: null, ok: true };
}

// Altera as formas de pagamento do aluno. O que já existe é alterado, não recriado: as parcelas de boleto já
// recebidas ficam (o banco redivide só o que falta). Inclui antes de apagar, para não perder nada se algo falhar. Tudo fica no histórico e no registro de atividades.
export async function salvarPagamentos(_: EstadoEdicao, fd: FormData): Promise<EstadoEdicao> {
  const alunoId = id(fd, "aluno_id");
  if (!alunoId) return { erro: "Aluno inválido." };
  const { pagamentos, erro } = lerPagamentos(fd);
  if (erro) return { erro };

  const supabase = await createClient();
  const [{ data: matriculas, error: e1 }, { data: antigos, error: e2 }] = await Promise.all([
    supabase.from("matriculas").select("preco, status").eq("aluno_id", alunoId),
    supabase.from("pagamentos").select("id, forma, valor, parcelas, primeiro_vencimento, cobranca").eq("aluno_id", alunoId).order("criado_em").order("id"),
  ]);
  if (e1 || e2) return { erro: erroBanco((e1 ?? e2)?.code) };
  const total = (matriculas ?? []).filter((m) => m.status !== "cancelado").reduce((s, m) => s + (m.preco ?? 0), 0);
  const erroSoma = conferirSoma(pagamentos, total);
  if (erroSoma) return { erro: erroSoma };

  const { pares, incluir, excluir } = cruzarPagamentos(antigos ?? [], pagamentos);
  // Boleto com parcela recebida não pode sumir nem ficar menor do que já entrou.
  const { data: atuais, error: e6 } = await supabase
    .from("parcelas")
    .select("pagamento_id, valor, pago_em, asaas_id")
    .eq("aluno_id", alunoId);
  if (e6) return { erro: erroBanco(e6.code) };
  const pagas = (atuais ?? []).filter((x) => x.pago_em);
  // Boleto aberto no Asaas continuaria valendo com o valor antigo: primeiro cancela, depois muda.
  const noAsaas = new Set((atuais ?? []).filter((x) => x.asaas_id && !x.pago_em).map((x) => x.pagamento_id));
  const muda = pares.filter((p) => p.antigo.valor !== p.novo.valor || p.antigo.parcelas !== p.novo.parcelas || p.antigo.primeiro_vencimento !== p.novo.primeiro_vencimento);
  if (excluir.some((p) => noAsaas.has(p.id)) || muda.some((p) => noAsaas.has(p.antigo.id))) {
    return { erro: "Este pagamento tem boletos abertos no Asaas. Cancele os boletos na ficha, em Cursos, mude o pagamento e gere de novo." };
  }
  const recebido = (pagamentoId: string) =>
    Math.round(pagas.filter((x) => x.pagamento_id === pagamentoId).reduce((s, x) => s + x.valor, 0) * 100) / 100;
  if (excluir.some((p) => p.forma === "boleto" && recebido(p.id) > 0)) {
    return { erro: "Este boleto já tem parcela recebida. Desfaça o recebimento em Financeiro, Recebimentos, antes de tirar ou trocar a forma." };
  }
  const menor = pares.find((p) => p.antigo.forma === "boleto" && p.novo.valor < recebido(p.antigo.id));
  if (menor) return { erro: `O boleto já recebeu ${formatarMoeda(recebido(menor.antigo.id))}; o valor não pode ser menor do que isso.` };

  for (const { antigo, novo } of pares) {
    const igual =
      antigo.valor === novo.valor &&
      antigo.parcelas === novo.parcelas &&
      antigo.primeiro_vencimento === novo.primeiro_vencimento &&
      antigo.cobranca === novo.cobranca;
    if (igual) continue;
    const { error } = await supabase.from("pagamentos").update(novo).eq("id", antigo.id);
    if (error) return { erro: erroBanco(error.code) };
  }
  if (incluir.length) {
    const { error: e3 } = await supabase.from("pagamentos").insert(incluir.map((p) => ({ ...p, aluno_id: alunoId })));
    if (e3) return { erro: erroBanco(e3.code) };
  }
  const ids = excluir.map((p) => p.id);
  if (ids.length) {
    const { error: e4 } = await supabase.from("pagamentos").delete().in("id", ids);
    if (e4) return { erro: erroBanco(e4.code) };
  }
  const { error: e5 } = await supabase
    .from("alunos")
    .update({ pagamento_observacao: texto(fd, "pagamento_observacao", 500) })
    .eq("id", alunoId);
  if (e5) return { erro: erroBanco(e5.code) };
  sincronizarDepois(supabase, alunoId);

  revalidatePath("/", "layout");
  return { erro: null, ok: true };
}
