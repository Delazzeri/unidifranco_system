import { Suspense } from "react";
import { tituloPagina } from "@/components/estilos";
import { FiltroFinanceiro, FiltroFinanceiroAtual } from "./filtro";

// Uma tela só no menu: Mensal (visão geral), Recebimentos e Despesas trocam pelo filtro do topo; a engrenagem abre os ajustes.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className={tituloPagina}>Financeiro</h1>
        <Suspense fallback={<FiltroFinanceiro />}>
          <FiltroFinanceiroAtual />
        </Suspense>
      </div>
      {children}
    </div>
  );
}
