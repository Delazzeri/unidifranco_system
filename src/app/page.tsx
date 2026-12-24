import Link from "next/link";

// Página pública de apresentação (exigida pelo Google como página inicial do app).
// Usuário logado é redirecionado pelo proxy para /alunos.
export default function Inicio() {
  return (
    <main className="flex min-h-screen flex-col bg-slate-100">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
          Sistema interno
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-slate-900">
          UniDiFranco
        </h1>
        <p className="mt-4 text-slate-600">
          Sistema de gestão de alunos da UniDiFranco (EJA, supletivo e pós EAD).
          Uso exclusivo da equipe da escola para cadastro, acompanhamento e
          finalização de alunos, com os documentos guardados no Google Drive da
          própria escola.
        </p>
        <p className="mt-2 text-slate-600">
          Não há cadastro público: o acesso é liberado individualmente pela
          direção.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/login"
            className="rounded-md bg-slate-900 px-5 py-2 font-medium text-white hover:bg-slate-700"
          >
            Entrar
          </Link>
          <Link
            href="/privacidade"
            className="text-sm font-medium text-slate-700 underline underline-offset-4 hover:text-slate-900"
          >
            Política de Privacidade
          </Link>
        </div>
      </div>
      <footer className="border-t border-slate-200 px-6 py-4 text-center text-xs text-slate-500">
        UniDiFranco · Contato:{" "}
        <a href="mailto:unidifranco@gmail.com" className="underline">
          unidifranco@gmail.com
        </a>
      </footer>
    </main>
  );
}
