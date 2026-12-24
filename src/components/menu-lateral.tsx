"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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

// Trilho azul à esquerda no computador; barra inferior no celular.
export function MenuLateral() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Seções"
      className="fixed inset-x-0 bottom-0 z-20 flex print:hidden h-17 items-center justify-around bg-marinho md:static md:h-auto md:w-20 md:shrink-0 md:flex-col md:justify-start md:gap-2 md:py-4"
    >
      {ITENS.map(({ href, rotulo, icone }) => {
        const ativo = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={ativo ? "page" : undefined}
            className={`flex w-18 flex-col items-center gap-1 rounded-xl py-2 text-xs font-semibold ${
              ativo
                ? "bg-azul text-white"
                : "text-[#afc0f0] hover:bg-white/10 hover:text-white"
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5.5 w-5.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={icone} />
            </svg>
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
