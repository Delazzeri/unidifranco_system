"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Estado =
  | { tipo: "carregando" }
  | { tipo: "vinculado"; email: string }
  | { tipo: "nao-vinculado" };

// Permite entrar com uma conta Google de e-mail diferente do e-mail de login
// (ex.: login @hotmail + Google @gmail). Requer "manual linking" ativo no Supabase.
export function VincularGoogle() {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(
    useSearchParams().get("erro") === "google"
      ? "Não foi possível vincular. Essa conta Google pode já estar em uso por outro usuário."
      : null,
  );

  useEffect(() => {
    createClient()
      .auth.getUserIdentities()
      .then(({ data }) => {
        const google = data?.identities.find((i) => i.provider === "google");
        setEstado(
          google
            ? { tipo: "vinculado", email: String(google.identity_data?.email ?? "") }
            : { tipo: "nao-vinculado" },
        );
      });
  }, []);

  async function vincular() {
    setEnviando(true);
    setErro(null);
    const { error } = await createClient().auth.linkIdentity({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/configuracoes`,
      },
    });
    if (error) {
      setErro(
        error.code === "manual_linking_disabled"
          ? 'O vínculo está desativado no Supabase: ative "Allow manual linking" em Authentication.'
          : "Não foi possível iniciar o vínculo com o Google.",
      );
      setEnviando(false);
    }
  }

  return (
    <section className="max-w-lg rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold text-slate-900">Login com Google</h2>
      {estado.tipo === "carregando" && (
        <p className="mt-2 text-sm text-slate-500">Verificando…</p>
      )}
      {estado.tipo === "vinculado" && (
        <p className="mt-2 text-sm text-slate-600">
          Conta Google vinculada: <strong>{estado.email}</strong>. Você pode
          usar &quot;Entrar com Google&quot; na tela de login.
        </p>
      )}
      {estado.tipo === "nao-vinculado" && (
        <>
          <p className="mt-2 text-sm text-slate-600">
            Vincule sua conta Google para poder entrar com ela, além do e-mail e
            senha.
          </p>
          <button
            type="button"
            onClick={vincular}
            disabled={enviando}
            className="mt-4 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            {enviando ? "Redirecionando…" : "Vincular conta Google"}
          </button>
        </>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {erro}
        </p>
      )}
    </section>
  );
}
