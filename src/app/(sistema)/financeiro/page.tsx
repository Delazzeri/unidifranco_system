import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { lerMes } from "@/lib/financeiro";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { PainelResumo, type Resumo } from "./resumo";

export const metadata: Metadata = { title: "Financeiro" };

export default function Page(props: PageProps<"/financeiro">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className={tituloPagina}>Visão geral</h1>
      <Suspense fallback={<EsqueletoPaineis n={2} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const mes = lerMes(sp.mes, hojeISO());
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("resumo_financeiro", { mes: `${mes}-01` });
  if (error || !data) return <p className={`${painel} text-perigo`}>Não foi possível carregar os números. Atualize a página.</p>;
  const r = data as unknown as Resumo;
  return <PainelResumo r={r} mes={mes} />;
}
