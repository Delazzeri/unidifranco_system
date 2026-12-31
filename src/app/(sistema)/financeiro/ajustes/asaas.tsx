"use client";

import { useState, useTransition } from "react";
import { botaoPrimario, botaoSecundario, painel, selo, tituloPainel } from "@/components/estilos";
import { conferirComAsaas, type Conferencia } from "../asaas-actions";

const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;

function Lista({ titulo, itens }: { titulo: string; itens: string[] }) {
  if (itens.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer font-semibold">{titulo} ({itens.length})</summary>
      <ul className="mt-1 max-h-60 overflow-y-auto text-sm text-suave">
        {itens.map((t, i) => <li key={i} className="py-0.5">{t}</li>)}
      </ul>
    </details>
  );
}

export function PainelAsaas({ ambiente }: { ambiente: "producao" | "testes" | null }) {
  const [r, setR] = useState<Conferencia | null>(null);
  const [ocupado, iniciar] = useTransition();
  const rodar = (gravar: boolean) => iniciar(async () => setR(await conferirComAsaas(gravar)));

  return (
    <section data-tour="asaas" className={`${painel} flex flex-col gap-3`}>
      <div>
        <h2 className={`${tituloPainel} flex items-center gap-2`}>
          Boletos do Asaas
          {ambiente === "testes" && <span className={`${selo} bg-alerta-claro text-alerta`}>Conta de testes</span>}
        </h2>
        <p className="text-suave">
          {ambiente
            ? "Procura no Asaas os boletos dos alunos, liga cada um à parcela certa e marca os que já foram pagos. Primeiro mostra o que vai mudar."
            : "Ainda não configurado neste servidor."}
        </p>
      </div>
      {ambiente && (
        <button type="button" disabled={ocupado} onClick={() => rodar(false)} className={`${botaoSecundario} self-start`}>
          {ocupado ? "Conferindo…" : "Conferir com o Asaas"}
        </button>
      )}
      {r?.erro && <p role="alert" className="font-semibold text-perigo">{r.erro}</p>}
      {r && !r.erro && (
        <div role="status" className="flex flex-col gap-2 rounded-xl bg-fundo p-3">
          <p>
            {r.aplicado ? "Pronto: " : "Vai "}
            <b>{r.aplicado ? n(r.novos, "boleto ligado", "boletos ligados") : `ligar ${n(r.novos, "boleto", "boletos")}`}</b> e{" "}
            <b>{r.aplicado ? n(r.baixas, "parcela marcada", "parcelas marcadas") : `marcar ${n(r.baixas, "parcela", "parcelas")}`}</b> como{" "}
            {r.baixas === 1 ? "recebida" : "recebidas"}.
          </p>
          <Lista titulo="Recebidas aqui, mas abertas no Asaas" itens={r.divergentes} />
          <Lista titulo="Boletos sem parcela igual no sistema" itens={r.semParcela} />
          {!r.aplicado && (
            <button type="button" disabled={ocupado} onClick={() => rodar(true)} className={`${botaoPrimario} self-start`}>
              {ocupado ? "Gravando…" : "Confirmar"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
