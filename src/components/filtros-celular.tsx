"use client";

import { useRouter } from "next/navigation";

export type GrupoFiltro = { rotulo: string; atual: string; opcoes: { rotulo: string; href: string }[] };

// No celular, os filtros do menu secundário viram caixas de seleção (sem rolagem lateral).
// `atual` é o href da opção escolhida.
/** sempre: aparece também no computador (telas sem menu secundário, como a Galeria). */
export function FiltrosCelular({ grupos, sempre }: { grupos: GrupoFiltro[]; sempre?: boolean }) {
  const router = useRouter();
  return (
    <div data-tour="filtros-celular" className={`grid grid-cols-2 gap-2 rounded-2xl bg-white p-3 ${sempre ? "max-w-xl" : "lg:hidden"}`}>
      {grupos.map((g) => (
        <label key={g.rotulo} className="flex min-w-0 flex-col gap-1 text-xs font-bold tracking-wider text-suave uppercase">
          {g.rotulo}
          <select
            value={g.opcoes.some((o) => o.href === g.atual) ? g.atual : g.opcoes[0]?.href}
            onChange={(e) => router.push(e.target.value)}
            className="h-11 w-full min-w-0 rounded-lg border border-[#cfd7e4] bg-white px-2 text-[15px] font-semibold tracking-normal text-tinta normal-case outline-none focus:border-azul focus:ring-2 focus:ring-azul/25"
          >
            {g.opcoes.map((o) => (
              <option key={o.href} value={o.href}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
