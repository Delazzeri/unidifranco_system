"use client";

import { useState } from "react";
import { PedirSenhaAcesso } from "@/components/pedir-senha-acesso";
import { revelarSenha } from "./actions";

// Ficha: a senha da plataforma fica em pontinhos; "Mostrar" pede a senha de acesso de quem está usando.
export function SenhaPlataforma({ matriculaId }: { matriculaId: string }) {
  const [senha, setSenha] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState(false);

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
      <button type="button" onClick={() => setPedindo(true)} className="text-sm font-semibold text-azul hover:underline">
        Mostrar
      </button>
      <PedirSenhaAcesso
        aberta={pedindo}
        aoFechar={() => setPedindo(false)}
        confirmar={async (senhaAcesso) => {
          const r = await revelarSenha(matriculaId, senhaAcesso);
          if (r.senha === null) return r.erro ?? "Não foi possível ler a senha.";
          setSenha(r.senha);
          return null;
        }}
      />
    </span>
  );
}
