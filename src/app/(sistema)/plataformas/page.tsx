import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { decifrarSenha } from "@/lib/cripto/plataforma";
import { ListaPlataformas, type Plataforma } from "./lista";

export const metadata: Metadata = { title: "Acessos da escola" };

export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Acessos da escola</h1>
        <p className="text-suave">Links, e-mails e senhas das plataformas que a escola usa. A senha fica guardada cifrada; toque no olho para ver.</p>
      </div>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Carregar />
      </Suspense>
    </div>
  );
}

async function Carregar() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("plataformas")
    .select("id, nome, link, email, senha_cifrada, dois_fatores, observacao, suporte_email, suporte_whatsapp, foto_path")
    .order("nome", { ascending: true });
  const linhas = data ?? [];

  // Fotos num bucket privado: URL assinada por 1 hora.
  const caminhos = linhas.flatMap((p) => (p.foto_path ? [p.foto_path] : []));
  const urls = new Map<string, string>();
  if (caminhos.length) {
    const { data: assinadas } = await supabase.storage.from("plataformas").createSignedUrls(caminhos, 3600);
    for (const a of assinadas ?? []) if (a.path && a.signedUrl) urls.set(a.path, a.signedUrl);
  }

  // A senha é decifrada aqui no servidor (a chave nunca vai para o navegador).
  const lerSenha = (cifrada: string | null) => {
    if (!cifrada) return null;
    try {
      return decifrarSenha(cifrada);
    } catch {
      return null;
    }
  };
  const itens: Plataforma[] = linhas.map((p) => ({
    id: p.id,
    nome: p.nome,
    link: p.link,
    email: p.email,
    senha: lerSenha(p.senha_cifrada),
    doisFatores: p.dois_fatores,
    observacao: p.observacao,
    suporteEmail: p.suporte_email,
    suporteWhatsapp: p.suporte_whatsapp,
    fotoPath: p.foto_path,
    foto: p.foto_path ? (urls.get(p.foto_path) ?? null) : null,
  }));
  return <ListaPlataformas itens={itens} />;
}
