import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { limitesDoMes, nomeDoMes, somarMeses } from "@/lib/financeiro";
import { INICIO_METRICAS, type Metricas } from "@/lib/metricas";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { PainelMetricas } from "./painel";

export const metadata: Metadata = { title: "Métricas" };

export default function Page(props: PageProps<"/financeiro/metricas">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Métricas</h1>
        <p className="text-suave">Contadas a partir de {nomeDoMes(INICIO_METRICAS)}. Toque no “i” para entender cada número.</p>
      </div>
      <Suspense fallback={<EsqueletoPaineis n={4} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const atual = hojeISO().slice(0, 7);
  const ultimo = atual > INICIO_METRICAS ? atual : INICIO_METRICAS;
  const meses: string[] = [];
  for (let x = ultimo; x >= INICIO_METRICAS; x = somarMeses(x, -1)) meses.push(x);
  const mes = meses.find((x) => x === sp.mes) ?? null;
  const periodo = mes ? limitesDoMes(mes) : { de: `${INICIO_METRICAS}-01`, ate: limitesDoMes(ultimo).ate };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("metricas_financeiro", periodo);
  if (error || !data) return <p className={`${painel} text-perigo`}>Não foi possível carregar as métricas. Atualize a página.</p>;

  const href = (x: string | null) => (x ? `/financeiro/metricas?mes=${x}` : "/financeiro/metricas");
  return (
    <>
      <FiltrosCelular
        sempre
        grupos={[{ rotulo: "Período", atual: href(mes), opcoes: [{ rotulo: "Tudo desde o início", href: href(null) }, ...meses.map((x) => ({ rotulo: nomeDoMes(x), href: href(x) }))] }]}
      />
      <PainelMetricas m={data as unknown as Metricas} />
    </>
  );
}
