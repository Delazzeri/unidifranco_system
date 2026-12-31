"use client";

import { useEffect, useRef } from "react";

/** Janela por cima da página (Esc, "×" ou tocar fora fecham). */
export function Janela({ titulo, largura = "36rem", fechar, children }: { titulo: string; largura?: string; fechar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onClose={fechar}
      onMouseDown={(e) => e.target === ref.current && ref.current?.close()}
      style={{ width: `min(100% - 1.5rem, ${largura})` }}
      className="m-auto max-h-[92dvh] max-w-none overflow-y-auto rounded-2xl p-0 backdrop:bg-marinho/30"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 font-titulo text-lg font-semibold break-words text-marinho">{titulo}</h2>
          <button type="button" aria-label="Fechar" onClick={() => ref.current?.close()} className="-mt-1.5 -mr-2 flex size-10 shrink-0 items-center justify-center rounded-full text-2xl leading-none text-suave hover:bg-fundo">
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
