"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { obterPerfil } from "@/lib/auth/sessao";
import { avisarNovoAluno } from "@/lib/push-eventos";
import { createClient } from "@/lib/supabase/server";
import { cifrarSenha, plataformaConfigurada } from "@/lib/cripto/plataforma";
import { cpfValido, formatarNome, hojeISO, lerMoeda, somenteDigitos, UFS } from "@/lib/formatos";
import { Constants, type Json } from "@/lib/supabase/database.types";
import { conferirSoma, lerPagamentos } from "@/lib/pagamentos";
import { garantirPastaAluno, sincronizarDepois } from "@/lib/drive-aluno";
import { lerComoConheceu } from "@/lib/como-conheceu";

export type EstadoCadastro = { erro: string | null; alunoId?: string };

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

// Valida no servidor (a tela também valida, mas não confiamos só nela),
// cifra a senha da plataforma e grava aluno + matrículas numa só transação.
export async function cadastrarAluno(_: EstadoCadastro, fd: FormData): Promise<EstadoCadastro> {
  // Nome sempre no padrão "João da Silva", mesmo digitado todo em maiúsculas ou minúsculas.
  const nome = formatarNome(texto(fd, "nome", 150) ?? "") || null;
  const cpf = somenteDigitos(String(fd.get("cpf") ?? ""));
  const nascimento = data(fd, "nascimento");
  const telefone = somenteDigitos(String(fd.get("telefone") ?? ""));
  const uf = opcao(fd, "uf", UFS);
  const cidade = texto(fd, "cidade", 100);
  const cidadeIbge = Number(fd.get("cidade_ibge")) || null;
  const bairro = texto(fd, "bairro", 100);
  const cep = somenteDigitos(String(fd.get("cep") ?? ""));
  if (cep && cep.length !== 8) return { erro: "CEP precisa ter 8 números." };

  if (!nome || nome.length < 3) return { erro: "Informe o nome completo do aluno." };
  if (!cpfValido(cpf)) return { erro: "CPF inválido. Confira os números." };
  if (!nascimento) return { erro: "Informe a data de nascimento." };
  if (telefone.length < 10 || telefone.length > 11) return { erro: "Informe o WhatsApp com DDD." };
  if (!uf || !cidade || !bairro) return { erro: "Informe estado, cidade e bairro." };

  const cursos = fd.getAll("curso_id").map(String).filter((c) => UUID.test(c));
  const precos = fd.getAll("preco").map((p) => lerMoeda(String(p)));
  const especificos = fd.getAll("habilitacao_id").map((h) => (UUID.test(String(h)) ? String(h) : null));
  if (cursos.length === 0) return { erro: "Escolha ao menos um curso." };
  if (cursos.length > 10) return { erro: "Máximo de 10 cursos por cadastro." };

  const poloId = id(fd, "polo_id");
  const instituicaoId = id(fd, "instituicao_id");
  const provas = opcao(fd, "provas", Constants.public.Enums.modalidade_prova);
  // 0 vale (prova única, sem plataforma); campo vazio não (Number("") daria 0).
  const textoMeses = String(fd.get("periodo_plataforma_meses") ?? "").trim();
  const meses = textoMeses === "" ? NaN : Number(textoMeses);
  if (!poloId || !instituicaoId) return { erro: "Escolha o polo e a instituição intermediadora." };
  const genero = texto(fd, "genero", 50);
  if (!genero) return { erro: "Informe o gênero." };
  if (!fd.get("origem_id")) return { erro: "Informe como o aluno conheceu a escola." };
  if (!provas) return { erro: "Escolha como serão as provas." };
  // Modalidade: a instituição diz quais oferece; prova única não tem plataforma, login, meses nem prazos.
  const { data: inst } = await (await createClient())
    .from("instituicoes_certificadoras")
    .select("tem_plataforma, tem_prova_unica")
    .eq("id", instituicaoId)
    .maybeSingle();
  if (!inst) return { erro: "Instituição intermediadora não encontrada." };
  const modo = fd.get("modo");
  const provaUnica = inst.tem_prova_unica && (!inst.tem_plataforma || modo === "prova_unica");
  if (inst.tem_plataforma && inst.tem_prova_unica && modo !== "plataforma" && modo !== "prova_unica") {
    return { erro: "Escolha a modalidade: acesso à plataforma ou somente prova única." };
  }
  if (!provaUnica && (!Number.isInteger(meses) || meses < 0 || meses > 120)) {
    return { erro: "Informe o período de acesso à plataforma em meses (0 = sem acesso, prova única)." };
  }
  const { pagamentos, erro: erroPagamento } = lerPagamentos(fd);
  if (erroPagamento) return { erro: erroPagamento };
  const total = precos.reduce<number>((s, p) => s + (p ?? 0), 0);
  const erroSoma = conferirSoma(pagamentos, total);
  if (erroSoma) return { erro: erroSoma };

  const prazoMin = provaUnica ? null : data(fd, "prazo_min_conclusao");
  const prazoMax = provaUnica ? null : data(fd, "prazo_max_conclusao");
  if (prazoMin && prazoMax && prazoMax < prazoMin) {
    return { erro: "O prazo máximo precisa ser depois do prazo mínimo." };
  }

  const senha = provaUnica ? "" : String(fd.get("plataforma_senha") ?? "");
  let senhaCifrada: string | null = null;
  if (senha) {
    if (!plataformaConfigurada()) {
      return { erro: "Chave de cifra não configurada no servidor: salve sem a senha da plataforma." };
    }
    senhaCifrada = cifrarSenha(senha.slice(0, 200));
  }

  const comoConheceu = await lerComoConheceu(await createClient(), fd);

  if ("erro" in comoConheceu) return { erro: comoConheceu.erro };

  const aluno = {
    nome,
    cpf,
    nascimento,
    telefone,
    email: texto(fd, "email", 150),
    uf,
    cidade,
    cidade_ibge: cidadeIbge,
    bairro,
    cep: cep || null,
    pagamento_observacao: texto(fd, "pagamento_observacao", 500),
    genero,
    ...comoConheceu,
    interesse_outro_curso: texto(fd, "interesse_outro_curso", 150),
  };

  const comum = {
    data_inicio: data(fd, "data_inicio"),
    polo_id: poloId,
    instituicao_id: instituicaoId,
    vendedor_id: id(fd, "vendedor_id"),
    nivelamento: fd.get("nivelamento") === "on",
    provas,
    prazo_min_conclusao: prazoMin,
    prazo_max_conclusao: prazoMax,
    liberacao_login: provaUnica ? null : data(fd, "liberacao_login"),
    periodo_plataforma_meses: provaUnica ? null : meses,
    plataforma_email: provaUnica ? null : texto(fd, "plataforma_email", 150),
    plataforma_senha_cifrada: senhaCifrada,
    prova_unica: provaUnica,
    data_prova: provaUnica ? data(fd, "data_prova") : null,
  };
  // A situação sai das datas: login só com data já chegada (futura não, preencha no dia).
  if (comum.liberacao_login && comum.liberacao_login > hojeISO()) {
    return { erro: "A liberação do login não pode ser depois de hoje. Deixe em branco e preencha no dia em que liberar." };
  }
  const matriculas = cursos.map((curso_id, i) => ({
    ...comum,
    curso_id,
    habilitacao_id: especificos[i] ?? null,
    preco: precos[i] ?? null,
  }));

  const supabase = await createClient();
  // Aluno que já existe (mesmo CPF) e foi mesclado na tela: só acrescenta cursos e pagamentos.
  const mesclarId = id(fd, "mesclar_id");
  let nomeAntigo: string | null = null;
  let observacaoAntiga: string | null = null;
  if (mesclarId) {
    const { data: atual } = await supabase.from("alunos").select("nome, observacao").eq("id", mesclarId).maybeSingle();
    if (!atual) return { erro: "Aluno para mesclar não encontrado." };
    nomeAntigo = atual.nome;
    observacaoAntiga = atual.observacao;
  }
  // Curso com lista de cursos específicos (ex.: Graduação) exige a escolha de um deles.
  const { data: listas } = await supabase.from("habilitacoes").select("curso_id").eq("ativo", true).in("curso_id", cursos);
  const pedem = new Set((listas ?? []).map((h) => h.curso_id));
  if (matriculas.some((m) => pedem.has(m.curso_id) && !m.habilitacao_id)) {
    return { erro: "Escolha qual é o curso específico (ex.: Graduação em Pedagogia)." };
  }
  const { data: novoId, error } = mesclarId
    ? await supabase.rpc("adicionar_matriculas", {
        alvo: mesclarId,
        aluno: aluno as Json,
        matricula: matriculas as Json,
        pagamentos: pagamentos as Json,
      })
    : await supabase.rpc("cadastrar_aluno", {
        aluno: aluno as Json,
        matricula: matriculas as Json,
        pagamentos: pagamentos as Json,
      });

  if (error || !novoId) {
    if (error?.code === "23505") return { erro: "Já existe um aluno com este CPF." };
    if (error?.code === "42501") return { erro: "Sua conta não tem permissão para cadastrar." };
    if (error?.code === "23514") return { erro: "Algum dado está fora do esperado. Confira as datas e valores." };
    if (error?.code === "P0002") return { erro: "O CPF não é o do aluno escolhido para mesclar." };
    if (error?.code === "23503") return { erro: "O curso específico não pertence ao curso escolhido." };
    return { erro: "Não foi possível salvar o cadastro. Tente de novo." };
  }

  // Login já liberado: o curso começou, então a matrícula nasce "em curso". As funções do banco sempre criam
  // "matriculado"; só as novas deste cadastro mudam (as antigas de um aluno mesclado já passaram).
  // Prova única: com a data da prova marcada, também começa "em curso".
  if (comum.liberacao_login || comum.data_prova) {
    const novas = supabase
      .from("matriculas")
      .update({ status: "em_curso" })
      .eq("aluno_id", novoId)
      .eq("status", "matriculado")
      .gte("data_inicio", comum.data_inicio ?? hojeISO());
    await (comum.liberacao_login ? novas.eq("liberacao_login", comum.liberacao_login) : novas.eq("prova_unica", true).eq("data_prova", comum.data_prova!));
  }

  // As funções do banco não conhecem estes campos novos: grava logo depois (mesma sessão, RLS vale).
  if (comoConheceu.indicado_por_id && comoConheceu.indicado_por_id !== novoId) {
    await supabase.from("alunos").update({ indicado_por_id: comoConheceu.indicado_por_id }).eq("id", novoId);
  }
  const interessadoId = id(fd, "interessado_id");
  if (interessadoId) {
    await supabase
      .from("interessados")
      .update({ situacao: "matriculou", aluno_id: novoId, retorno_em: null, motivo: null })
      .eq("id", interessadoId);
  }

  const observacao = String(fd.get("observacao") ?? "").trim().slice(0, 2000);
  if (observacao) {
    // Na mesclagem a observação nova entra depois da antiga.
    const final = observacaoAntiga?.trim() ? `${observacaoAntiga.trim()}\n\n${observacao}`.slice(0, 4000) : observacao;
    await supabase.from("alunos").update({ observacao: final }).eq("id", novoId);
  }

  // Pasta no Drive já no cadastro; se o Drive falhar, o cadastro fica salvo e a ficha
  // mostra o botão para tentar de novo (pasta_status = erro).
  await garantirPastaAluno(supabase, novoId);
  sincronizarDepois(supabase, novoId, nomeAntigo !== null && nomeAntigo !== nome);

  if (!mesclarId) {
    // Push "Novo aluno" para os outros da equipe que ligaram o aviso (depois da resposta).
    const autor = await obterPerfil();
    after(() => avisarNovoAluno(autor.id, autor.nome));
  }

  revalidatePath("/", "layout");
  // A tela envia os documentos escolhidos para a pasta do aluno e depois abre a ficha.
  return { erro: null, alunoId: novoId };
}

export type AlunoComCpf = { id: string; nome: string; matricula_numero: number } | null;

// Confere, durante o preenchimento, se o CPF já está cadastrado (o banco também barra
// pelo unique; isto só avisa antes). Pelo RLS, só usuário ativo enxerga o resultado.
export async function buscarAlunoPorCpf(cpf: string, ignorarId?: string): Promise<AlunoComCpf> {
  const d = somenteDigitos(String(cpf));
  if (!cpfValido(d)) return null;
  const supabase = await createClient();
  let consulta = supabase.from("alunos").select("id, nome, matricula_numero").eq("cpf", d);
  if (ignorarId && UUID.test(ignorarId)) consulta = consulta.neq("id", ignorarId);
  const { data } = await consulta.maybeSingle();
  return data ?? null;
}

export type DadosMesclar = {
  id: string;
  nome: string;
  matricula_numero: number;
  nascimento: string;
  telefone: string | null;
  email: string | null;
  uf: string | null;
  cidade: string | null;
  bairro: string | null;
  cep: string | null;
  genero: string | null;
  origem_id: string | null;
  origem_detalhe_id: string | null;
  origem_indicacao: string | null;
  interesse_outro_curso: string | null;
  cursos: string[];
  documentosEntregues: string[];
};

// Dados de um aluno já cadastrado, para preencher o cadastro quando se escolhe mesclar.
export async function dadosParaMesclar(alunoId: string): Promise<DadosMesclar | null> {
  if (!UUID.test(alunoId)) return null;
  const supabase = await createClient();
  const [{ data: a }, { data: ms }, { data: docs }] = await Promise.all([
    supabase
      .from("alunos")
      .select("id, nome, matricula_numero, nascimento, telefone, email, uf, cidade, bairro, cep, genero, origem_id, origem_detalhe_id, origem_indicacao, interesse_outro_curso")
      .eq("id", alunoId)
      .maybeSingle(),
    supabase.from("matriculas").select("cursos(nome), habilitacoes(nome)").eq("aluno_id", alunoId).order("data_inicio"),
    supabase.from("documentos").select("tipo_id").eq("aluno_id", alunoId).neq("status", "pendente"),
  ]);
  if (!a) return null;
  return {
    ...a,
    cursos: (ms ?? []).map((m) => [m.cursos?.nome, m.habilitacoes?.nome].filter(Boolean).join(": ")),
    documentosEntregues: Array.from(new Set((docs ?? []).map((d) => d.tipo_id))),
  };
}
