import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Image from "next/image";
import { LoginForm } from "./login-form";
import { BotaoGoogle } from "./botao-google";
import { AvisoErro } from "./aviso-erro";
import logoBranco from "../../../public/marca/logo-branco.png";

export const metadata: Metadata = { title: "Entrar" };

const DESTAQUES = [
  { titulo: "Ficha completa do aluno", texto: "Cadastro, cursos, contrato e histórico num só lugar.", icone: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 12h6M9 16h4" },
  { titulo: "Prazos e documentos sob controle", texto: "O acompanhamento mostra o que precisa de ação hoje.", icone: "M12 8v4l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" },
  { titulo: "Certificados do pedido à entrega", texto: "Cada etapa registrada, com data e responsável.", icone: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 13.9 7 22l5-3 5 3-1.2-8.1" },
];

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <section className="fundo-marca relative flex flex-col justify-between gap-10 overflow-hidden px-6 py-8 text-white sm:px-10 lg:w-[55%] lg:px-16 lg:py-12">
        <Image src={logoBranco} alt="UniDiFranco" className="h-auto w-44 lg:w-52" priority />

        <div className="hidden max-w-xl flex-col gap-10 lg:flex">
          <div className="flex flex-col gap-4">
            <span className="w-fit rounded-full bg-white/10 px-3 py-1 text-sm font-semibold tracking-wide text-[#bfe3f7] ring-1 ring-white/15">
              Sistema interno da equipe
            </span>
            <h1 className="font-titulo text-5xl leading-[1.1] font-semibold">
              Gestão de alunos,
              <br />
              <span className="text-[#7cc8f0]">do cadastro ao certificado.</span>
            </h1>
          </div>
          <ul className="flex flex-col gap-5">
            {DESTAQUES.map((d) => (
              <li key={d.titulo} className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d={d.icone} />
                  </svg>
                </span>
                <span>
                  <b className="block text-lg">{d.titulo}</b>
                  <span className="text-[#c9d3f5]">{d.texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="hidden text-sm text-[#9fb0e6] lg:block">
          © UniDiFranco ·{" "}
          <Link href="/privacidade" className="underline-offset-4 hover:text-white hover:underline">
            Política de Privacidade
          </Link>
        </p>

        {/* Chapéu de formatura grande, decorativo */}
        <svg aria-hidden="true" viewBox="0 0 200 130" className="pointer-events-none absolute -right-16 -bottom-10 w-[420px] text-white opacity-[0.06]">
          <path fill="currentColor" d="M100 0 200 30 100 60 0 30zM35 48v34c19 11 42 17 65 17s46-6 65-17V48l-65 20zM182 36v44h6V34z" />
        </svg>
      </section>

      <main className="flex flex-1 items-center justify-center bg-fundo px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-[0_24px_60px_-20px_rgb(0_23_128/0.25)] ring-1 ring-borda sm:p-10">
          <div className="mb-7">
            <h2 className="font-titulo text-3xl font-semibold text-marinho">Bem-vindo de volta</h2>
            <p className="mt-1 text-suave">Entre com a sua conta da equipe.</p>
          </div>
          <Suspense fallback={null}>
            <AvisoErro />
          </Suspense>
          <BotaoGoogle />
          <div className="my-6 flex items-center gap-3 text-sm text-suave">
            <span className="h-px flex-1 bg-borda" />
            ou com e-mail
            <span className="h-px flex-1 bg-borda" />
          </div>
          <LoginForm />
          <p className="mt-7 flex items-center justify-center gap-2 text-sm text-suave">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <rect x="4" y="11" width="16" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            Acesso restrito à equipe da escola
          </p>
        </div>
      </main>
    </div>
  );
}
