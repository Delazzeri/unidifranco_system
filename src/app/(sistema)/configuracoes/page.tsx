import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { VincularGoogle } from "./vincular-google";
import { TesteDrive } from "./teste-drive";
import { ListaEditavel } from "./lista-editavel";
import { DocumentosConfig, ExigenciasConfig } from "./documentos-config";
import { carregarExigencias } from "@/lib/exigencias";
import { Atividades } from "./atividades";
import { Atalhos } from "./atalhos";
import { CursosEspecificos } from "./cursos-especificos";

export const metadata: Metadata = { title: "Configurações" };

export default function Page() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={tituloPagina}>Configurações</h1>
        <Atalhos
          itens={[
            {
              id: "registro",
              rotulo: "Registro de atividades",
              icone: "registro",
              conteudo: (
                <Suspense fallback={<p className="p-5 text-suave">Carregando…</p>}>
                  <Atividades />
                </Suspense>
              ),
            },
            {
              id: "google",
              rotulo: "Login com Google",
              icone: "login",
              conteudo: (
                <Suspense fallback={null}>
                  <VincularGoogle />
                </Suspense>
              ),
            },
            { id: "drive", rotulo: "Teste do Google Drive", icone: "drive", conteudo: <TesteDrive /> },
          ]}
        />
      </div>
      <Suspense fallback={<p className="text-suave">Carregando listas…</p>}>
        <Listas />
      </Suspense>
    </div>
  );
}

async function Listas() {
  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [polos, vendedores, instituicoes, tipos, cursos, exigencias, habilitacoes] = await Promise.all([
    supabase.from("polos").select("id, nome, ativo").order("nome", ordem),
    supabase.from("vendedores").select("id, nome, ativo").order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome, ativo").order("nome", ordem),
    supabase.from("tipos_documento").select("id, nome").is("curso_id", null).order("nome", ordem),
    supabase.from("cursos").select("id, nome").eq("ativo", true).order("nome", ordem),
    carregarExigencias(supabase),
    supabase.from("habilitacoes").select("id, curso_id, nome, ativo").order("nome", ordem),
  ]);

  return (
    <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
      <ListaEditavel
        lista="polos"
        rotuloNovo="Novo polo"
        titulo="Polos"
        descricao="Onde o aluno se matricula."
        itens={polos.data ?? []}
      />
      <ListaEditavel
        lista="vendedores"
        rotuloNovo="Novo vendedor"
        titulo="Vendedores"
        descricao="Quem fez a venda do curso."
        itens={vendedores.data ?? []}
      />
      <ListaEditavel
        lista="instituicoes_certificadoras"
        rotuloNovo="Nova instituição"
        titulo="Instituições certificadoras"
        descricao="Quem emite o certificado."
        itens={instituicoes.data ?? []}
      />
      <div className="lg:col-span-2 2xl:col-span-3">
        <CursosEspecificos cursos={cursos.data ?? []} habilitacoes={habilitacoes.data ?? []} />
      </div>
      <div className="grid gap-5 lg:col-span-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] 2xl:col-span-3">
        <DocumentosConfig tipos={tipos.data ?? []} />
        <ExigenciasConfig exigencias={exigencias} tipos={tipos.data ?? []} cursos={cursos.data ?? []} />
      </div>
    </div>
  );
}
