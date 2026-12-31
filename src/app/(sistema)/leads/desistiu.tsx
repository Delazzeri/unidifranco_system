"use client";

import { useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { botaoPrimario, campo, rotulo } from "@/components/estilos";
import { mudarEtapa } from "./actions";
import { Janela } from "./janela";
import type { Lead, Opcoes } from "./tipos";

export function JanelaDesistiu({ lead, motivos, fechar }: { lead: Lead; motivos: Opcoes["motivos"]; fechar: () => void }) {
  const [motivo, setMotivo] = useState("");
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const pedeTexto = motivos.find((m) => m.id === motivo)?.pede_texto;

  return (
    <Janela titulo={`${lead.nome} desistiu`} largura="28rem" fechar={fechar}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setErro(null);
          iniciar(async () => {
            const r = await mudarEtapa(lead.id, "desistiu", motivo, texto);
            if (r.erro) return setErro(r.erro);
            avisar("Marcado como desistiu");
            fechar();
          });
        }}
      >
        <label className={rotulo}>
          Motivo *
          <select required value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo}>
            <option value="" disabled>
              Escolha
            </option>
            {motivos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </label>
        {pedeTexto && (
          <label className={rotulo}>
            Qual foi o motivo? *
            <input required maxLength={200} value={texto} onChange={(e) => setTexto(e.target.value)} className={campo} autoFocus />
          </label>
        )}
        {erro && (
          <p role="alert" className="font-semibold text-perigo">
            {erro}
          </p>
        )}
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando…" : "Marcar como desistiu"}
        </button>
      </form>
    </Janela>
  );
}
