import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import { LoginForm } from "./login-form";
import { BotaoGoogle } from "./botao-google";
import { AvisoErro } from "./aviso-erro";
import logoBranco from "../../../public/marca/logo-branco.png";
import logoAzul from "../../../public/marca/logo-azul.png";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <section className="hidden flex-1 flex-col justify-between gap-10 bg-marinho p-14 text-white md:flex">
        <Image src={logoBranco} alt="UniDiFranco" className="h-auto w-56" priority />
        <div className="flex max-w-md flex-col gap-3">
          <h1 className="font-titulo text-4xl leading-tight font-semibold">
            Gestão de alunos da UniDiFranco
          </h1>
          <p className="text-lg text-[#c9d3f5]">
            Matrículas, documentos e certificados em um só lugar. Acesso restrito
            à equipe da escola.
          </p>
        </div>
      </section>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-2xl bg-white p-8">
          <Image
            src={logoAzul}
            alt="UniDiFranco"
            className="mb-6 h-9 w-auto md:hidden"
            priority
          />
          <h2 className="mb-5 font-titulo text-2xl font-semibold text-marinho">
            Entrar
          </h2>
          <Suspense fallback={null}>
            <AvisoErro />
          </Suspense>
          <BotaoGoogle />
          <div className="my-5 flex items-center gap-3 text-sm text-suave">
            <span className="h-px flex-1 bg-borda" />
            ou com e-mail e senha
            <span className="h-px flex-1 bg-borda" />
          </div>
          <LoginForm />
        </div>
      </main>
    </div>
  );
}
