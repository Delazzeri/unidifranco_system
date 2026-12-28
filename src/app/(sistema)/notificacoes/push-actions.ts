"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enviarPush, pushConfigurado } from "@/lib/push";
import { hojeISO } from "@/lib/formatos";

export type Resultado = { erro: string | null; ok?: string };
type Assinatura = { endpoint: string; keys: { p256dh: string; auth: string } };

const UUID = /^[0-9a-f-]{36}$/i;
const TESTES_POR_DIA = 10;

async function usuarioAtivo() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub ?? null;
  if (!id) return { supabase, id: null };
  const { data: perfil } = await supabase.from("perfis").select("ativo").eq("id", id).maybeSingle();
  return { supabase, id: perfil?.ativo ? id : null };
}

function valida(a: Assinatura): boolean {
  return (
    typeof a?.endpoint === "string" &&
    /^https:\/\//.test(a.endpoint) &&
    a.endpoint.length <= 1000 &&
    typeof a.keys?.p256dh === "string" &&
    a.keys.p256dh.length > 0 &&
    a.keys.p256dh.length <= 200 &&
    typeof a.keys?.auth === "string" &&
    a.keys.auth.length > 0 &&
    a.keys.auth.length <= 100
  );
}

/** Guarda a inscrição deste aparelho para o usuário logado. */
export async function inscreverAparelho(assinatura: Assinatura, aparelho: string): Promise<Resultado> {
  if (!valida(assinatura)) return { erro: "Inscrição inválida." };
  const { supabase, id } = await usuarioAtivo();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };

  // O mesmo navegador pode ter sido inscrito por outra conta (troca de usuário no aparelho):
  // quem tem a inscrição em mãos é este navegador, então a anterior sai. O RLS não deixa o usuário
  // apagar linha de outro, por isso essa remoção usa a chave secreta, só para este endpoint.
  await createAdminClient().from("push_inscricoes").delete().eq("endpoint", assinatura.endpoint).neq("usuario_id", id);

  const { error } = await supabase.from("push_inscricoes").upsert(
    {
      endpoint: assinatura.endpoint,
      p256dh: assinatura.keys.p256dh,
      auth: assinatura.keys.auth,
      aparelho: aparelho.slice(0, 120) || null,
    },
    { onConflict: "endpoint", ignoreDuplicates: true },
  );
  if (error) return { erro: "Não foi possível ativar neste aparelho." };
  revalidatePath("/notificacoes");
  return { erro: null, ok: "Ativado neste aparelho." };
}

/** Tira o aparelho (pelo endpoint deste navegador ou pelo id, na lista). */
export async function removerAparelho(alvo: { endpoint?: string; id?: string }): Promise<Resultado> {
  const { supabase, id } = await usuarioAtivo();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  let consulta = supabase.from("push_inscricoes").delete();
  if (alvo.id && UUID.test(alvo.id)) consulta = consulta.eq("id", alvo.id);
  else if (alvo.endpoint) consulta = consulta.eq("endpoint", alvo.endpoint);
  else return { erro: "Aparelho inválido." };
  const { error } = await consulta;
  if (error) return { erro: "Não foi possível remover." };
  revalidatePath("/notificacoes");
  return { erro: null, ok: "Aparelho removido." };
}

/** Manda uma notificação de teste para todos os aparelhos do usuário. */
export async function enviarTeste(): Promise<Resultado> {
  const { id } = await usuarioAtivo();
  if (!id) return { erro: "Sessão expirada. Entre de novo." };
  if (!pushConfigurado()) return { erro: "Notificações no aparelho ainda não configuradas no servidor." };

  // As chaves dos aparelhos não são lidas pela API: o servidor busca só os aparelhos deste usuário.
  const admin = createAdminClient();
  const { data: aparelhos, error } = await admin.from("push_inscricoes").select("id, endpoint, p256dh, auth").eq("usuario_id", id);
  if (error) {
    console.error("push teste: falha ao ler aparelhos", error.code);
    return { erro: "O servidor não conseguiu ler os aparelhos. Avise o suporte." };
  }
  if (!aparelhos?.length) return { erro: "Nenhum aparelho ativado." };

  const hoje = hojeISO();
  const { count } = await admin
    .from("push_envios")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", id)
    .eq("tipo", "teste")
    .eq("dia", hoje);
  if ((count ?? 0) >= TESTES_POR_DIA) return { erro: "Limite de testes de hoje atingido." };

  const r = await enviarPush(aparelhos, {
    titulo: "UniDiFranco",
    texto: "Teste: as notificações estão funcionando neste aparelho.",
    url: "/notificacoes",
    tag: "teste",
  });
  await admin.from("push_envios").insert({ usuario_id: id, dia: hoje, tipo: "teste", aparelhos: aparelhos.length, falhas: r.falhas });
  revalidatePath("/notificacoes");
  if (r.enviados === 0) return { erro: "O envio falhou. Remova o aparelho e ative de novo." };
  return { erro: null, ok: `Teste enviado para ${r.enviados} ${r.enviados === 1 ? "aparelho" : "aparelhos"}.` };
}
