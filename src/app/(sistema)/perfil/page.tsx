import { EsqueletoFormulario } from "@/components/esqueleto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { tituloPagina } from "@/components/estilos";
import { formatarDataHora } from "@/lib/formatos";
import { FormEmail, FormFoto, FormNome, FormSenha } from "./formularios";
import { VincularGoogle } from "./vincular-google";
import { BotaoReverTour } from "@/components/tour/tour";

export const metadata: Metadata = { title: "Meu perfil" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <h1 className={tituloPagina}>Meu perfil</h1>
      <Suspense fallback={<EsqueletoFormulario />}>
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
  const { data: acessos } = await supabase
    .from("acessos")
    .select("id, criado_em, metodo, aparelho, local")
    .order("criado_em", { ascending: false })
    .limit(10);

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
        <h2 className="text-lg font-bold">Últimos acessos</h2>
        {(acessos ?? []).length === 0 ? (
          <p className="text-suave">Nenhum acesso registrado ainda.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[#eef1f6]">
            {(acessos ?? []).map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
                <span>
                  <b>{a.aparelho ?? "Aparelho desconhecido"}</b>
                  <span className="text-suave">
                    {a.local ? ` · ${a.local}` : ""} · {a.metodo === "google" ? "Google" : "senha"}
                  </span>
                </span>
                <span className="text-sm text-suave">{formatarDataHora(a.criado_em)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm font-semibold text-perigo">Não reconhece algum? Troque a senha acima.</p>
      </section>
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
