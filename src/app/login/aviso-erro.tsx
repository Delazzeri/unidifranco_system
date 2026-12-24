"use client";

import { useSearchParams } from "next/navigation";

export function AvisoErro() {
  const erro = useSearchParams().get("erro");
  if (erro !== "google") return null;

  return (
    <p
      role="alert"
      className="mb-4 rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo"
    >
      Esta conta Google não tem acesso ao sistema. Use um e-mail liberado pela
      escola.
    </p>
  );
}
