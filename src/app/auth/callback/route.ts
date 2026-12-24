import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Retorno do login com Google (fluxo PKCE): troca o código pela sessão.
// Se a conta Google não existir no sistema (cadastros desligados), o
// Supabase devolve um erro e a pessoa volta para /login com um aviso.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/alunos`);
    }
  }

  return NextResponse.redirect(`${origin}/login?erro=google`);
}
