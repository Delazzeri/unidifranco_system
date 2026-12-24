"use client";

import { useActionState, useState } from "react";
import { entrar, type EstadoLogin } from "@/lib/auth/actions";

const estadoInicial: EstadoLogin = { erro: null };

const campo =
  "h-12 w-full rounded-xl border border-[#cfd7e4] bg-white pr-3 pl-11 text-base font-normal text-tinta outline-none transition focus:border-azul focus:ring-4 focus:ring-azul/15";

function Icone({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-suave" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function LoginForm() {
  const [estado, acao, enviando] = useActionState(entrar, estadoInicial);
  const [verSenha, setVerSenha] = useState(false);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#33405f]">
        E-mail
        <span className="relative">
          <Icone d="M4 6h16v12H4zM4 7l8 6 8-6" />
          <input name="email" type="email" autoComplete="email" required placeholder="voce@exemplo.com" className={campo} />
        </span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#33405f]">
        Senha
        <span className="relative">
          <Icone d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4" />
          <input name="senha" type={verSenha ? "text" : "password"} autoComplete="current-password" required className={`${campo} pr-20`} />
          <button
            type="button"
            onClick={() => setVerSenha((v) => !v)}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-2 py-1 text-sm font-semibold text-azul hover:bg-fundo"
          >
            {verSenha ? "Ocultar" : "Mostrar"}
          </button>
        </span>
      </label>
      {estado.erro && (
        <p role="alert" className="rounded-xl bg-perigo-claro px-3 py-2.5 text-sm font-semibold text-perigo">
          {estado.erro}
        </p>
      )}
      <button
        type="submit"
        disabled={enviando}
        className="mt-2 h-12 rounded-xl bg-marinho font-semibold text-white shadow-[0_10px_24px_-10px_rgb(0_23_128/0.6)] transition hover:bg-azul disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
