"use client";

import { useEffect, useRef, useState } from "react";
import { tituloPainel } from "@/components/estilos";

// Peças comuns dos cards de Configurações. Ícones no estilo do Lucide (licença ISC).
export const ICONE = {
  mais: "M12 5v14M5 12h14",
  lapis: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",
  lixeira: "M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6",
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

// Ícones de ação de uma linha. Computador: aparecem ao passar o mouse (sempre, em tablet de toque).
// Celular: escondidos; aparecem no modo de edição (lápis do card) ou segurando a linha.
export function classeAcoes(visivel: boolean) {
  return visivel
    ? "flex shrink-0 items-center"
    : "hidden shrink-0 items-center opacity-0 transition-opacity md:flex group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100";
}

export function ehCelular() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
}

/** Segurar a linha (toque longo) mostra as ações dela; tocar fora esconde. */
export function useSegurar<T extends HTMLElement>() {
  const [segurado, setSegurado] = useState(false);
  const linha = useRef<T>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acabouDeSegurar = useRef(false);

  useEffect(() => {
    if (!segurado) return;
    const fora = (e: PointerEvent) => linha.current && !linha.current.contains(e.target as Node) && setSegurado(false);
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [segurado]);

  const cancelar = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  return {
    segurado,
    soltar: () => setSegurado(false),
    /** true logo depois de um toque longo: o clique que vem junto deve ser ignorado. */
    ignorarClique: () => {
      const v = acabouDeSegurar.current;
      acabouDeSegurar.current = false;
      return v;
    },
    props: {
      ref: linha,
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === "mouse") return;
        cancelar();
        timer.current = setTimeout(() => {
          acabouDeSegurar.current = true;
          setSegurado(true);
          navigator.vibrate?.(15);
        }, 450);
      },
      onPointerUp: cancelar,
      onPointerLeave: cancelar,
      onPointerCancel: cancelar,
      onContextMenu: (e: React.MouseEvent) => {
        if (ehCelular()) e.preventDefault();
      },
    },
  };
}

export function CabecalhoCard({
  titulo,
  descricao,
  rotuloNovo,
  aoAdicionar,
  editando,
  aoEditar,
}: {
  titulo: string;
  descricao: React.ReactNode;
  rotuloNovo?: string;
  aoAdicionar?: () => void;
  /** Celular: lápis ao lado do "+" que liga e desliga o modo de edição do card. */
  editando?: boolean;
  aoEditar?: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className={`${tituloPainel} break-words`}>{titulo}</h2>
        <p className="break-words text-suave">{descricao}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {aoEditar && (
          <button
            type="button"
            onClick={aoEditar}
            aria-pressed={editando}
            aria-label={editando ? "Concluir edição" : "Editar itens"}
            className={`flex h-9 shrink-0 items-center justify-center rounded-lg border md:hidden ${
              editando ? "border-marinho bg-marinho px-3 text-sm font-semibold text-white" : "w-9 border-[#cfd7e4] text-marinho"
            }`}
          >
            {editando ? (
              "Concluir"
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d={ICONE.lapis} />
              </svg>
            )}
          </button>
        )}
        {aoAdicionar && rotuloNovo && <BotaoIcone rotulo={rotuloNovo} icone={ICONE.mais} onClick={aoAdicionar} destaque />}
      </div>
    </div>
  );
}
