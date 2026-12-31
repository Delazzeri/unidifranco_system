import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { ambienteAsaas } from "@/lib/asaas";
import { PainelAsaas } from "./asaas";
import { Categorias, Taxas } from "./formularios";

// Conferir com o Asaas lê todas as cobranças da conta.
export const maxDuration = 60;

export const metadata: Metadata = { title: "Ajustes do financeiro" };

export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className={tituloPagina}>Ajustes do financeiro</h1>
      <Suspense fallback={<EsqueletoPaineis n={2} />}>
        <Carregar />
      </Suspense>
    </div>
  );
}

async function Carregar() {
  const supabase = await createClient();
  const [{ data: taxas }, { data: categorias }, { data: polos }] = await Promise.all([
    supabase.from("taxas_cartao").select("forma, parcelas, taxa").order("forma").order("parcelas"),
    supabase.from("categorias_despesa").select("id, nome, aquisicao").order("nome"),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Taxas taxas={taxas ?? []} />
      <div className="flex flex-col gap-4">
        <PainelAsaas ambiente={ambienteAsaas()} />
        <Categorias categorias={categorias ?? []} polos={polos ?? []} />
      </div>
    </div>
  );
}
