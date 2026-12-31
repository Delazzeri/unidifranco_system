// Balão ao passar o mouse (ou focar com o teclado). Fica alinhado à direita do ícone e só existe
// na tela enquanto aparece, para não criar rolagem lateral.
export function Dica({ texto, children, lado = "direita", abaixo = false }: { texto: string; children: React.ReactNode; lado?: "direita" | "centro" | "esquerda"; /** Para ícones no topo da página, onde o balão acima seria cortado. */ abaixo?: boolean }) {
  return (
    <span className="group/dica relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none absolute z-30 hidden rounded-md bg-tinta px-2 py-1 text-xs font-semibold whitespace-nowrap text-white shadow group-focus-within/dica:block group-hover/dica:block ${abaixo ? "top-full mt-1.5" : "bottom-full mb-1.5"} ${
          lado === "direita" ? "right-0" : lado === "esquerda" ? "left-0" : "left-1/2 -translate-x-1/2"
        }`}
      >
        {texto}
      </span>
    </span>
  );
}

export const ICONES = {
  olho: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  enviar: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12",
  certo: "M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3",
  pdf: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 14h8M8 18h5",
  atualizar: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6",
  camera: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  lapis: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z",
  matricular: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 11l2 2 4-4",
  desistir: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 8l5 5M22 8l-5 5",
  reabrir: "M3 12a9 9 0 1 0 2.64-6.36M3 3v6h6",
  lixeira: "M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6",
};

export function Icone({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

/** Classe dos botões de ícone das listas (olho, enviar). */
export const botaoIconeLista =
  "flex h-9 w-9 items-center justify-center rounded-full text-azul hover:bg-azul-claro focus-visible:outline-2 focus-visible:outline-azul disabled:text-suave";
