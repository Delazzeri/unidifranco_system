"use client";

import { avisar } from "@/components/avisos-tela";
import { useState, useTransition } from "react";
import { salvarObservacao } from "./actions";
import { campo } from "@/components/estilos";

export function ObservacaoAluno({ alunoId, inicial }: { alunoId: string; inicial: string }) {
  const [texto, setTexto] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [retorno, setRetorno] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();
  const mudou = texto.trim() !== salvo.trim();

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="observacao-aluno" className="sr-only">
        Observações sobre o aluno
      </label>
      <textarea
        id="observacao-aluno"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setRetorno(null);
        }}
        maxLength={2000}
        rows={3}
        placeholder="Anotações sobre o aluno: combinados, contatos, situações especiais…"
        className={`${campo} h-auto py-2.5`}
      />
      <div className="flex flex-wrap items-center justify-end gap-3">
        {retorno && (
          <span role={retorno.ok ? "status" : "alert"} className={`text-sm ${retorno.ok ? "text-suave" : "font-semibold text-perigo"}`}>
            {retorno.texto}
          </span>
        )}
        <button
          type="button"
          disabled={!mudou || salvando}
          onClick={() =>
            iniciar(async () => {
              const r = await salvarObservacao(alunoId, texto);
              if (r.erro) setRetorno({ ok: false, texto: r.erro });
              else {
                setSalvo(texto);
                setRetorno(null);
                avisar("Observação salva");
              }
            })
          }
          className="rounded-xl bg-marinho px-4 py-2 font-semibold text-white hover:bg-azul disabled:opacity-40"
        >
          {salvando ? "Salvando…" : "Salvar observação"}
        </button>
      </div>
    </div>
  );
}
