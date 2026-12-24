import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import type { Database } from "./database.types";

// Cliente para Server Components, Server Actions e Route Handlers.
// Age em nome do usuário logado (cookies), sujeito ao RLS.
export async function createClient() {
  // Sessão é dado da requisição: fica fora do shell estático (Cache Components).
  await io();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Chamado a partir de um Server Component: pode ser ignorado,
            // pois o proxy renova a sessão a cada requisição.
          }
        },
      },
    },
  );
}
