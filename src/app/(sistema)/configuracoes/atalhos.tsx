"use client";

import { useEffect, useRef, type ReactNode } from "react";

export type Atalho = { id: string; rotulo: string; icone: keyof typeof ICONES; conteudo: ReactNode };

// Ferramentas pouco usadas (registro, login com Google, teste do Drive) ficam atrás de ícones
// e abrem numa janela por cima da página.
export function Atalhos({ itens }: { itens: Atalho[] }) {
  const janelas = useRef(new Map<string, HTMLDialogElement>());

  // Volta do Google com erro de vínculo: abre a janela para a mensagem aparecer.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("erro") === "google") janelas.current.get("google")?.showModal();
  }, []);

  return (
    <>
      <div className="flex gap-1">
        {itens.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => janelas.current.get(i.id)?.showModal()}
            title={i.rotulo}
            aria-label={i.rotulo}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-suave hover:bg-white hover:text-marinho"
          >
            {ICONES[i.icone]}
          </button>
        ))}
      </div>
      {itens.map((i) => (
        <dialog
          key={i.id}
          ref={(el) => {
            if (el) janelas.current.set(i.id, el);
            else janelas.current.delete(i.id);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
          aria-label={i.rotulo}
          className="m-auto w-[min(42rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 backdrop:bg-marinho/40"
        >
          <div className="flex max-h-[80dvh] flex-col">
            <div className="flex items-center justify-end px-3 pt-3">
              <button
                type="button"
                onClick={() => janelas.current.get(i.id)?.close()}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-suave hover:bg-fundo hover:text-marinho"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="overflow-y-auto [&>section]:max-w-none [&>section]:pt-0">{i.conteudo}</div>
          </div>
        </dialog>
      ))}
    </>
  );
}

// Ícones Lucide (licença ISC).
const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", className: "h-5 w-5", "aria-hidden": true } as const;

const IconeRegistro = (
  <svg {...svg}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l4 2" />
  </svg>
);

const IconeLogin = (
  <svg {...svg}>
    <path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z" />
    <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
  </svg>
);

const IconeDrive = (
  <svg {...svg}>
    <path d="M12 13v8" />
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
    <path d="m8 17 4-4 4 4" />
  </svg>
);

const ICONES = { registro: IconeRegistro, login: IconeLogin, drive: IconeDrive };
