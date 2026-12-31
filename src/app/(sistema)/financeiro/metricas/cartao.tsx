"use client";

import { useId, useState } from "react";
import { painel, selo } from "@/components/estilos";
import type { Nivel } from "@/lib/metricas";

const NIVEIS: Record<Nivel, { rotulo: string; classe: string }> = {
  bom: { rotulo: "Bom", classe: "bg-sucesso-claro text-sucesso" },
  medio: { rotulo: "Médio", classe: "bg-alerta-claro text-alerta" },
  ruim: { rotulo: "Ruim", classe: "bg-perigo-claro text-perigo" },
  cedo: { rotulo: "Cedo para avaliar", classe: "bg-fundo text-suave" },
};

export type Explicacao = { oQueE: string; conta: string; regua: { bom: string; medio: string; ruim: string }; obs?: string };

/** Uma métrica com a avaliação e o "i" no canto, que abre a explicação ali mesmo. */
export function CartaoMetrica({ titulo, valor, nota, nivel, explicacao, children }: { titulo: string; valor: string; nota?: string; nivel: Nivel; explicacao: Explicacao; children?: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold text-suave">{titulo}</h2>
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={id}
          aria-label={`${aberta ? "Fechar a explicação" : "O que é"}: ${titulo}`}
          onClick={() => setAberta(!aberta)}
          className={`-mt-2 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-azul`}
        >
          <span aria-hidden="true" className={`flex size-6 items-center justify-center rounded-full border-2 font-titulo text-sm font-semibold ${aberta ? "border-marinho bg-marinho text-white" : "border-azul text-azul"}`}>
            i
          </span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-titulo text-3xl font-semibold text-tinta tabular-nums">{valor}</span>
        <span className={`${selo} ${NIVEIS[nivel].classe}`}>{NIVEIS[nivel].rotulo}</span>
      </div>
      {nota && <p className="text-[15px] text-suave">{nota}</p>}
      <div id={id} hidden={!aberta} className="rounded-xl bg-fundo p-4 text-[15px]">
        <p>{explicacao.oQueE}</p>
        <p className="mt-2">
          <b>Conta:</b> {explicacao.conta}
        </p>
        <dl className="mt-3 flex flex-col gap-1.5">
          {(["bom", "medio", "ruim"] as const).map((n) => (
            <div key={n} className="flex items-baseline gap-2">
              <dt className={`${selo} w-16 shrink-0 text-center ${NIVEIS[n].classe}`}>{NIVEIS[n].rotulo}</dt>
              <dd>{explicacao.regua[n]}</dd>
            </div>
          ))}
        </dl>
        {explicacao.obs && <p className="mt-3 text-suave">{explicacao.obs}</p>}
      </div>
      {children}
    </section>
  );
}
