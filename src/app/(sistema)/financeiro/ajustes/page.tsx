import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPainel } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { ambienteAsaas } from "@/lib/asaas";
import { PainelAsaas } from "./asaas";
import { CustosFixos, Taxas } from "./formularios";

// Conferir com o Asaas lê todas as cobranças da conta.
export const maxDuration = 60;

export const metadata: Metadata = { title: "Ajustes do financeiro" };

export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className={tituloPainel}>Ajustes do financeiro</h2>
      <Suspense fallback={<EsqueletoPaineis n={2} />}>
        <Carregar />
      </Suspense>
    </div>
  );
}

async function Carregar() {
  const supabase = await createClient();
  const [{ data: taxas }, { data: fixas }, { data: polos }] = await Promise.all([
    supabase.from("taxas_cartao").select("forma, parcelas, taxa").order("forma").order("parcelas"),
    supabase.from("despesas_fixas").select("id, descricao, polo_id, valor, dia, polo:polos(nome)").eq("ativa", true).order("descricao"),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Taxas taxas={taxas ?? []} />
      <div className="flex flex-col gap-4">
        <PainelAsaas ambiente={ambienteAsaas()} />
        <CustosFixos
          custos={(fixas ?? []).map((f) => ({ id: f.id, nome: f.descricao, poloId: f.polo_id, polo: f.polo?.nome ?? "Geral", valor: f.valor, dia: f.dia }))}
          polos={polos ?? []}
        />
      </div>
    </div>
  );
}
