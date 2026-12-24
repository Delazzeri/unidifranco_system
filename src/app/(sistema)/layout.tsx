import { Suspense } from "react";
import { obterPerfil } from "@/lib/auth/sessao";
import { MenuLateral } from "@/components/menu-lateral";
import { BotaoSair } from "@/components/botao-sair";

export default function SistemaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <p className="p-8 text-sm text-slate-500">Carregando…</p>
      }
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
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">
            Acesso aguardando liberação
          </h1>
          <p className="mb-6 mt-2 text-sm text-slate-500">
            Sua conta ainda não foi liberada por um administrador.
          </p>
          <BotaoSair />
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-60 shrink-0 flex-col justify-between border-r border-slate-200 bg-slate-100 p-4">
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-lg font-semibold text-slate-900">Unidifranco</p>
            <p className="truncate text-xs text-slate-500">{perfil.nome}</p>
          </div>
          <MenuLateral />
        </div>
        <BotaoSair />
      </aside>
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
