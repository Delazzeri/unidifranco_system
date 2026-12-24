import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { VincularGoogle } from "./vincular-google";
import { TesteDrive } from "./teste-drive";
import { ListaEditavel } from "./lista-editavel";
import { DocumentosConfig } from "./documentos-config";
import { Atividades } from "./atividades";

export const metadata: Metadata = { title: "Configurações" };

export default function Page() {
  return (
    <div className="flex flex-col gap-5">
      <h1 className={tituloPagina}>Configurações</h1>
      <Suspense fallback={<p className="text-suave">Carregando listas…</p>}>
        <Listas />
      </Suspense>
      <Suspense fallback={null}>
        <Atividades />
      </Suspense>
      <div className="grid gap-5 lg:grid-cols-2">
        <Suspense fallback={null}>
          <VincularGoogle />
        </Suspense>
        <TesteDrive />
      </div>
    </div>
  );
}

async function Listas() {
  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [polos, vendedores, instituicoes, tipos] = await Promise.all([
    supabase.from("polos").select("id, nome, ativo").order("nome", ordem),
    supabase.from("vendedores").select("id, nome, ativo").order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome, ativo").order("nome", ordem),
    supabase.from("tipos_documento").select("id, nome, obrigatorio").is("curso_id", null).order("nome", ordem),
  ]);

  return (
    <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
      <ListaEditavel
        lista="polos"
        titulo="Polos"
        descricao="Onde o aluno se matricula."
        itens={polos.data ?? []}
      />
      <ListaEditavel
        lista="vendedores"
        titulo="Vendedores"
        descricao="Quem fez a venda do curso."
        itens={vendedores.data ?? []}
      />
      <ListaEditavel
        lista="instituicoes_certificadoras"
        titulo="Instituições certificadoras"
        descricao="Quem emite o certificado."
        itens={instituicoes.data ?? []}
      />
      <div className="lg:col-span-2 2xl:col-span-3">
        <DocumentosConfig tipos={tipos.data ?? []} />
      </div>
    </div>
  );
}
