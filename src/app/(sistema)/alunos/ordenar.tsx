"use client";

import { useRouter } from "next/navigation";

// Caixa "Ordenar por" acima da lista: muda a ordem na hora (fica no endereço, junto dos filtros).
export function OrdenarLista({ atual, opcoes }: { atual: string; opcoes: { rotulo: string; href: string }[] }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm font-semibold text-suave">
      Ordenar por
      <select
        value={atual}
        onChange={(e) => router.push(e.target.value, { scroll: false })}
        className="h-10 max-w-[60vw] rounded-lg border border-[#cfd7e4] bg-white px-2 text-[15px] font-semibold text-tinta outline-none focus:border-azul focus:ring-2 focus:ring-azul/25"
      >
        {opcoes.map((o) => (
          <option key={o.href} value={o.href}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </label>
  );
}
