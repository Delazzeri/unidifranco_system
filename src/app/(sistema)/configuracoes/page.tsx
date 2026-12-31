import { EsqueletoPaineis } from "@/components/esqueleto";
import type { Metadata } from "next";
import { OrigensOpcoes } from "./origens-opcoes";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { TesteDrive } from "./teste-drive";
import { ListaEditavel } from "./lista-editavel";
import { DocumentosConfig, ExigenciasConfig } from "./documentos-config";
import { carregarExigencias } from "@/lib/exigencias";
import { Atividades } from "./atividades";
import { Atalhos } from "./atalhos";
import { CursosEspecificos } from "./cursos-especificos";
import { Backup } from "./backup";
import { ContasVendedores, MensagensLeads } from "./leads-config";

export const metadata: Metadata = { title: "Configurações" };
// "Fazer backup agora" lê todas as tabelas e envia ao Drive.
export const maxDuration = 60;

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
                <Suspense fallback={<div className="p-5"><EsqueletoPaineis n={1} /></div>}>
                  <Atividades />
                </Suspense>
              ),
            },
            {
              id: "backup",
              rotulo: "Backup",
              icone: "backup",
              conteudo: (
                <Suspense fallback={<div className="p-5"><EsqueletoPaineis n={1} /></div>}>
                  <Backup />
                </Suspense>
              ),
            },
            { id: "drive", rotulo: "Teste do Google Drive", icone: "drive", conteudo: <TesteDrive /> },
          ]}
        />
      </div>
      <Suspense fallback={<EsqueletoPaineis />}>
        <Listas />
      </Suspense>
    </div>
  );
}

async function Listas() {
  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [polos, vendedores, origens, instituicoes, tipos, cursos, exigencias, habilitacoes, motivos, mensagens, contas] = await Promise.all([
    supabase.from("polos").select("id, nome, ativo").order("nome", ordem),
    supabase.from("vendedores").select("id, nome, ativo, usuario_id").order("nome", ordem),
    supabase.from("origens").select("id, nome, ativo, pai_id").order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome, ativo, tem_plataforma, tem_prova_unica").order("nome", ordem),
    supabase.from("tipos_documento").select("id, nome").is("curso_id", null).order("nome", ordem),
    supabase.from("cursos").select("id, nome").eq("ativo", true).order("nome", ordem),
    carregarExigencias(supabase),
    supabase.from("habilitacoes").select("id, curso_id, nome, ativo").order("nome", ordem),
    supabase.from("motivos_desistencia").select("id, nome, ativo").order("pede_texto", ordem).order("nome", ordem),
    supabase.from("mensagens_leads").select("chave, texto"),
    supabase.from("perfis").select("id, nome").eq("ativo", true).order("nome", ordem),
  ]);

  return (
    <div className="flex flex-col gap-5">
      {/* Quatro listas curtas sempre em 2x2 (uma por linha no celular) */}
      <div data-tour="listas" className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
        lista="origens"
        rotuloNovo="Novo tópico"
        titulo="Como conheceu a escola"
        descricao="Tópicos do cadastro (obrigatório); as opções de cada um ficam abaixo."
        itens={(origens.data ?? []).filter((o) => !o.pai_id)}
      />
      <ListaEditavel
        lista="instituicoes_certificadoras"
        rotuloNovo="Nova instituição"
        titulo="Instituições intermediadoras"
        descricao="Fazem a intermediação do curso. Marque se oferecem acesso à plataforma, prova única ou as duas."
        modalidades
        itens={instituicoes.data ?? []}
      />
      </div>
      <OrigensOpcoes origens={origens.data ?? []} />
      <CursosEspecificos cursos={cursos.data ?? []} habilitacoes={habilitacoes.data ?? []} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <DocumentosConfig tipos={tipos.data ?? []} />
        <ExigenciasConfig exigencias={exigencias} tipos={tipos.data ?? []} cursos={cursos.data ?? []} />
      </div>
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <ListaEditavel
          lista="motivos_desistencia"
          rotuloNovo="Novo motivo"
          titulo="Motivos de desistência"
          descricao="Escolhidos quando um lead desiste. “Outro” é fixo: abre o campo para escrever."
          itens={motivos.data ?? []}
        />
        <ContasVendedores vendedores={vendedores.data ?? []} contas={contas.data ?? []} />
      </div>
      <MensagensLeads mensagens={mensagens.data ?? []} />
    </div>
  );
}
