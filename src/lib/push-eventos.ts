import "server-only";

import { headers } from "next/headers";
import { hojeISO } from "@/lib/formatos";
import { tiposAtivos } from "@/lib/notificacoes-dados";
import { enviarPush, pushConfigurado } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

// Avisos na hora (Web Push), fora do resumo das 9h. Sem nome de aluno: aparece na tela bloqueada.

function primeiroNome(nome: string) {
  return nome.trim().split(/\s+/)[0] || "Alguém";
}

async function aparelhosAtivos(admin: ReturnType<typeof createAdminClient>) {
  const { data } = await admin
    .from("push_inscricoes")
    .select("id, usuario_id, endpoint, p256dh, auth, perfil:perfis!inner(ativo)")
    .eq("perfil.ativo", true);
  const porUsuario = new Map<string, NonNullable<typeof data>>();
  for (const i of data ?? []) porUsuario.set(i.usuario_id, [...(porUsuario.get(i.usuario_id) ?? []), i]);
  return porUsuario;
}

/** Novo aluno cadastrado: avisa os outros da equipe que ligaram "Novo aluno" em Notificações. */
export async function avisarNovoAluno(autorId: string, autorNome: string) {
  try {
    if (!pushConfigurado()) return;
    const admin = createAdminClient();
    const porUsuario = await aparelhosAtivos(admin);
    for (const [usuarioId, aparelhos] of porUsuario) {
      if (usuarioId === autorId) continue;
      if (!(await tiposAtivos(admin, usuarioId)).has("novo_aluno")) continue;
      const r = await enviarPush(aparelhos, {
        titulo: "Novo aluno",
        texto: `${primeiroNome(autorNome)} cadastrou um novo aluno. Toque para ver.`,
        url: "/alunos",
      });
      await admin
        .from("push_envios")
        .insert({ usuario_id: usuarioId, dia: hojeISO(), tipo: "novo_aluno", aparelhos: aparelhos.length, falhas: r.falhas });
    }
  } catch (e) {
    console.error("push novo aluno:", e instanceof Error ? e.message : "erro");
  }
}

// "Chrome no Windows", "Safari no iPhone"... só para a pessoa reconhecer o aparelho.
export function descreverAparelho(ua: string): string {
  const so = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : "aparelho desconhecido";
  const nav = /Edg\//.test(ua)
    ? "Edge"
    : /SamsungBrowser/.test(ua)
      ? "Samsung Internet"
      : /OPR\//.test(ua)
        ? "Opera"
        : /Firefox\/|FxiOS/.test(ua)
          ? "Firefox"
          : /Chrome\/|CriOS/.test(ua)
            ? "Chrome"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Navegador";
  return `${nav} no ${so}`;
}

function decodificar(v: string | null) {
  if (!v) return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

function horaBrasilia(d: Date) {
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Login feito: guarda o acesso e avisa os aparelhos da própria conta (para perceber acesso estranho). */
export async function registrarAcesso(usuarioId: string, metodo: "senha" | "google") {
  try {
    const h = await headers();
    const aparelho = descreverAparelho(h.get("user-agent") ?? "").slice(0, 120);
    const cidade = decodificar(h.get("x-vercel-ip-city"));
    const estado = h.get("x-vercel-ip-country-region");
    const local = cidade ? `${cidade}${estado ? `/${estado}` : ""}`.slice(0, 120) : null;
    const ip = (h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "").slice(0, 64) || null;

    const admin = createAdminClient();
    await admin.from("acessos").insert({ usuario_id: usuarioId, metodo, aparelho, local, ip });
    // Guarda só os últimos 90 dias.
    await admin.from("acessos").delete().eq("usuario_id", usuarioId).lt("criado_em", new Date(Date.now() - 90 * 864e5).toISOString());

    if (!pushConfigurado()) return;
    const { data: aparelhos } = await admin
      .from("push_inscricoes")
      .select("id, endpoint, p256dh, auth")
      .eq("usuario_id", usuarioId);
    if (!aparelhos?.length) return;
    const r = await enviarPush(aparelhos, {
      titulo: "Novo acesso à sua conta",
      texto: `${aparelho}${local ? ` · ${local}` : ""}, ${horaBrasilia(new Date())}. Não foi você? Troque a senha no Perfil.`,
      url: "/perfil",
    });
    await admin
      .from("push_envios")
      .insert({ usuario_id: usuarioId, dia: hojeISO(), tipo: "acesso", aparelhos: aparelhos.length, falhas: r.falhas });
  } catch (e) {
    console.error("registro de acesso:", e instanceof Error ? e.message : "erro");
  }
}
