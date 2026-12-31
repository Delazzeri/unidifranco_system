"use client";

import { useEffect, useRef, useState } from "react";
import { painel, selo } from "@/components/estilos";
import type { Alvo, Nivel } from "@/lib/metricas";

const NIVEIS: Record<Nivel, { rotulo: string; classe: string; ativo: string }> = {
  bom: { rotulo: "Bom", classe: "bg-sucesso-claro text-sucesso", ativo: "ring-sucesso" },
  medio: { rotulo: "Médio", classe: "bg-alerta-claro text-alerta", ativo: "ring-alerta" },
  ruim: { rotulo: "Ruim", classe: "bg-perigo-claro text-perigo", ativo: "ring-perigo" },
  cedo: { rotulo: "Cedo para avaliar", classe: "bg-fundo text-suave", ativo: "" },
};

type Props = { titulo: string; valor: string; nota?: string; nivel: Nivel; explicacao: string; alvos: Record<Alvo, string>; children?: React.ReactNode };

/** Uma métrica com a avaliação e o "i" no canto. */
export function CartaoMetrica({ titulo, valor, nota, nivel, explicacao, alvos, children }: Props) {
  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold text-suave">{titulo}</h2>
        <Explicacao titulo={titulo} nivel={nivel} explicacao={explicacao} alvos={alvos} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-titulo text-3xl font-semibold text-tinta tabular-nums">{valor}</span>
        <span className={`${selo} ${NIVEIS[nivel].classe}`}>{NIVEIS[nivel].rotulo}</span>
      </div>
      {nota && <p className="text-[15px] text-suave">{nota}</p>}
      {children}
    </section>
  );
}

// Balão por cima da tela: uma frase e as três situações. Passar o mouse (ou tocar) numa delas mostra o que falta para chegar lá.
function Explicacao({ titulo, nivel, explicacao, alvos }: Pick<Props, "titulo" | "nivel" | "explicacao" | "alvos">) {
  const [aberta, setAberta] = useState(false);
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setAberta(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberta(false);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberta]);

  return (
    <div ref={ref} className="relative -mt-2 -mr-2 shrink-0">
      <button
        type="button"
        aria-expanded={aberta}
        aria-label={`O que é: ${titulo}`}
        onClick={() => {
          setAlvo(null);
          setAberta(!aberta);
        }}
        className="flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-azul"
      >
        <span aria-hidden="true" className={`flex size-6 items-center justify-center rounded-full border-2 font-titulo text-sm font-semibold ${aberta ? "border-marinho bg-marinho text-white" : "border-azul text-azul"}`}>
          i
        </span>
      </button>
      {aberta && (
        <div className="absolute top-full right-0 z-20 w-72 rounded-xl border border-borda bg-white p-3.5 text-[15px] shadow-[0_8px_24px_rgb(0_23_128/0.16)]">
          <p>{explicacao}</p>
          <div className="mt-3 grid grid-cols-3 gap-2" onMouseLeave={() => setAlvo(null)}>
            {(["ruim", "medio", "bom"] as const).map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={alvo === n}
                onMouseEnter={() => setAlvo(n)}
                onFocus={() => setAlvo(n)}
                onClick={() => setAlvo(n)}
                className={`rounded-md py-1 text-sm font-semibold ${NIVEIS[n].classe} ${n === nivel ? `ring-2 ${NIVEIS[n].ativo}` : ""} focus-visible:outline-2 focus-visible:outline-azul`}
              >
                {NIVEIS[n].rotulo}
              </button>
            ))}
          </div>
          {/* Altura fixa: o balão não pula ao trocar o texto. */}
          <p aria-live="polite" className="mt-2.5 min-h-[4.25rem] text-suave">
            {alvo ? alvos[alvo] : nivel === "cedo" ? "Ainda há poucos dados para avaliar." : `Hoje está ${NIVEIS[nivel].rotulo.toLowerCase()}. Veja nas outras o que falta para mudar.`}
          </p>
        </div>
      )}
    </div>
  );
}
