import { Suspense } from "react";
import Image from "next/image";
import { obterPerfil } from "@/lib/auth/sessao";
import { MenuLateral } from "@/components/menu-lateral";
import { BotaoSair } from "@/components/botao-sair";
import { Notificacoes } from "@/components/notificacoes";
import logoAzul from "../../../public/marca/logo-azul.png";

export default function SistemaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={<p className="p-8 text-sm text-suave">Carregando…</p>}
    >
      <AreaProtegida>{children}</AreaProtegida>
    </Suspense>
  );
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

// Lê a sessão no servidor a cada requisição. Usuário inativo não vê o
// sistema; de todo modo, o RLS bloqueia os dados para ele.
async function AreaProtegida({ children }: { children: React.ReactNode }) {
  const perfil = await obterPerfil();

  if (!perfil.ativo) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center">
          <Image
            src={logoAzul}
            alt="UniDiFranco"
            className="mx-auto mb-6 h-9 w-auto"
            priority
          />
          <h1 className="font-titulo text-lg font-semibold text-marinho">
            Acesso aguardando liberação
          </h1>
          <p className="mb-6 mt-2 text-suave">
            Sua conta ainda não foi liberada por um administrador.
          </p>
          <BotaoSair />
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:overflow-hidden print:block print:h-auto print:overflow-visible">
      <header className="z-10 flex print:hidden h-16 shrink-0 items-center justify-between gap-4 border-b border-borda bg-white px-4 md:px-5">
        <Image
          src={logoAzul}
          alt="UniDiFranco"
          className="h-8 w-auto shrink-0 md:h-9"
          priority
        />
        <div className="flex items-center gap-3">
          <Suspense fallback={null}>
            <Notificacoes />
          </Suspense>
          <div className="hidden text-right leading-tight sm:block md:hidden">
            <p className="font-semibold">{perfil.nome}</p>
            <BotaoSair />
          </div>
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-marinho font-bold text-white md:hidden"
          >
            {iniciais(perfil.nome)}
          </span>
          <BotaoSair className="sm:hidden" />
        </div>
      </header>
      <div className="flex flex-1 md:min-h-0 print:block">
        <MenuLateral nome={perfil.nome} />
        <main className="relative min-w-0 flex-1 p-4 pb-24 md:overflow-y-auto md:p-6 print:overflow-visible print:p-0">{children}</main>
      </div>
    </div>
  );
}
