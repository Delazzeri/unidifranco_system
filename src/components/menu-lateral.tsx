"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const ITENS = [
  {
    href: "/alunos",
    rotulo: "Alunos",
    icone: "M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-4-5.5",
  },
  {
    href: "/acompanhamento",
    rotulo: "Acompanhar",
    icone: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
  },
  {
    href: "/dashboard",
    rotulo: "Dashboard",
    icone: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  },
  {
    href: "/configuracoes",
    rotulo: "Ajustes",
    // Engrenagem (desenho do Lucide, licença ISC)
    icone: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  },
] as const;

// Computador: trilho só com ícones que se expande por cima da página (ícone + nome) e recolhe de novo.
// Celular: barra inferior com ícone e nome.
export function MenuLateral() {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 print:hidden md:relative md:inset-auto md:w-[4.5rem] md:shrink-0">
      {aberto && (
        <div aria-hidden="true" onClick={() => setAberto(false)} className="fixed inset-0 z-30 hidden bg-marinho/25 md:block" />
      )}
      <nav
        aria-label="Seções"
        className={`flex h-17 items-center justify-around bg-marinho md:absolute md:inset-y-0 md:left-0 md:z-40 md:h-auto md:flex-col md:items-stretch md:justify-start md:gap-1 md:overflow-hidden md:p-3 md:transition-[width] md:duration-200 ${
          aberto ? "md:w-60 md:shadow-2xl" : "md:w-[4.5rem]"
        }`}
      >
        <button
          type="button"
          onClick={() => setAberto((a) => !a)}
          aria-expanded={aberto}
          aria-label={aberto ? "Recolher menu" : "Expandir menu"}
          title={aberto ? "Recolher menu" : "Expandir menu"}
          className="mb-2 hidden h-11 shrink-0 items-center gap-3 rounded-xl px-[13px] text-[#afc0f0] hover:bg-white/10 hover:text-white md:flex"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5.5 w-5.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M9 3v18" />
            <path d={aberto ? "m16 15-3-3 3-3" : "m14 9 3 3-3 3"} />
          </svg>
          <span className={`whitespace-nowrap text-[15px] font-semibold ${aberto ? "" : "sr-only"}`}>Recolher</span>
        </button>
        {ITENS.map(({ href, rotulo, icone }) => {
          const ativo = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setAberto(false)}
              aria-current={ativo ? "page" : undefined}
              title={aberto ? undefined : rotulo}
              className={`flex w-18 flex-col items-center gap-1 rounded-xl py-2 text-xs font-semibold md:h-11 md:w-auto md:shrink-0 md:flex-row md:gap-3 md:px-[13px] md:py-0 md:text-[15px] ${
                ativo ? "bg-azul text-white" : "text-[#afc0f0] hover:bg-white/10 hover:text-white"
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5.5 w-5.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={icone} />
              </svg>
              <span className={`whitespace-nowrap ${aberto ? "" : "md:sr-only"}`}>{rotulo}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
