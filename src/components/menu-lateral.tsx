"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/alunos", rotulo: "Alunos" },
  { href: "/acompanhamento", rotulo: "Acompanhamento" },
  { href: "/dashboard", rotulo: "Dashboard" },
  { href: "/configuracoes", rotulo: "Configurações" },
] as const;

export function MenuLateral() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {ITENS.map(({ href, rotulo }) => {
        const ativo = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={ativo ? "page" : undefined}
            className={`rounded-md px-3 py-2 text-sm font-medium ${
              ativo
                ? "bg-slate-900 text-white"
                : "text-slate-700 hover:bg-slate-200"
            }`}
          >
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
