import "server-only";
import { createClient } from "@supabase/supabase-js";

// Confere a senha de acesso do próprio usuário (para ver ou trocar a senha da plataforma de um aluno). Usa um
// cliente à parte, sem cookies: a sessão do navegador não muda, e a sessão criada aqui é encerrada logo em seguida.
// Não conta como acesso (não grava em `acessos` nem manda push). O Supabase limita tentativas por IP.
export async function conferirSenhaDoUsuario(usuarioId: string, email: string, senha: string): Promise<boolean> {
  if (!senha) return false;
  const cliente = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: senha });
  if (error || !data.session) return false;
  await cliente.auth.signOut({ scope: "local" });
  return data.user?.id === usuarioId;
}
