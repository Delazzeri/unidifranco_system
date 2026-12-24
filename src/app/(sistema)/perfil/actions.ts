"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type Resultado = { erro: string | null; ok?: string };

async function usuario() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, id: data?.claims?.sub ?? null };
}

export async function salvarNome(_: Resultado, fd: FormData): Promise<Resultado> {
  const nome = String(fd.get("nome") ?? "").trim().replace(/\s+/g, " ");
  if (nome.length < 2 || nome.length > 120) return { erro: "Informe seu nome (2 a 120 letras)." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.from("perfis").update({ nome }).eq("id", id);
  if (error) return { erro: "Não foi possível salvar o nome." };
  revalidatePath("/", "layout");
  return { erro: null, ok: "Nome salvo." };
}

// O Supabase manda um link de confirmação; o e-mail só muda depois do clique.
export async function trocarEmail(_: Resultado, fd: FormData): Promise<Resultado> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: "Informe um e-mail válido." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocolo = h.get("x-forwarded-proto") ?? "https";
  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${protocolo}://${host}/auth/callback?next=/perfil` },
  );
  if (error) {
    if (error.code === "email_exists") return { erro: "Esse e-mail já é usado por outra conta." };
    if (error.code === "over_email_send_rate_limit") return { erro: "Muitas tentativas. Espere alguns minutos." };
    return { erro: "Não foi possível pedir a troca de e-mail." };
  }
  return { erro: null, ok: `Enviamos um link de confirmação para ${email}. O e-mail muda depois que você clicar nele.` };
}

export async function trocarSenha(_: Resultado, fd: FormData): Promise<Resultado> {
  const senha = String(fd.get("senha") ?? "");
  const repetir = String(fd.get("repetir") ?? "");
  if (senha.length < 8) return { erro: "A senha precisa ter ao menos 8 caracteres." };
  if (senha !== repetir) return { erro: "As duas senhas não são iguais." };
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  const { error } = await supabase.auth.updateUser({ password: senha });
  if (error) {
    if (error.code === "same_password") return { erro: "A nova senha é igual à atual." };
    if (error.code === "weak_password") return { erro: "Senha fraca. Use letras, números e símbolos." };
    if (error.code === "reauthentication_needed") return { erro: "Por segurança, saia e entre de novo antes de trocar a senha." };
    return { erro: "Não foi possível trocar a senha." };
  }
  return { erro: null, ok: "Senha alterada." };
}

// A foto já foi enviada pelo navegador para avatares/<id>/...; aqui só registra e apaga a anterior.
export async function salvarFoto(caminho: string | null): Promise<Resultado> {
  const { supabase, id } = await usuario();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  if (caminho !== null && !new RegExp(`^${id}/[\\w.-]+$`).test(caminho)) return { erro: "Arquivo inválido." };

  const { data: atual } = await supabase.from("perfis").select("foto_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("perfis").update({ foto_path: caminho }).eq("id", id);
  if (error) return { erro: "Não foi possível salvar a foto." };
  if (atual?.foto_path && atual.foto_path !== caminho) {
    await supabase.storage.from("avatares").remove([atual.foto_path]);
  }
  revalidatePath("/", "layout");
  return { erro: null, ok: caminho ? "Foto atualizada." : "Foto removida." };
}
