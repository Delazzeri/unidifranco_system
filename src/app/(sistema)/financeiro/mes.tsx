import Link from "next/link";
import { Icone } from "@/components/dica";
import { nomeDoMes, somarMeses } from "@/lib/financeiro";

const seta = "flex h-10 w-10 items-center justify-center rounded-full bg-white text-marinho hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-azul";

/** Mês anterior · nome do mês · próximo mês. `href` recebe "aaaa-mm". */
export function EscolherMes({ mes, href }: { mes: string; href: (mes: string) => string }) {
  return (
    <nav aria-label="Mês" className="flex items-center gap-2">
      <Link href={href(somarMeses(mes, -1))} aria-label="Mês anterior" className={seta}>
        <Icone d="M15 18l-6-6 6-6" />
      </Link>
      <b className="min-w-40 text-center font-titulo font-semibold text-marinho">{nomeDoMes(mes)}</b>
      <Link href={href(somarMeses(mes, 1))} aria-label="Próximo mês" className={seta}>
        <Icone d="M9 18l6-6-6-6" />
      </Link>
    </nav>
  );
}
