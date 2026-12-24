"use client";

import { useSearchParams } from "next/navigation";

export function AvisoErro() {
  const erro = useSearchParams().get("erro");
  if (erro !== "google") return null;

  return (
    <p
      role="alert"
      className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800"
    >
      Esta conta Google não tem acesso ao sistema. Use um e-mail liberado pela
      escola.
    </p>
  );
}
