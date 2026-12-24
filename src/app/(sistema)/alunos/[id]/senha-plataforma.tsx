"use client";

import { useState, useTransition } from "react";
import { revelarSenha } from "./actions";

export function SenhaPlataforma({ matriculaId }: { matriculaId: string }) {
  const [senha, setSenha] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, iniciar] = useTransition();

  if (senha) {
    return (
      <span className="flex items-center gap-3">
        <code className="rounded bg-fundo px-2 py-0.5 font-mono">{senha}</code>
        <button type="button" onClick={() => setSenha(null)} className="text-sm font-semibold text-azul hover:underline">
          Ocultar
        </button>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true">••••••••</span>
      <button
        type="button"
        disabled={carregando}
        onClick={() =>
          iniciar(async () => {
            const r = await revelarSenha(matriculaId);
            setSenha(r.senha);
            setErro(r.erro ?? null);
          })
        }
        className="text-sm font-semibold text-azul hover:underline"
      >
        {carregando ? "…" : "Mostrar"}
      </button>
      {erro && <span className="text-sm text-perigo">{erro}</span>}
    </span>
  );
}
