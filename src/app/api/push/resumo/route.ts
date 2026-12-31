import { timingSafeEqual } from "node:crypto";
import { hojeISO } from "@/lib/formatos";
import { carregarAvisos, tiposAtivos } from "@/lib/notificacoes-dados";
import { enviarPush, pushConfigurado } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

// Resumo diário (9h, chamado pelo pg_cron do Supabase). Sem usuário logado: protegido por PUSH_CRON_SEGREDO.
// Um resumo por usuário por dia (índice único em push_envios); quem não tem nada para ver não recebe.

function autorizado(request: Request): boolean {
  const segredo = process.env.PUSH_CRON_SEGREDO;
  const enviado = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!segredo || segredo.length < 32) return false;
  const a = Buffer.from(enviado);
  const b = Buffer.from(segredo);
  return a.length === b.length && timingSafeEqual(a, b);
}

function plural(n: number, um: string, varios: string) {
  return `${n} ${n === 1 ? um : varios}`;
}

export async function POST(request: Request) {
  if (!autorizado(request)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  if (!pushConfigurado()) return Response.json({ erro: "Web Push sem chaves" }, { status: 503 });

  const admin = createAdminClient();
  const hoje = hojeISO();

  // Usuários ativos com pelo menos um aparelho inscrito.
  const { data: inscricoes, error } = await admin
    .from("push_inscricoes")
    .select("id, usuario_id, endpoint, p256dh, auth, perfil:perfis!inner(ativo)")
    .eq("perfil.ativo", true);
  if (error) return Response.json({ erro: "falha ao ler inscrições" }, { status: 500 });
  const porUsuario = new Map<string, typeof inscricoes>();
  for (const i of inscricoes ?? []) porUsuario.set(i.usuario_id, [...(porUsuario.get(i.usuario_id) ?? []), i]);
  if (porUsuario.size === 0) return Response.json({ usuarios: 0 });

  const avisos = await carregarAvisos(admin, "", true);
  const resultado = { usuarios: porUsuario.size, enviados: 0, semNada: 0, jaEnviado: 0 };

  for (const [usuarioId, aparelhos] of porUsuario) {
    const tipos = await tiposAtivos(admin, usuarioId);
    const meus = avisos.filter((a) => tipos.has(a.tipo) && a.autorId !== usuarioId && (!a.paraId || a.paraId === usuarioId));
    const novos = meus.filter((a) => a.atraso === 0).length;
    const atrasados = meus.length - novos;
    if (meus.length === 0) {
      resultado.semNada++;
      continue;
    }

    // Reserva o envio do dia antes de mandar: chamada repetida cai no índice único e para aqui.
    const { data: envio } = await admin
      .from("push_envios")
      .insert({ usuario_id: usuarioId, dia: hoje, tipo: "resumo", novos, atrasados, aparelhos: aparelhos.length })
      .select("id")
      .maybeSingle();
    if (!envio) {
      resultado.jaEnviado++;
      continue;
    }

    const partes = [novos > 0 && plural(novos, "novo", "novos"), atrasados > 0 && plural(atrasados, "atrasado", "atrasados")].filter(Boolean);
    const r = await enviarPush(aparelhos, {
      titulo: "UniDiFranco",
      texto: `Hoje: ${partes.join(" · ")}. Toque para ver.`,
      url: "/registros",
      tag: "resumo-diario",
    });
    await admin.from("push_envios").update({ falhas: r.falhas }).eq("id", envio.id);
    resultado.enviados++;
  }

  return Response.json(resultado);
}
