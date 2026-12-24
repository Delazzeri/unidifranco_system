"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type Aviso = { chave: string; alunoId: string; nome: string; tipo: string; cor: string; detalhe: string };

// Sino do cabeçalho: contador do que precisa de ação e lista ao clicar.
export function Sino({ avisos, total }: { avisos: Aviso[]; total: number }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => caixa.current && !caixa.current.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-label={total ? `Notificações: ${total} para ver` : "Notificações: nada pendente"}
        title="Notificações"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border ${
          aberto ? "border-marinho bg-marinho text-white" : "border-borda text-marinho hover:bg-fundo"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {total > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-perigo px-1 text-[11px] font-bold text-white ring-2 ring-white">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>

      {aberto && (
        <div className="absolute right-0 top-12 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-borda bg-white shadow-[0_16px_40px_rgb(0_23_128/0.18)]">
          <div className="flex items-baseline justify-between border-b border-[#eef1f6] px-4 py-3">
            <h2 className="font-bold">Notificações</h2>
            {total > 0 && <span className="text-sm text-suave">{total} para ver</span>}
          </div>
          {avisos.length === 0 ? (
            <p className="px-4 py-6 text-center text-suave">Nada precisando de ação por enquanto.</p>
          ) : (
            <ul className="max-h-[60dvh] overflow-y-auto">
              {avisos.map((a) => (
                <li key={a.chave}>
                  <Link
                    href={`/alunos/${a.alunoId}`}
                    onClick={() => setAberto(false)}
                    className="flex flex-col gap-1 border-b border-[#eef1f6] px-4 py-3 hover:bg-fundo"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <b className="truncate">{a.nome}</b>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${a.cor}`}>{a.tipo}</span>
                    </span>
                    <span className="truncate text-sm text-suave">{a.detalhe}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/acompanhamento"
            onClick={() => setAberto(false)}
            className="px-4 py-3 text-center text-sm font-semibold text-azul hover:bg-fundo"
          >
            Ver todo o acompanhamento →
          </Link>
        </div>
      )}
    </div>
  );
}
