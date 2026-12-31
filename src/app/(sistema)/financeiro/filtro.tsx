"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Dica, Icone } from "@/components/dica";
import { SISTEMA } from "@/components/menu-itens";

const TELAS = [
  { href: "/financeiro", rotulo: "Mensal" },
  { href: "/financeiro/recebimentos", rotulo: "Recebimentos" },
  { href: "/financeiro/despesas", rotulo: "Despesas" },
];
const AJUSTES = "/financeiro/ajustes";
const ENGRENAGEM = SISTEMA.find((i) => i.href === "/configuracoes")!.icone;

/** Lê o endereço: marca a tela aberta e leva o mês escolhido de uma para a outra. */
export function FiltroFinanceiroAtual() {
  return <FiltroFinanceiro atual={usePathname()} mes={useSearchParams().get("mes")} />;
}

export function FiltroFinanceiro({ atual, mes }: { atual?: string; mes?: string | null }) {
  const comMes = (href: string) => (mes ? `${href}?mes=${encodeURIComponent(mes)}` : href);
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <nav aria-label="Telas do financeiro" className="flex min-w-0 flex-1 gap-1 rounded-xl bg-white p-1">
        {TELAS.map((t) => (
          <Link
            key={t.href}
            href={comMes(t.href)}
            aria-current={t.href === atual ? "page" : undefined}
            className={`flex h-10 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold sm:px-4 ${
              t.href === atual ? "bg-marinho text-white" : "text-suave hover:bg-fundo hover:text-marinho"
            }`}
          >
            {t.rotulo}
          </Link>
        ))}
      </nav>
      <Dica texto="Ajustes do financeiro" abaixo>
        <Link
          href={comMes(AJUSTES)}
          aria-label="Ajustes do financeiro"
          aria-current={atual === AJUSTES ? "page" : undefined}
          className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${
            atual === AJUSTES ? "bg-marinho text-white" : "bg-white text-marinho hover:bg-azul-claro"
          }`}
        >
          <Icone d={ENGRENAGEM} />
        </Link>
      </Dica>
    </div>
  );
}
