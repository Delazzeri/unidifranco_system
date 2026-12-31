import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { obterPerfil } from "@/lib/auth/sessao";
import { AbasDoGrupo, MenuLateral } from "@/components/menu-lateral";
import { BotaoSair } from "@/components/botao-sair";
import { Notificacoes } from "@/components/notificacoes";
import { BotaoAjuda, Tour } from "@/components/tour/tour";
import { AvisosNaTela } from "@/components/avisos-tela";
import { EnviosEmSegundoPlano } from "@/components/envios-fundo";
import { WhatsAppAndroid } from "@/components/whatsapp-android";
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
      <header className="sticky top-0 z-30 flex print:hidden h-16 md:static shrink-0 items-center justify-between gap-4 border-b border-borda bg-white px-4 md:px-5">
        <Link href="/alunos" aria-label="UniDiFranco: ir para Alunos" className="shrink-0 rounded-lg">
          <Image
            src={logoAzul}
            alt="UniDiFranco"
            className="h-8 w-auto md:h-9"
            priority
          />
        </Link>
        <div className="flex items-center gap-3">
          <BotaoAjuda />
          <Suspense fallback={null}>
            <Notificacoes />
          </Suspense>
          <div className="hidden text-right leading-tight sm:block md:hidden">
            <p className="font-semibold">{perfil.nome}</p>
            <BotaoSair />
          </div>
          <Link href="/perfil" aria-label="Meu perfil" className="rounded-full md:hidden">
            <Avatar nome={perfil.nome} foto={perfil.foto} />
          </Link>
          <BotaoSair className="sm:hidden" />
        </div>
      </header>
      <div className="flex flex-1 md:min-h-0 print:block">
        <MenuLateral nome={perfil.nome} foto={perfil.foto} />
        <main className="relative min-w-0 flex-1 p-4 pb-40 md:overflow-y-auto md:p-6 print:overflow-visible print:p-0">
          <AbasDoGrupo />
          {children}
        </main>
        <AvisosNaTela />
        <EnviosEmSegundoPlano />
        <WhatsAppAndroid />
      </div>
      <Tour nome={perfil.nome} primeiraVez={!perfil.tour_visto_em} />
    </div>
  );
}
