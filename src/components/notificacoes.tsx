import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { carregarAvisos } from "@/lib/notificacoes-dados";
import { Sino } from "./sino";

// Avisos do sino: aniversários + Acompanhamento, só dos tipos escolhidos em Notificações
// e sem os já marcados como feitos.
export async function Notificacoes() {
  const perfil = await obterPerfil();
  const supabase = await createClient();
  const avisos = await carregarAvisos(supabase, perfil.id);
  return <Sino usuarioId={perfil.id} total={avisos.length} avisos={avisos.slice(0, 30)} />;
}
