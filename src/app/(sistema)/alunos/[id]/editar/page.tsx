import { EsqueletoFormulario } from "@/components/esqueleto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { FormAluno, FormMatricula, FormPagamentos } from "./formularios";
import { EntregaCertificado } from "../entrega";
import { driveConfigurado } from "@/lib/google/drive";

export const metadata: Metadata = { title: "Editar aluno" };

export default function Page(props: PageProps<"/alunos/[id]/editar">) {
  return (
    <Suspense fallback={<EsqueletoFormulario />}>
      <Editar params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

// ?parte=situacao: só as datas das etapas e a instituição certificadora de cada curso. Sem ela: dados pessoais, dados
// de cada curso e pagamento.
async function Editar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const parte = sp.parte === "situacao" ? "situacao" : "dados";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [{ data: aluno }, { data: matriculas }, { data: habilitacoes }, { data: polos }, { data: instituicoes }, { data: vendedores }, { data: pagamentos }, { data: origens }, { data: fotos }, { data: repasses }] = await Promise.all([
    supabase.from("alunos").select("*").eq("id", id).maybeSingle(),
    supabase.from("matriculas").select("*, curso:cursos(nome)").eq("aluno_id", id).order("data_inicio"),
    supabase.from("habilitacoes").select("id, curso_id, nome, ativo").order("nome", ordem),
    supabase.from("polos").select("id, nome, ativo").order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome, ativo, tem_plataforma, tem_prova_unica").order("nome", ordem),
    supabase.from("vendedores").select("id, nome, ativo").order("nome", ordem),
    supabase.from("pagamentos").select("*").eq("aluno_id", id).order("criado_em"),
    supabase.from("origens").select("id, nome, ativo, pai_id, pede_nome").order("nome", ordem),
    supabase.from("fotos_entrega").select("id, drive_file_id, nome_arquivo, enviado_em, tipo").eq("aluno_id", id).order("enviado_em"),
    supabase.from("repasse_valores").select("instituicao_id, curso_id, prova_unica, valor"),
  ]);
  if (!aluno) notFound();
  const total = (matriculas ?? []).filter((m) => m.status !== "cancelado").reduce((s, m) => s + (m.preco ?? 0), 0);
  const moeda = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href={`/alunos/${id}`} className="font-semibold text-azul hover:underline">
          ← Voltar à ficha
        </Link>
        <h1 className={tituloPagina}>{parte === "situacao" ? "Atualizar situação" : "Editar informações"} · {aluno.nome}</h1>
        <p className="text-suave">
          {parte === "situacao"
            ? "Preencha a data de cada etapa no dia em que acontecer; a situação muda sozinha. Toda alteração fica no histórico do aluno."
            : "Cada bloco é salvo separadamente. Toda alteração fica no histórico do aluno."}
        </p>
      </div>
      {parte === "dados" && <FormAluno aluno={aluno} origens={origens ?? []} />}
      {(matriculas ?? []).map((m) => (
        <FormMatricula
          key={m.id}
          matricula={m}
          habilitacoes={(habilitacoes ?? []).filter((h) => h.curso_id === m.curso_id)}
          polos={polos ?? []}
          instituicoes={instituicoes ?? []}
          vendedores={vendedores ?? []}
          parte={parte}
          repasses={repasses ?? []}
        />
      ))}
      {parte === "situacao" && <EntregaCertificado alunoId={aluno.id} fotos={fotos ?? []} drivePronto={driveConfigurado()} />}
      {parte === "dados" && (
      <FormPagamentos
        alunoId={aluno.id}
        total={total}
        observacao={aluno.pagamento_observacao ?? ""}
        iniciais={(pagamentos ?? []).map((p) => ({
          forma: p.forma,
          valor: moeda(p.valor),
          parcelas: p.parcelas,
          vencimento: p.primeiro_vencimento ?? "",
          cobranca: p.cobranca ?? "",
        }))}
      />
      )}
    </div>
  );
}
