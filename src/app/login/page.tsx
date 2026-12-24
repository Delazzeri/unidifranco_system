import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { BotaoGoogle } from "./botao-google";
import { AvisoErro } from "./aviso-erro";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Unidifranco</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">
          Acesso restrito à equipe da escola.
        </p>
        <Suspense fallback={null}>
          <AvisoErro />
        </Suspense>
        <BotaoGoogle />
        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          ou com e-mail e senha
          <span className="h-px flex-1 bg-slate-200" />
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
