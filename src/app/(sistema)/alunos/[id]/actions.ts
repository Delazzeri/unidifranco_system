"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { driveConfigurado, moverParaLixeira } from "@/lib/google/drive";
import { assinarLiberacao, decifrarSenha } from "@/lib/cripto/plataforma";
import { conferirSenhaDoUsuario } from "@/lib/auth/conferir-senha";
import { sincronizarDepois } from "@/lib/drive-aluno";

// Mostra a senha da plataforma só quando alguém pede e confirma a própria senha de acesso ao sistema. A leitura
// passa pelo RLS (usuário inativo não enxerga a matrícula). Junto vai a liberação para trocar a senha na edição.
export async function revelarSenha(
  matriculaId: string,
  senhaAcesso: string,
): Promise<{ senha: string | null; liberacao?: string; erro?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(matriculaId)) return { senha: null, erro: "Matrícula inválida." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { senha: null, erro: "Sessão expirada. Entre de novo." };
  if (!user.identities?.some((i) => i.provider === "email")) {
    return { senha: null, erro: "Sua conta entra só pelo Google e não tem senha. Crie uma senha em Meu perfil." };
  }
  if (!(await conferirSenhaDoUsuario(user.id, user.email, senhaAcesso))) {
    return { senha: null, erro: "Senha incorreta." };
  }
  const { data } = await supabase
    .from("matriculas")
    .select("plataforma_senha_cifrada")
    .eq("id", matriculaId)
    .maybeSingle();
  if (!data?.plataforma_senha_cifrada) return { senha: null, erro: "Sem senha salva." };
  try {
    return { senha: decifrarSenha(data.plataforma_senha_cifrada), liberacao: assinarLiberacao(matriculaId, user.id) };
  } catch {
    return { senha: null, erro: "Não foi possível ler a senha (chave do servidor diferente?)." };
  }
}

export type EstadoExclusao = { erro: string | null; aviso?: string };

// Exclusão protegida por senha: quem confere a senha é a função do banco.
// Depois de apagar, manda a pasta do aluno no Drive para a lixeira.
export async function excluirAluno(_: EstadoExclusao, fd: FormData): Promise<EstadoExclusao> {
  const alunoId = String(fd.get("aluno_id") ?? "");
  const senha = String(fd.get("senha") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(alunoId)) return { erro: "Aluno inválido." };
  if (!senha) return { erro: "Digite a senha de exclusão." };
  if (fd.get("confirmo") !== "on") return { erro: "Marque a confirmação." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("excluir_aluno", { aluno: alunoId, senha });
  if (error) {
    if (error.code === "P0002" && error.message.includes("senha")) {
      return { erro: "A senha de exclusão ainda não foi definida no banco." };
    }
    if (error.message.includes("boleto_asaas_aberto")) return { erro: "O aluno tem boleto aberto no Asaas. Cancele os boletos na ficha, em Cursos, antes de excluir." };
    if (error.code === "42501") return { erro: "Sua conta não tem permissão." };
    return { erro: "Não foi possível excluir. Tente de novo." };
  }
  // Senha errada é anotada no banco: 5 erros em 15 minutos bloqueiam novas tentativas.
  const r = (data ?? {}) as { ok?: boolean; erro?: string; restantes?: number; pasta?: string | null };
  if (r.erro === "bloqueado") return { erro: "Muitas tentativas com a senha errada. Espere 15 minutos." };
  if (!r.ok) {
    const n = r.restantes ?? 0;
    return { erro: n > 0 ? `Senha incorreta. Restam ${n} ${n === 1 ? "tentativa" : "tentativas"}.` : "Senha incorreta. Espere 15 minutos para tentar de novo." };
  }
  const pasta = r.pasta ?? null;

  let aviso: string | undefined;
  if (pasta) {
    try {
      if (!driveConfigurado()) throw new Error("Drive não configurado");
      await moverParaLixeira(pasta);
    } catch {
      aviso = "pasta";
    }
  }
  revalidatePath("/", "layout");
  redirect(aviso ? "/alunos?excluido=1&pasta=erro" : "/alunos?excluido=1");
}

// Observação livre na ficha. O histórico registra quem alterou (trigger).
export async function salvarObservacao(alunoId: string, texto: string): Promise<{ erro: string | null }> {
  if (!/^[0-9a-f-]{36}$/i.test(alunoId)) return { erro: "Aluno inválido." };
  const observacao = texto.trim().slice(0, 2000) || null;
  const supabase = await createClient();
  const { error } = await supabase.from("alunos").update({ observacao }).eq("id", alunoId);
  if (error) return { erro: error.code === "42501" ? "Sua conta não tem permissão." : "Não foi possível salvar." };
  sincronizarDepois(supabase, alunoId);
  revalidatePath(`/alunos/${alunoId}`);
  return { erro: null };
}
