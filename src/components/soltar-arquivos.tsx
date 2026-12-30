"use client";

import { createElement, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";

// Arrastar e soltar arquivos do computador: a área fica com borda azul tracejada enquanto o arquivo passa por cima.
// Só reage a arquivos (texto ou link arrastado não faz nada).

const temArquivo = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

export function useSoltar(aoSoltar: (arquivos: File[]) => void, ativo = true) {
  // Arquivo solto fora da área certa: o navegador abriria o arquivo na aba e a tela (cadastro pela metade) se perderia.
  useEffect(() => {
    if (!ativo) return;
    const barrar = (e: globalThis.DragEvent) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", barrar);
    window.addEventListener("drop", barrar);
    return () => {
      window.removeEventListener("dragover", barrar);
      window.removeEventListener("drop", barrar);
    };
  }, [ativo]);
  const [arrastando, setArrastando] = useState(false);
  // Contador: entrar num filho dispara dragleave no pai; só apaga a borda quando sai de tudo.
  const dentro = useRef(0);

  const props = ativo
    ? {
        onDragEnter: (e: DragEvent) => {
          if (!temArquivo(e)) return;
          e.preventDefault();
          dentro.current++;
          setArrastando(true);
        },
        onDragOver: (e: DragEvent) => {
          if (!temArquivo(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        },
        onDragLeave: (e: DragEvent) => {
          if (!temArquivo(e)) return;
          dentro.current = Math.max(0, dentro.current - 1);
          if (dentro.current === 0) setArrastando(false);
        },
        onDrop: (e: DragEvent) => {
          if (!temArquivo(e)) return;
          e.preventDefault();
          e.stopPropagation();
          dentro.current = 0;
          setArrastando(false);
          const lista = Array.from(e.dataTransfer.files);
          if (lista.length) aoSoltar(lista);
        },
      }
    : {};

  return { props, arrastando: ativo && arrastando };
}

/** Elemento (li ou div) que aceita arquivos soltos, com um rótulo por cima enquanto se arrasta. */
export function Soltar({
  as = "div",
  aoSoltar,
  ativo = true,
  texto = "Solte aqui para anexar",
  className = "",
  children,
  ...resto
}: {
  as?: "div" | "li";
  aoSoltar: (arquivos: File[]) => void;
  ativo?: boolean;
  texto?: string;
  className?: string;
  children: ReactNode;
  tabIndex?: number;
}) {
  const { props, arrastando } = useSoltar(aoSoltar, ativo);
  return createElement(
    as,
    {
      ...resto,
      ...props,
      className: `${className} relative ${arrastando ? "rounded-lg outline-2 outline-dashed outline-azul bg-azul-claro/60" : ""}`,
    },
    children,
    arrastando ? <AvisoSoltar key="soltar" texto={texto} /> : null,
  );
}

export function AvisoSoltar({ texto }: { texto: string }) {
  return (
    <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-white/85 text-center font-semibold text-azul">
      {texto}
    </span>
  );
}
