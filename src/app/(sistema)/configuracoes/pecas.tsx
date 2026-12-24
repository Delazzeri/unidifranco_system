"use client";

import { tituloPainel } from "@/components/estilos";

// Peças comuns dos cards de Configurações. Ícones no estilo do Lucide (licença ISC).
export const ICONE = {
  mais: "M12 5v14M5 12h14",
  lapis: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",
  desativar: "M12 2v10M18.36 6.64a9 9 0 1 1-12.73 0",
  reativar: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5",
  ok: "M20 6 9 17l-5-5",
  fechar: "M18 6 6 18M6 6l12 12",
};

export function BotaoIcone({
  rotulo,
  icone,
  onClick,
  perigo,
  destaque,
  disabled,
}: {
  rotulo: string;
  icone: string;
  onClick?: () => void;
  perigo?: boolean;
  destaque?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={rotulo}
      aria-label={rotulo}
      className={`flex shrink-0 items-center justify-center rounded-lg disabled:opacity-40 ${
        destaque
          ? "h-9 w-9 border border-[#cfd7e4] text-marinho hover:border-marinho hover:bg-marinho hover:text-white"
          : `h-8 w-8 text-suave ${perigo ? "hover:bg-perigo-claro hover:text-perigo" : "hover:bg-azul-claro hover:text-azul"}`
      }`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className={destaque ? "h-5 w-5" : "h-4 w-4"} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={icone} />
      </svg>
    </button>
  );
}

// Ícones de ação de uma linha: aparecem ao passar o mouse (sempre visíveis em tela de toque).
export const acoesNoHover =
  "flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100";

export function CabecalhoCard({
  titulo,
  descricao,
  rotuloNovo,
  aoAdicionar,
}: {
  titulo: string;
  descricao: React.ReactNode;
  rotuloNovo?: string;
  aoAdicionar?: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className={tituloPainel}>{titulo}</h2>
        <p className="text-suave">{descricao}</p>
      </div>
      {aoAdicionar && rotuloNovo && <BotaoIcone rotulo={rotuloNovo} icone={ICONE.mais} onClick={aoAdicionar} destaque />}
    </div>
  );
}
