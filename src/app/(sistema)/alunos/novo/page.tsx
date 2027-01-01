import { EsqueletoFormulario } from "@/components/esqueleto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { ABERTAS } from "@/lib/leads";
import { FormCadastro } from "./form-cadastro";
import { carregarExigencias } from "@/lib/exigencias";
import { driveConfigurado } from "@/lib/google/drive";

export const metadata: Metadata = { title: "Novo aluno" };

export default function Page(props: PageProps<"/alunos/novo">) {
  return (
    <Suspense fallback={<EsqueletoFormulario />}>
      <Carregar searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const idInteressado = typeof sp.interessado === "string" && /^[0-9a-f-]{36}$/i.test(sp.interessado) ? sp.interessado : null;
  const supabase = await createClient();
  // Vindo de Leads ("Matricular"): nome, WhatsApp, curso, polo, vendedor e como conheceu já preenchidos.
  const { data: interessado } = idInteressado
    ? await supabase.from("interessados").select("id, nome, telefone, curso_id, origem_id, origem_detalhe_id, origem_indicacao, indicado_por_id, vendedor_id, polo_id, proposta_parcelas, proposta_valor_parcela, proposta_formas").eq("id", idInteressado).in("situacao", [...ABERTAS]).maybeSingle()
    : { data: null };
  const ordem = { ascending: true } as const;
  const [cursos, polos, instituicoes, vendedores, origens, bairros, habilitacoes, tipos, exigencias, repasses] = await Promise.all([
    supabase.from("cursos").select("id, nome, modalidade").eq("ativo", true).order("nome", ordem),
    supabase.from("polos").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome, tem_plataforma, tem_prova_unica").eq("ativo", true).order("nome", ordem),
    supabase.from("vendedores").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("origens").select("id, nome, pai_id, pede_nome").eq("ativo", true).order("nome", ordem),
    // Bairros já usados, para sugerir (o IBGE não tem lista de bairros).
    supabase.from("alunos").select("cidade, bairro").not("bairro", "is", null).limit(2000),
    supabase.from("habilitacoes").select("id, curso_id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("tipos_documento").select("id, nome").order("nome", ordem),
    carregarExigencias(supabase),
    supabase.from("repasse_valores").select("instituicao_id, curso_id, prova_unica, valor"),
  ]);

  return (
    <FormCadastro
      hoje={hojeISO()}
      cursos={cursos.data ?? []}
      polos={polos.data ?? []}
      instituicoes={instituicoes.data ?? []}
      vendedores={vendedores.data ?? []}
      repasses={repasses.data ?? []}
      origens={origens.data ?? []}
      habilitacoes={habilitacoes.data ?? []}
      tipos={tipos.data ?? []}
      exigencias={exigencias.filter((e) => e.ativo)}
      drivePronto={driveConfigurado()}
      interessado={interessado}
      bairros={(bairros.data ?? []).flatMap((b) => (b.cidade && b.bairro ? [{ cidade: b.cidade, bairro: b.bairro }] : []))}
    />
  );
}
