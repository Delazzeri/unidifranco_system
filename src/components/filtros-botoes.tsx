import Link from "next/link";
import { FiltrosCelular, type GrupoFiltro } from "@/components/filtros-celular";

/** Computador: botões lado a lado, como no Dashboard. Celular: caixas de seleção. */
export function FiltrosBotoes({ grupos }: { grupos: GrupoFiltro[] }) {
  return (
    <>
      <div className="hidden flex-wrap items-center gap-2 lg:flex">
        {grupos.map((g) => (
          <nav key={g.rotulo} aria-label={g.rotulo} className="flex flex-wrap gap-1 rounded-xl bg-white p-1">
            {g.opcoes.map((o) => (
              <Link
                key={o.href}
                href={o.href}
                aria-current={o.href === g.atual ? "true" : undefined}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${o.href === g.atual ? "bg-marinho text-white" : "text-suave hover:bg-fundo hover:text-marinho"}`}
              >
                {o.rotulo}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <FiltrosCelular grupos={grupos} />
    </>
  );
}
