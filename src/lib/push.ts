import "server-only";

import { WebPushError, sendNotification, setVapidDetails } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

// Envio de Web Push (VAPID, sem Firebase). O conteúdo nunca leva nome de aluno: aparece na tela bloqueada.
export type ConteudoPush = { titulo: string; texto: string; url: string; tag?: string };
type Inscricao = { id: string; endpoint: string; p256dh: string; auth: string };

let configurado = false;
export function pushConfigurado(): boolean {
  if (configurado) return true;
  const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!publica || !privada) return false;
  // Contato exigido pelo VAPID: o e-mail público da escola (Política de Privacidade).
  setVapidDetails("mailto:unidifranco@gmail.com", publica, privada);
  configurado = true;
  return true;
}

/** Envia para os aparelhos; aparelho que não existe mais (404/410) é removido. */
export async function enviarPush(inscricoes: Inscricao[], conteudo: ConteudoPush) {
  if (!pushConfigurado()) throw new Error("Web Push sem chaves VAPID.");
  const corpo = JSON.stringify({ title: conteudo.titulo, body: conteudo.texto, url: conteudo.url, tag: conteudo.tag });
  const vencidas: string[] = [];
  const entregues: string[] = [];
  let falhas = 0;

  await Promise.all(
    inscricoes.map(async (i) => {
      try {
        await sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, corpo, {
          TTL: 60 * 60 * 12,
          urgency: "normal",
        });
        entregues.push(i.id);
      } catch (e) {
        falhas++;
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) vencidas.push(i.id);
        else console.error("push: falha no envio", e instanceof WebPushError ? e.statusCode : "erro");
      }
    }),
  );

  const admin = createAdminClient();
  if (vencidas.length) await admin.from("push_inscricoes").delete().in("id", vencidas);
  if (entregues.length) await admin.from("push_inscricoes").update({ ultimo_envio_em: new Date().toISOString() }).in("id", entregues);
  return { enviados: entregues.length, falhas, removidos: vencidas.length };
}
