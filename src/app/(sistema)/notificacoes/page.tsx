import type { Metadata } from "next";
import { Suspense } from "react";
import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { tiposAtivos } from "@/lib/notificacoes-dados";
import { tituloPagina } from "@/components/estilos";
import { FormPreferencias } from "./form-preferencias";

export const metadata: Metadata = { title: "Notificações" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className={tituloPagina}>Notificações</h1>
        <p className="text-suave">Escolha o que aparece no sino. Vale só para a sua conta; os outros sócios escolhem os deles.</p>
      </div>
      <Suspense fallback={<p className="text-suave">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const perfil = await obterPerfil();
  const supabase = await createClient();
  const ativos = await tiposAtivos(supabase, perfil.id);
  return <FormPreferencias ativos={[...ativos]} />;
}
