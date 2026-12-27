"use client";

import { useEffect, useRef, useState } from "react";

// Aviso curto ("✓ Salvo") que aparece embaixo da tela e some sozinho. Qualquer tela chama avisar(...).
const EVENTO = "unidifranco:aviso";

export function avisar(texto: string) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: texto }));
}

/** Para formulários com useActionState: avisa quando o estado novo vier com sucesso. */
export function useAvisoAoSalvar(estado: object, ok: unknown, texto: string) {
  const visto = useRef(estado);
  useEffect(() => {
    if (estado !== visto.current && ok) avisar(texto);
    visto.current = estado;
  }, [estado, ok, texto]);
}

export function AvisosNaTela() {
  const [avisos, setAvisos] = useState<{ id: number; texto: string }[]>([]);
  useEffect(() => {
    let n = 0;
    const ouvir = (e: Event) => {
      const id = ++n;
      setAvisos((a) => [...a.slice(-2), { id, texto: (e as CustomEvent<string>).detail }]);
      setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 3200);
    };
    window.addEventListener(EVENTO, ouvir);
    return () => window.removeEventListener(EVENTO, ouvir);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-50 flex flex-col items-center gap-2 px-4 md:bottom-6 print:hidden"
    >
      {avisos.map((a) => (
        <span
          key={a.id}
          className="flex animate-[aviso-entra_180ms_ease-out] items-center gap-2 rounded-full bg-tinta px-4 py-2.5 text-[15px] font-semibold text-white shadow-lg"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-[#7ee2a8]" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
          {a.texto}
        </span>
      ))}
    </div>
  );
}
