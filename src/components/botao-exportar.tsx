import { Dica, Icone } from "@/components/dica";

// Ícone discreto que baixa a lista da tela (com os filtros aplicados) em planilha do Excel.
export function BotaoExportar({ href }: { href: string }) {
  return (
    <Dica texto="Exportar para Excel">
      <a
        href={href}
        download
        aria-label="Exportar a lista para Excel"
        className="flex h-9 w-9 items-center justify-center rounded-full text-suave hover:bg-white hover:text-azul focus-visible:outline-2 focus-visible:outline-azul"
      >
        <Icone d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" className="h-[18px] w-[18px]" />
      </a>
    </Dica>
  );
}
