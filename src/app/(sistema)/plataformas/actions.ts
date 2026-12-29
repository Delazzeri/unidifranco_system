"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { conferirSenhaDoUsuario } from "@/lib/auth/conferir-senha";
import { assinarLiberacao, cifrarSenha, conferirLiberacao, decifrarSenha, plataformaConfigurada } from "@/lib/cripto/plataforma";

export type Resultado = { erro: string | null };

const UUID = /^[0-9a-f-]{36}$/i;
const FOTO = /^[0-9a-f-]{36}\.webp$/i;
// A liberação é a mesma da senha do aluno, com o prefixo para não valer de uma tela na outra.
const alvo = (id: string) => `plataforma:${id}`;

function texto(fd: FormData, nome: string, max: number): string | null {
  const v = String(fd.get(nome) ?? "").trim();
  return v ? v.slice(0, max) : null;
}

/** Link sem "https://" ganha o prefixo; outro esquema (javascript:, ftp:) é recusado. */
function normalizarLink(v: string | null): string | null | false {
  if (!v) return null;
  const comEsquema = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(comEsquema);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : false;
  } catch {
    return false;
  }
}

/** Inclui ou altera uma plataforma. A senha só muda com a liberação dada ao confirmar a senha de acesso
 *  (quando já existe uma salva); em branco, fica a que estava. */
export async function salvarPlataforma(fd: FormData): Promise<Resultado> {
  const idLido = String(fd.get("id") ?? "");
  const id = UUID.test(idLido) ? idLido : null;
  const nome = texto(fd, "nome", 120)?.replace(/\s+/g, " ");
  if (!nome) return { erro: "Informe o nome da plataforma." };
  const link = normalizarLink(texto(fd, "link", 500));
  if (link === false) return { erro: "O link não parece um endereço de site." };
  const email = texto(fd, "email", 200);
  const suporteEmail = texto(fd, "suporte_email", 200);
  const suporteWhats = String(fd.get("suporte_whatsapp") ?? "").replace(/\D/g, "");
  if (suporteWhats && (suporteWhats.length < 10 || suporteWhats.length > 13)) return { erro: "WhatsApp do suporte precisa ter DDD + número." };
  const senha = String(fd.get("senha") ?? "");
  if (senha.length > 200) return { erro: "Senha longa demais." };
  const fotoLida = String(fd.get("foto_path") ?? "");
  const foto = fotoLida === "" ? null : FOTO.test(fotoLida) ? fotoLida : undefined;
  if (foto === undefined) return { erro: "Foto inválida." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Sessão expirada. Entre de novo." };

  const atual = id
    ? (await supabase.from("plataformas").select("senha_cifrada, foto_path").eq("id", id).maybeSingle()).data
    : null;
  if (id && !atual) return { erro: "Plataforma não encontrada." };

  const dados: {
    nome: string;
    link: string | null;
    email: string | null;
    dois_fatores: boolean;
    observacao: string | null;
    suporte_email: string | null;
    suporte_whatsapp: string | null;
    foto_path: string | null;
    senha_cifrada?: string;
  } = {
    nome,
    link,
    email,
    dois_fatores: fd.get("dois_fatores") === "on",
    observacao: texto(fd, "observacao", 2000),
    suporte_email: suporteEmail,
    suporte_whatsapp: suporteWhats || null,
    foto_path: foto,
  };
  if (senha) {
    if (atual?.senha_cifrada && !conferirLiberacao(String(fd.get("liberacao") ?? ""), alvo(id!), user.id)) {
      return { erro: "Para trocar a senha, toque em “Ver ou trocar” e confirme sua senha de acesso." };
    }
    if (!plataformaConfigurada()) return { erro: "A chave das senhas não está configurada no servidor." };
    dados.senha_cifrada = cifrarSenha(senha);
  }

  const { error } = id
    ? await supabase.from("plataformas").update(dados).eq("id", id)
    : await supabase.from("plataformas").insert(dados);
  if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  if (atual?.foto_path && atual.foto_path !== foto) await supabase.storage.from("plataformas").remove([atual.foto_path]);
  revalidatePath("/plataformas");
  return { erro: null };
}

export async function apagarPlataforma(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Plataforma inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("plataformas").delete().eq("id", id).select("foto_path").maybeSingle();
  if (error || !data) return { erro: "Não foi possível excluir. Tente de novo." };
  if (data.foto_path) await supabase.storage.from("plataformas").remove([data.foto_path]);
  revalidatePath("/plataformas");
  return { erro: null };
}

/** Foto que foi enviada mas não chegou a ser salva (formulário fechado sem salvar). */
export async function descartarFoto(caminho: string): Promise<void> {
  if (!FOTO.test(caminho)) return;
  const supabase = await createClient();
  const { count } = await supabase.from("plataformas").select("id", { count: "exact", head: true }).eq("foto_path", caminho);
  if (!count) await supabase.storage.from("plataformas").remove([caminho]);
}

/** Mostra a senha só depois de conferir a senha de acesso de quem está usando; junto vai a liberação para trocá-la. */
export async function revelarSenhaPlataforma(
  id: string,
  senhaAcesso: string,
): Promise<{ senha: string | null; liberacao?: string; erro?: string }> {
  if (!UUID.test(id)) return { senha: null, erro: "Plataforma inválida." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { senha: null, erro: "Sessão expirada. Entre de novo." };
  if (!user.identities?.some((i) => i.provider === "email")) {
    return { senha: null, erro: "Sua conta entra só pelo Google e não tem senha. Crie uma senha em Meu perfil." };
  }
  if (!(await conferirSenhaDoUsuario(user.id, user.email, senhaAcesso))) return { senha: null, erro: "Senha incorreta." };
  const { data } = await supabase.from("plataformas").select("senha_cifrada").eq("id", id).maybeSingle();
  if (!data?.senha_cifrada) return { senha: null, erro: "Sem senha salva." };
  try {
    return { senha: decifrarSenha(data.senha_cifrada), liberacao: assinarLiberacao(alvo(id), user.id) };
  } catch {
    return { senha: null, erro: "Não foi possível ler a senha (chave do servidor diferente?)." };
  }
}
