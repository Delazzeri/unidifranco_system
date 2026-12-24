import Link from "next/link";
import Image from "next/image";
import logoAzul from "../../public/marca/logo-azul.png";

// Página pública de apresentação (exigida pelo Google como página inicial do app).
// Usuário logado é redirecionado pelo proxy para /alunos.
export default function Inicio() {
  return (
    <main className="flex min-h-screen flex-col bg-fundo">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
        <Image src={logoAzul} alt="" className="mb-8 h-12 w-auto self-start" priority />
        <p className="text-sm font-medium uppercase tracking-wide text-suave">
          Sistema interno
        </p>
        <h1 className="mt-2 font-titulo text-3xl font-semibold text-marinho">
          UniDiFranco
        </h1>
        <p className="mt-4 text-suave">
          Sistema de gestão de alunos da UniDiFranco (EJA, supletivo e pós EAD).
          Uso exclusivo da equipe da escola para cadastro, acompanhamento e
          finalização de alunos, com os documentos guardados no Google Drive da
          própria escola.
        </p>
        <p className="mt-2 text-suave">
          Não há cadastro público: o acesso é liberado individualmente pela
          direção.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/login"
            className="rounded-lg bg-marinho px-5 py-2 font-medium text-white hover:bg-azul"
          >
            Entrar
          </Link>
          <Link
            href="/privacidade"
            className="text-sm font-medium text-suave underline underline-offset-4 hover:text-marinho"
          >
            Política de Privacidade
          </Link>
        </div>
      </div>
      <footer className="border-t border-borda px-6 py-4 text-center text-xs text-suave">
        UniDiFranco · Contato:{" "}
        <a href="mailto:unidifranco@gmail.com" className="underline">
          unidifranco@gmail.com
        </a>
      </footer>
    </main>
  );
}
