import { createClient } from "@/lib/supabase/server";
import { baixarImagem, driveConfigurado } from "@/lib/google/drive";

// Imagem da galeria (miniatura ou original para baixar). Só sai se o arquivo estiver registrado na entrega do
// certificado e o usuário puder lê-lo (RLS: usuário ativo); o Drive é lido pelo servidor.
export async function GET(request: Request, ctx: RouteContext<"/alunos/galeria/arquivo/[id]">) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !driveConfigurado()) return new Response(null, { status: 404 });
  const supabase = await createClient();
  const { data } = await supabase.from("fotos_entrega").select("drive_file_id, nome_arquivo").eq("id", id).maybeSingle();
  if (!data?.drive_file_id) return new Response(null, { status: 404 });

  const sp = new URL(request.url).searchParams;
  const baixar = sp.has("baixar");
  const largura = baixar ? undefined : Math.min(Math.max(Number(sp.get("tamanho")) || 480, 120), 1200);
  const arquivo = await baixarImagem(data.drive_file_id, largura).catch(() => null);
  if (!arquivo) return new Response(null, { status: 404 });

  const nome = data.nome_arquivo || arquivo.nome;
  return new Response(arquivo.corpo, {
    headers: {
      "Content-Type": arquivo.tipo,
      "Cache-Control": "private, max-age=86400",
      ...(baixar ? { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nome)}` } : {}),
    },
  });
}
