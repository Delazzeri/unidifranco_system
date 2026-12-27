"use client";

import { useState, useTransition } from "react";
import { acaoRapida } from "./actions";
import { ACOES, type AcaoRapida } from "@/lib/acompanhamento";
import { avisar } from "@/components/avisos-tela";

export function BotaoAcao({ matriculaId, acao, aluno }: { matriculaId: string; acao: AcaoRapida; aluno: string }) {
  const [salvando, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={salvando}
        onClick={() => {
          if (!window.confirm(`${ACOES[acao]} para ${aluno}?`)) return;
          setErro(null);
          iniciar(async () => {
            const r = await acaoRapida(matriculaId, acao);
            setErro(r.erro);
            if (!r.erro) avisar(`${ACOES[acao]}: ${aluno}`);
          });
        }}
        className="rounded-lg border border-azul px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-azul hover:bg-azul hover:text-white disabled:opacity-60"
      >
        {salvando ? "Salvando…" : ACOES[acao]}
      </button>
      {erro && <span role="alert" className="max-w-56 text-right text-xs text-perigo">{erro}</span>}
    </span>
  );
}
