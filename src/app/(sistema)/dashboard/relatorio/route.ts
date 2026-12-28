import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { MES_VALIDO, carregarRelatorio, gerarRelatorioPdf, mesAnterior } from "@/lib/relatorio-mensal";

// Baixar o relatório de um mês pelo Dashboard. Gerado na hora com a sessão de quem pediu (RLS vale).
export async function GET(request: Request) {
  const perfil = await obterPerfil();
  if (!perfil.ativo) return new Response("Acesso negado", { status: 403 });
  const pedido = new URL(request.url).searchParams.get("mes") ?? "";
  const mes = MES_VALIDO.test(pedido) ? pedido : mesAnterior();
  try {
    const pdf = await gerarRelatorioPdf(await carregarRelatorio(await createClient(), mes));
    return new Response(pdf as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="relatorio-${mes}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Não foi possível gerar o relatório.", { status: 500 });
  }
}
