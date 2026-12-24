"use client";

import { useState } from "react";

// Campo de senha com botão de olho para mostrar/ocultar.
export function CampoSenha({
  className,
  antes,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { className: string; antes?: React.ReactNode }) {
  const [ver, setVer] = useState(false);
  return (
    <span className="relative block">
      {antes}
      <input {...props} type={ver ? "text" : "password"} className={`${className} pr-12!`} />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={ver}
        className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-suave hover:bg-fundo hover:text-marinho"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {ver ? (
            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.4 10.4 0 0 1 12 5c6 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
          ) : (
            <>
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
    </span>
  );
}
