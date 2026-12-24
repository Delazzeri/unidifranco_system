"use client";

import { useActionState } from "react";
import { entrar, type EstadoLogin } from "@/lib/auth/actions";

const estadoInicial: EstadoLogin = { erro: null };

export function LoginForm() {
  const [estado, acao, enviando] = useActionState(entrar, estadoInicial);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-semibold text-[#33405f]">
        E-mail
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-11 rounded-lg border border-[#cfd7e4] px-3 text-base font-normal text-tinta outline-none focus:border-azul focus:ring-2 focus:ring-azul/25"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-[#33405f]">
        Senha
        <input
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          className="h-11 rounded-lg border border-[#cfd7e4] px-3 text-base font-normal text-tinta outline-none focus:border-azul focus:ring-2 focus:ring-azul/25"
        />
      </label>
      {estado.erro && (
        <p role="alert" className="text-sm text-perigo">
          {estado.erro}
        </p>
      )}
      <button
        type="submit"
        disabled={enviando}
        className="mt-2 h-11 rounded-lg bg-marinho px-4 font-semibold text-white hover:bg-azul disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
