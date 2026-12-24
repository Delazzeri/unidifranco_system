import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Aceita só caminhos internos (evita redirecionar para outro site).
function destinoSeguro(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

// Retorno do Google (fluxo PKCE): troca o código pela sessão.
// Usado no login e no vínculo da conta Google (Configurações).
// Conta Google sem acesso (cadastros desligados) volta com aviso.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = destinoSeguro(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next ?? "/alunos"}`);
    }
  }

  if (next) {
    return NextResponse.redirect(`${origin}${next}?erro=google`);
  }
  return NextResponse.redirect(`${origin}/login?erro=google`);
}
