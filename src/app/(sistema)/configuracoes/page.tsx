import type { Metadata } from "next";
import { Suspense } from "react";
import { VincularGoogle } from "./vincular-google";
import { TesteDrive } from "./teste-drive";

export const metadata: Metadata = { title: "Configurações" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titulo text-2xl font-semibold text-marinho">Configurações</h1>
      <Suspense fallback={null}>
        <VincularGoogle />
      </Suspense>
      <TesteDrive />
    </div>
  );
}
