import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Cliente com a chave secreta: ignora o RLS. Só no servidor e só onde não há usuário logado
// (rota do resumo diário) ou para tarefas que o RLS não permite ao usuário (ver cada uso).
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SECRET_KEY;
  if (!url || !chave) throw new Error("Supabase: SUPABASE_SECRET_KEY ausente.");
  return createClient<Database>(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
