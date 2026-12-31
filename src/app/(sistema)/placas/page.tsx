import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { ehTopicoPlacas } from "@/lib/placas";
import { TelaPlacas } from "./tela";

export const metadata: Metadata = { title: "Placas" };

export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className={`${tituloPagina} lg:sr-only`}>Placas</h1>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Carregar />
      </Suspense>
    </div>
  );
}

async function Carregar() {
  const supabase = await createClient();
  const [placas, origens, contagem] = await Promise.all([
    supabase.from("placas").select("id, nome, endereco, cidade, latitude, longitude, observacao, origem_id").order("nome"),
    supabase.from("origens").select("id, nome, pai_id").order("nome"),
    supabase.from("alunos_por_opcao").select("origem_id, alunos"),
  ]);
  if (placas.error || origens.error || contagem.error) return <p className={`${painel} text-perigo`}>Não foi possível carregar as placas. Recarregue a página.</p>;
  const topico = origens.data.find(ehTopicoPlacas);
  const alunos = new Map(contagem.data.map((c) => [c.origem_id, c.alunos ?? 0]));
  const opcoes = origens.data.filter((o) => topico && o.pai_id === topico.id).map((o) => ({ id: o.id, nome: o.nome, alunos: alunos.get(o.id) ?? 0 }));
  return <TelaPlacas placas={placas.data} opcoes={opcoes} />;
}
