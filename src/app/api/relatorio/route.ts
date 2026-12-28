import { timingSafeEqual } from "node:crypto";
import { gerarESalvarRelatorio } from "@/lib/relatorio-mensal";

// Relatório do mês que acabou (dia 1º às 9h de Brasília, chamado pelo pg_cron do Supabase). Sem usuário logado:
// protegido pela mesma senha do resumo diário (PUSH_CRON_SEGREDO, também no Vault).
export const maxDuration = 60;

function autorizado(request: Request): boolean {
  const segredo = process.env.PUSH_CRON_SEGREDO;
  const enviado = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!segredo || segredo.length < 32) return false;
  const a = Buffer.from(enviado);
  const b = Buffer.from(segredo);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!autorizado(request)) return Response.json({ erro: "não autorizado" }, { status: 401 });
  const r = await gerarESalvarRelatorio("agendado");
  return Response.json(r, { status: r.ok ? 200 : 500 });
}
