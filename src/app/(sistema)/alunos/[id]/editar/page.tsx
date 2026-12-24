import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { FormAluno, FormMatricula } from "./formularios";

export const metadata: Metadata = { title: "Editar aluno" };

export default function Page(props: PageProps<"/alunos/[id]/editar">) {
  return (
    <Suspense fallback={<p className="text-suave">Carregando…</p>}>
      <Editar params={props.params} />
    </Suspense>
  );
}

async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [{ data: aluno }, { data: matriculas }, { data: polos }, { data: instituicoes }, { data: vendedores }] = await Promise.all([
    supabase.from("alunos").select("*").eq("id", id).maybeSingle(),
    supabase.from("matriculas").select("*, curso:cursos(nome)").eq("aluno_id", id).order("data_inicio"),
    supabase.from("polos").select("id, nome, ativo").order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome, ativo").order("nome", ordem),
    supabase.from("vendedores").select("id, nome, ativo").order("nome", ordem),
  ]);
  if (!aluno) notFound();

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Link href={`/alunos/${id}`} className="font-semibold text-azul hover:underline">
          ← Voltar à ficha
        </Link>
        <h1 className={tituloPagina}>Editar {aluno.nome}</h1>
        <p className="text-suave">Cada bloco é salvo separadamente. Toda alteração fica no histórico do aluno.</p>
      </div>
      <FormAluno aluno={aluno} />
      {(matriculas ?? []).map((m) => (
        <FormMatricula key={m.id} matricula={m} polos={polos ?? []} instituicoes={instituicoes ?? []} vendedores={vendedores ?? []} />
      ))}
    </div>
  );
}
