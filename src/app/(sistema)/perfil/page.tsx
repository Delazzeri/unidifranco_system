import type { Metadata } from "next";
import { Suspense } from "react";
import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { FormEmail, FormFoto, FormNome, FormSenha } from "./formularios";
import { VincularGoogle } from "./vincular-google";
import { BotaoReverTour } from "@/components/tour/tour";

export const metadata: Metadata = { title: "Meu perfil" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <h1 className={tituloPagina}>Meu perfil</h1>
      <Suspense fallback={<p className="text-suave">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const perfil = await obterPerfil();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email ?? "";
  const novoEmail = data.user?.new_email;

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <FormFoto id={perfil.id} nome={perfil.nome} foto={perfil.foto} />
      <FormNome key={`${perfil.id}-${perfil.nome}`} nome={perfil.nome} />
      <div className="flex flex-col gap-2">
        <FormEmail key={email} email={email} />
        {novoEmail && (
          <p className="rounded-xl bg-alerta-claro px-4 py-2.5 text-sm font-semibold text-alerta">
            Aguardando confirmação de {novoEmail}.
          </p>
        )}
      </div>
      <FormSenha />
      <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 md:col-span-2">
        <h2 className="text-lg font-bold">Tour do sistema</h2>
        <p className="text-suave">Passo a passo mostrando onde fica cada coisa. Em qualquer tela, o botão ? no topo explica aquela tela.</p>
        <BotaoReverTour />
      </section>
      <div className="md:col-span-2">
        <Suspense fallback={null}>
          <VincularGoogle />
        </Suspense>
      </div>
    </div>
  );
}
