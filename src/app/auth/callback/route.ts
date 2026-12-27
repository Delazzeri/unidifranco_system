import { NextResponse, after, type NextRequest } from "next/server";
import { registrarAcesso } from "@/lib/push-eventos";
import { createClient } from "@/lib/supabase/server";

// Aceita só caminhos internos (evita redirecionar para outro site).
function destinoSeguro(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

// Retorno do Google (fluxo PKCE): troca o código pela sessão.
// Usado no login e no vínculo da conta Google (Perfil).
// Conta Google sem acesso (cadastros desligados) volta com aviso.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = destinoSeguro(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Login pelo Google (sem "next"); com "next" é o vínculo da conta no Perfil, não um acesso novo.
      const usuarioId = data.user?.id;
      if (!next && usuarioId) after(() => registrarAcesso(usuarioId, "google"));
      return NextResponse.redirect(`${origin}${next ?? "/alunos"}`);
    }
  }

  if (next) {
    return NextResponse.redirect(`${origin}${next}?erro=google`);
  }
  return NextResponse.redirect(`${origin}/login?erro=google`);
}
