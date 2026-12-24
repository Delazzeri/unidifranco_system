import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import Image from "next/image";
import { LoginForm } from "./login-form";
import { BotaoGoogle } from "./botao-google";
import { AvisoErro } from "./aviso-erro";
import logoBranco from "../../../public/marca/logo-branco.png";
import fundoLogin from "../../../public/marca/fundo-login.jpg";

export const metadata: Metadata = { title: "Entrar" };

const DESTAQUES = [
  { titulo: "Ficha completa do aluno", texto: "Cadastro, cursos, contrato e histórico num só lugar." },
  { titulo: "Prazos e documentos sob controle", texto: "O acompanhamento mostra o que precisa de ação hoje." },
  { titulo: "Certificados do pedido à entrega", texto: "Cada etapa registrada, com data e responsável." },
];

export default function LoginPage() {
  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-marinho text-white">
      {/* Foto de formatura na tela toda, coberta por um degradê azul da marca */}
      <Image
        src={fundoLogin}
        alt=""
        fill
        priority
        placeholder="blur"
        sizes="100vw"
        className="-z-20 object-cover object-[60%_center]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(110deg,rgb(0_23_128/0.96)_0%,rgb(0_23_128/0.86)_45%,rgb(0_115_180/0.62)_100%)]"
      />
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-5 py-8 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:px-16 lg:py-12">
      <section className="flex flex-col justify-between gap-10 lg:self-stretch">
        <Image src={logoBranco} alt="UniDiFranco" sizes="208px" className="h-auto w-44 lg:w-52" priority />

        <div className="hidden max-w-xl flex-col gap-10 lg:flex">
          <div className="flex flex-col gap-4">
            <h1 className="font-titulo text-5xl leading-[1.1] font-semibold">
              Gestão de alunos,
              <br />
              <span className="text-[#7cc8f0]">do cadastro ao certificado.</span>
            </h1>
          </div>
          <ul className="flex flex-col gap-5">
            {DESTAQUES.map((d) => (
              <li key={d.titulo} className="border-l-2 border-[#7cc8f0] pl-4">
                <b className="block text-lg">{d.titulo}</b>
                <span className="text-[#d5ddf7]">{d.texto}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="hidden text-sm text-[#b9c6ee] lg:block">
          © UniDiFranco ·{" "}
          <Link href="/privacidade" className="underline-offset-4 hover:text-white hover:underline">
            Política de Privacidade
          </Link>
        </p>

      </section>

      <main className="flex w-full justify-center lg:w-auto">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-tinta shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] sm:p-10">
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

      <p className="text-center text-sm text-[#b9c6ee] lg:hidden">
        © UniDiFranco ·{" "}
        <Link href="/privacidade" className="underline underline-offset-4">
          Política de Privacidade
        </Link>
      </p>
      </div>
    </div>
  );
}
