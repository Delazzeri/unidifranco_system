"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cifrarSenha, plataformaConfigurada } from "@/lib/cripto/plataforma";
import { cpfValido, lerMoeda, somenteDigitos, UFS } from "@/lib/formatos";
import { Constants, type Json } from "@/lib/supabase/database.types";

export type EstadoCadastro = { erro: string | null };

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
  const nome = texto(fd, "nome", 150);
  const cpf = somenteDigitos(String(fd.get("cpf") ?? ""));
  const nascimento = data(fd, "nascimento");
  const telefone = somenteDigitos(String(fd.get("telefone") ?? ""));
  const uf = opcao(fd, "uf", UFS);
  const cidade = texto(fd, "cidade", 100);
  const cidadeIbge = Number(fd.get("cidade_ibge")) || null;
  const bairro = texto(fd, "bairro", 100);

  if (!nome || nome.length < 3) return { erro: "Informe o nome completo do aluno." };
  if (!cpfValido(cpf)) return { erro: "CPF inválido. Confira os números." };
  if (!nascimento) return { erro: "Informe a data de nascimento." };
  if (telefone.length < 10 || telefone.length > 11) return { erro: "Informe o WhatsApp com DDD." };
  if (!uf || !cidade || !bairro) return { erro: "Informe estado, cidade e bairro." };

  const cursos = fd.getAll("curso_id").map(String).filter((c) => UUID.test(c));
  const precos = fd.getAll("preco").map((p) => lerMoeda(String(p)));
  if (cursos.length === 0) return { erro: "Escolha ao menos um curso." };
  if (cursos.length > 10) return { erro: "Máximo de 10 cursos por cadastro." };

  const poloId = id(fd, "polo_id");
  const instituicaoId = id(fd, "instituicao_id");
  const provas = opcao(fd, "provas", Constants.public.Enums.modalidade_prova);
  const meses = Number(fd.get("periodo_plataforma_meses"));
  const formaPagamento = opcao(fd, "forma_pagamento", Constants.public.Enums.forma_pagamento);
  if (!poloId || !instituicaoId) return { erro: "Escolha o polo e a instituição certificadora." };
  if (!provas) return { erro: "Escolha como serão as provas." };
  if (!Number.isInteger(meses) || meses < 1 || meses > 120) {
    return { erro: "Informe o período de acesso à plataforma em meses." };
  }
  if (!formaPagamento) return { erro: "Escolha a forma de pagamento." };

  const prazoMin = data(fd, "prazo_min_conclusao");
  const prazoMax = data(fd, "prazo_max_conclusao");
  if (prazoMin && prazoMax && prazoMax < prazoMin) {
    return { erro: "O prazo máximo precisa ser depois do prazo mínimo." };
  }
  const boleto = formaPagamento === "boleto";
  const primeira = boleto ? data(fd, "boleto_primeira_parcela") : null;
  const ultima = boleto ? data(fd, "boleto_ultima_parcela") : null;
  if (primeira && ultima && ultima < primeira) {
    return { erro: "A última parcela precisa ser depois da primeira." };
  }

  const senha = String(fd.get("plataforma_senha") ?? "");
  let senhaCifrada: string | null = null;
  if (senha) {
    if (!plataformaConfigurada()) {
      return { erro: "Chave de cifra não configurada no servidor: salve sem a senha da plataforma." };
    }
    senhaCifrada = cifrarSenha(senha.slice(0, 200));
  }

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
    genero: texto(fd, "genero", 50),
    escolaridade: texto(fd, "escolaridade", 100),
    como_conheceu: texto(fd, "como_conheceu", 150),
    interesse_outro_curso: texto(fd, "interesse_outro_curso", 150),
    consentimento_marketing_em: fd.get("marketing") === "on" ? new Date().toISOString() : null,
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
    liberacao_login: data(fd, "liberacao_login"),
    periodo_plataforma_meses: meses,
    forma_pagamento: formaPagamento,
    boleto_condicoes: boleto ? texto(fd, "boleto_condicoes", 200) : null,
    boleto_primeira_parcela: primeira,
    boleto_ultima_parcela: ultima,
    boleto_cobranca: boleto ? texto(fd, "boleto_cobranca", 200) : null,
    plataforma_email: texto(fd, "plataforma_email", 150),
    plataforma_senha_cifrada: senhaCifrada,
  };
  const matriculas = cursos.map((curso_id, i) => ({ ...comum, curso_id, preco: precos[i] ?? null }));

  const supabase = await createClient();
  const { data: novoId, error } = await supabase.rpc("cadastrar_aluno", {
    aluno: aluno as Json,
    matricula: matriculas as Json,
  });

  if (error || !novoId) {
    if (error?.code === "23505") return { erro: "Já existe um aluno com este CPF." };
    if (error?.code === "42501") return { erro: "Sua conta não tem permissão para cadastrar." };
    if (error?.code === "23514") return { erro: "Algum dado está fora do esperado. Confira as datas e valores." };
    return { erro: "Não foi possível salvar o cadastro. Tente de novo." };
  }

  revalidatePath("/", "layout");
  redirect(`/alunos/${novoId}?novo=1`);
}
