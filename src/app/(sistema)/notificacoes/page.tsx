import { EsqueletoFormulario } from "@/components/esqueleto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { tiposAtivos } from "@/lib/notificacoes-dados";
import { tituloPagina } from "@/components/estilos";
import { FormPreferencias } from "./form-preferencias";
import { PushAparelho } from "./push-aparelho";

export const metadata: Metadata = { title: "Notificações" };

export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className={tituloPagina}>Notificações</h1>
        <p className="text-suave">Escolha o que aparece somente no sino de notificação da sua conta.</p>
      </div>
      <Suspense fallback={<EsqueletoFormulario />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const perfil = await obterPerfil();
  const supabase = await createClient();
  const [ativos, { data: aparelhos }] = await Promise.all([
    tiposAtivos(supabase, perfil.id),
    supabase.from("push_inscricoes").select("id, usuario_id, endpoint, aparelho, criado_em, ultimo_envio_em, usuario:perfis(nome)").order("criado_em"),
  ]);
  return (
    <>
      <FormPreferencias ativos={[...ativos]} />
      <PushAparelho
        usuarioId={perfil.id}
        aparelhos={(aparelhos ?? []).map(({ usuario, ...a }) => ({ ...a, dono: usuario?.nome ?? "—" }))}
      />
    </>
  );
}
