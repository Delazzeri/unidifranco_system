"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { registrarAcesso } from "@/lib/push-eventos";
import { createClient } from "@/lib/supabase/server";

export type EstadoLogin = { erro: string | null };

export async function entrar(
  _anterior: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const email = String(formData.get("email") ?? "").trim();
  const senha = String(formData.get("senha") ?? "");

  if (!email || !senha) {
    return { erro: "Informe e-mail e senha." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
  });

  if (error) {
    return { erro: "E-mail ou senha inválidos." };
  }
  // Registro do acesso e aviso nos aparelhos da conta, depois da resposta.
  const usuarioId = data.user.id;
  after(() => registrarAcesso(usuarioId, "senha"));

  // Troca de conta: descarta as telas guardadas no navegador da sessão anterior.
  revalidatePath("/", "layout");
  redirect("/alunos");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
