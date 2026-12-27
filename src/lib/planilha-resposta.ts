import "server-only";
import { gerarXlsx, type Aba } from "@/lib/xlsx";

/** Resposta de download de uma planilha (.xlsx) com a data de hoje no nome. */
export function respostaPlanilha(nome: string, abas: Aba[]) {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  return new Response(Buffer.from(gerarXlsx(abas)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nome}-${hoje}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
