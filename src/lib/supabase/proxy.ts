import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";

// Páginas abertas a visitantes. "/login" é a página inicial do app OAuth no Google
// ("/" só redireciona para ela) e "/privacidade" é a Política de Privacidade.
// Fase 6: service worker e manifest (o navegador busca sem sessão) e a rota do resumo diário,
// que confere PUSH_CRON_SEGREDO por conta própria. /api/asaas confere ASAAS_WEBHOOK_TOKEN.
const ROTAS_PUBLICAS = ["/", "/login", "/auth/callback", "/privacidade", "/sw.js", "/manifest.webmanifest", "/robots.txt", "/api/push/resumo", "/api/backup", "/api/relatorio", "/api/asaas"];

function ehPublica(pathname: string) {
  return ROTAS_PUBLICAS.includes(pathname);
}

// Renova a sessão (cookies) e redireciona visitantes para /login.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Não colocar código entre createServerClient e getClaims().
  // getClaims() valida o JWT (assinatura e validade) no servidor.
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims);
  const { pathname } = request.nextUrl;

  const redirecionar = (destino: string) => {
    const url = request.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    const resposta = NextResponse.redirect(url);
    // Preserva cookies de sessão eventualmente renovados.
    supabaseResponse.cookies
      .getAll()
      .forEach((cookie) => resposta.cookies.set(cookie));
    return resposta;
  };

  if (!logado && !ehPublica(pathname)) return redirecionar("/login");
  if (logado && (pathname === "/login" || pathname === "/")) {
    return redirecionar("/alunos");
  }

  return supabaseResponse;
}
