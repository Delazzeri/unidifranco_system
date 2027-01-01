import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPainel } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { hojeISO } from "@/lib/formatos";
import { ambienteAsaas } from "@/lib/asaas";
import { PainelAsaas } from "./asaas";
import { CustosFixos, Taxas } from "./formularios";
import { Repasses } from "./repasses";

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
  const [{ data: taxas }, { data: fixas }, { data: polos }, { data: abertas }, { data: instituicoes }, { data: cursos }, { data: repasses }] = await Promise.all([
    supabase.from("taxas_cartao").select("forma, parcelas, taxa").order("forma").order("parcelas"),
    supabase.from("despesas_fixas").select("id, descricao, polo_id, valor, polo:polos(nome)").eq("ativa", true).order("descricao"),
    supabase.from("polos").select("id, nome").order("nome"),
    supabase.from("despesas").select("fixa_id, vencimento").not("fixa_id", "is", null).is("pago_em", null).gte("vencimento", hojeISO()).order("vencimento"),
    supabase.from("instituicoes_certificadoras").select("id, nome, tem_plataforma, tem_prova_unica").order("nome"),
    supabase.from("cursos").select("id, nome").order("nome"),
    supabase.from("repasse_valores").select("instituicao_id, curso_id, prova_unica, valor"),
  ]);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <Repasses instituicoes={instituicoes ?? []} cursos={cursos ?? []} valores={repasses ?? []} />
        <Taxas taxas={taxas ?? []} />
      </div>
      <div className="flex flex-col gap-4">
        <PainelAsaas ambiente={ambienteAsaas()} />
        <CustosFixos
          custos={(fixas ?? []).map((f) => ({ id: f.id, nome: f.descricao, poloId: f.polo_id, polo: f.polo?.nome ?? "Geral", valor: f.valor, proximo: abertas?.find((d) => d.fixa_id === f.id)?.vencimento ?? null }))}
          polos={polos ?? []}
        />
      </div>
    </div>
  );
}
