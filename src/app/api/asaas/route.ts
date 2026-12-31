import { timingSafeEqual } from "node:crypto";
import { buscarCobranca } from "@/lib/asaas";
import { itemDaCobranca } from "@/lib/asaas-regras";
import { hojeISO } from "@/lib/formatos";
import { createAdminClient } from "@/lib/supabase/admin";

// Avisos do Asaas (webhook): boleto pago, vencido, alterado ou cancelado. Sem usuário logado: protegido pelo token
// ASAAS_WEBHOOK_TOKEN. O aviso só diz qual cobrança mudou; a situação é lida na API. Assim, aviso repetido ou fora de
// ordem não causa erro. Resposta diferente de 200 faz o Asaas tentar de novo.

function autorizado(request: Request): boolean {
  const segredo = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!segredo || segredo.length < 32) return false;
  const a = Buffer.from(request.headers.get("asaas-access-token") ?? "");
  const b = Buffer.from(segredo);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!autorizado(request)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  const aviso = (await request.json().catch(() => null)) as { payment?: { id?: unknown; externalReference?: unknown } } | null;
  const id = aviso?.payment?.id;
  if (typeof id !== "string" || !/^pay_\w+$/.test(id)) return Response.json({ ok: true });
  const ref = aviso?.payment?.externalReference;

  try {
    const admin = createAdminClient();
    const colunas = "id, valor, vencimento, pago_em, asaas_id";
    let { data: parcela, error } = await admin.from("parcelas").select(colunas).eq("asaas_id", id).maybeSingle();
    if (!error && !parcela && typeof ref === "string" && /^[0-9a-f-]{36}$/i.test(ref)) {
      ({ data: parcela, error } = await admin.from("parcelas").select(colunas).eq("id", ref).is("asaas_id", null).is("pago_em", null).maybeSingle());
    }
    if (error) throw new Error(error.code);
    if (!parcela) return Response.json({ ok: true }); // cobrança que não é de aluno do sistema

    const cobranca = await buscarCobranca(id);
    const ligada = parcela.asaas_id === id;
    if (!ligada && (!cobranca || cobranca.deleted)) return Response.json({ ok: true });
    const item = cobranca
      ? itemDaCobranca(parcela, cobranca, hojeISO())
      : { id: parcela.id, asaas_id: null, asaas_link: null, tarifa: null, vencimento: null, pago_em: null };
    const { error: e2 } = await admin.rpc("aplicar_asaas", { itens: [item] });
    if (e2) throw new Error(e2.code);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[asaas] aviso:", e instanceof Error ? e.message : "erro");
    return Response.json({ erro: "falha" }, { status: 500 });
  }
}
