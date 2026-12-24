"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cifrarSenha, plataformaConfigurada } from "@/lib/cripto/plataforma";
import { cpfValido, lerMoeda, somenteDigitos, UFS } from "@/lib/formatos";
import { Constants, type Database } from "@/lib/supabase/database.types";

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
  const nome = texto(fd, "nome", 150);
  const cpf = somenteDigitos(String(fd.get("cpf") ?? ""));
  const nascimento = data(fd, "nascimento");
  const telefone = somenteDigitos(String(fd.get("telefone") ?? ""));
  const uf = opcao(fd, "uf", UFS);
  const cidade = texto(fd, "cidade", 100);
  const bairro = texto(fd, "bairro", 100);

  if (!alunoId) return { erro: "Aluno inválido." };
  if (!nome || nome.length < 3) return { erro: "Informe o nome completo." };
  if (!cpfValido(cpf)) return { erro: "CPF inválido." };
  if (!nascimento) return { erro: "Informe a data de nascimento." };
  if (telefone.length < 10 || telefone.length > 11) return { erro: "Informe o WhatsApp com DDD." };
  if (!uf || !cidade || !bairro) return { erro: "Informe estado, cidade e bairro." };

  const supabase = await createClient();
  const { data: atual } = await supabase
    .from("alunos")
    .select("consentimento_marketing_em")
    .eq("id", alunoId)
    .maybeSingle();
  if (!atual) return { erro: "Aluno não encontrado." };
  const marketing = fd.get("marketing") === "on";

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
      genero: texto(fd, "genero", 50),
      escolaridade: texto(fd, "escolaridade", 100),
      como_conheceu: texto(fd, "como_conheceu", 150),
      interesse_outro_curso: texto(fd, "interesse_outro_curso", 150),
      // Mantém a data do aceite original; só marca/desmarca.
      consentimento_marketing_em: marketing ? (atual.consentimento_marketing_em ?? new Date().toISOString()) : null,
    })
    .eq("id", alunoId);
  if (error) return { erro: erroBanco(error.code) };

  revalidatePath("/", "layout");
  return { erro: null, ok: true };
}

export async function salvarMatricula(_: EstadoEdicao, fd: FormData): Promise<EstadoEdicao> {
  const matriculaId = id(fd, "matricula_id");
  const status = opcao(fd, "status", Constants.public.Enums.matricula_status);
  const conclusao = data(fd, "data_conclusao");
  const retirada = data(fd, "data_retirada_certificado");
  const solicitado = data(fd, "certificado_solicitado_em");
  const chegou = data(fd, "certificado_chegou_em");
  const inicio = data(fd, "data_inicio");
  const meses = texto(fd, "periodo_plataforma_meses") ? Number(fd.get("periodo_plataforma_meses")) : null;
  const prazoMin = data(fd, "prazo_min_conclusao");
  const prazoMax = data(fd, "prazo_max_conclusao");
  const forma = opcao(fd, "forma_pagamento", Constants.public.Enums.forma_pagamento);

  if (!matriculaId || !status) return { erro: "Matrícula inválida." };
  if (!inicio) return { erro: "Informe a data do contrato." };
  if ((status === "concluido" || status === "certificado_retirado") && !conclusao) {
    return { erro: "Para marcar como concluído, informe a data de conclusão." };
  }
  if (status === "certificado_retirado" && !retirada) {
    return { erro: "Informe a data em que o certificado foi retirado." };
  }
  if (status !== "certificado_retirado" && retirada) {
    return { erro: "Data de retirada preenchida: mude a situação para “Certificado retirado” ou apague a data." };
  }
  if (conclusao && conclusao < inicio) return { erro: "A conclusão não pode ser antes do contrato." };
  if (retirada && conclusao && retirada < conclusao) return { erro: "A retirada não pode ser antes da conclusão." };
  if (solicitado && chegou && chegou < solicitado) return { erro: "O certificado não pode chegar antes de ser solicitado." };
  if (prazoMin && prazoMax && prazoMax < prazoMin) return { erro: "O prazo máximo precisa ser depois do mínimo." };
  if (meses !== null && (!Number.isInteger(meses) || meses < 1 || meses > 120)) {
    return { erro: "Período da plataforma: de 1 a 120 meses." };
  }

  const boleto = forma === "boleto";
  const dados: Database["public"]["Tables"]["matriculas"]["Update"] = {
    status,
    data_inicio: inicio,
    data_conclusao: conclusao,
    data_retirada_certificado: retirada,
    certificado_solicitado_em: solicitado,
    certificado_chegou_em: chegou,
    polo_id: id(fd, "polo_id"),
    instituicao_id: id(fd, "instituicao_id"),
    vendedor_id: id(fd, "vendedor_id"),
    provas: opcao(fd, "provas", Constants.public.Enums.modalidade_prova),
    nivelamento: fd.get("nivelamento") === "on",
    liberacao_login: data(fd, "liberacao_login"),
    periodo_plataforma_meses: meses,
    prazo_min_conclusao: prazoMin,
    prazo_max_conclusao: prazoMax,
    preco: lerMoeda(String(fd.get("preco") ?? "")),
    forma_pagamento: forma,
    boleto_condicoes: boleto ? texto(fd, "boleto_condicoes") : null,
    boleto_primeira_parcela: boleto ? data(fd, "boleto_primeira_parcela") : null,
    boleto_ultima_parcela: boleto ? data(fd, "boleto_ultima_parcela") : null,
    boleto_cobranca: boleto ? texto(fd, "boleto_cobranca") : null,
    plataforma_email: texto(fd, "plataforma_email", 150),
  };

  // Senha: em branco mantém a atual; "remover" apaga; nova é cifrada.
  const novaSenha = String(fd.get("plataforma_senha") ?? "");
  if (fd.get("remover_senha") === "on") {
    dados.plataforma_senha_cifrada = null;
  } else if (novaSenha) {
    if (!plataformaConfigurada()) return { erro: "Chave de cifra não configurada no servidor." };
    dados.plataforma_senha_cifrada = cifrarSenha(novaSenha.slice(0, 200));
  }

  const supabase = await createClient();
  const { error } = await supabase.from("matriculas").update(dados).eq("id", matriculaId);
  if (error) return { erro: erroBanco(error.code) };

  revalidatePath("/", "layout");
  return { erro: null, ok: true };
}
