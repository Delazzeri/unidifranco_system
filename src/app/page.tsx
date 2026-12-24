import Link from "next/link";
import Image from "next/image";
import logoBranco from "../../public/marca/logo-branco.png";

// Página pública de apresentação (exigida pelo Google como página inicial do app).
// Usuário logado é redirecionado pelo proxy para /alunos.

const RECURSOS = [
  {
    titulo: "Cadastro e ficha",
    texto: "Dados do aluno, cursos contratados, contrato e financeiro organizados numa ficha única, pronta para imprimir.",
    icone: "M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 12h6M9 16h4",
  },
  {
    titulo: "Acompanhamento",
    texto: "Documentos pendentes, prazos e liberação de acesso em uma lista do que precisa de ação.",
    icone: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
  },
  {
    titulo: "Documentos seguros",
    texto: "Arquivos guardados no Google Drive da própria escola, com acesso só para a equipe.",
    icone: "M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z",
  },
];

function Etapa({ rotulo, estado }: { rotulo: string; estado: "feito" | "atual" | "futuro" }) {
  return (
    <span className="flex flex-1 flex-col items-center gap-1.5 text-center text-xs font-semibold">
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] ${
          estado === "feito" ? "bg-sucesso text-white" : estado === "atual" ? "bg-azul text-white ring-4 ring-azul-claro" : "bg-fundo text-suave"
        }`}
      >
        {estado === "feito" ? "✓" : ""}
      </span>
      <span className={estado === "futuro" ? "text-suave" : "text-tinta"}>{rotulo}</span>
    </span>
  );
}

export default function Inicio() {
  return (
    <div className="flex min-h-screen flex-col bg-fundo">
      <header className="fundo-marca relative overflow-hidden text-white">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <Image src={logoBranco} alt="UniDiFranco" className="h-auto w-40" priority />
          <Link
            href="/login"
            className="rounded-xl bg-white px-5 py-2.5 font-semibold text-marinho transition hover:bg-[#e3edfb]"
          >
            Entrar
          </Link>
        </nav>

        <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 pt-10 pb-24 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-32">
          <div className="flex flex-col gap-6">
            <span className="w-fit rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-[#bfe3f7] ring-1 ring-white/15">
              EJA · Supletivo · Pós EAD
            </span>
            <h1 className="font-titulo text-4xl leading-[1.1] font-semibold sm:text-5xl lg:text-6xl">
              Gestão de alunos da <span className="text-[#7cc8f0]">UniDiFranco</span>
            </h1>
            <p className="max-w-xl text-lg text-[#c9d3f5]">
              Sistema interno da escola para cadastro, acompanhamento e conclusão dos alunos. Uso
              exclusivo da equipe: não há cadastro público, e cada acesso é liberado pela direção.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/login"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-marinho shadow-[0_12px_30px_-12px_rgb(0_0_0/0.5)] transition hover:bg-[#e3edfb]"
              >
                Entrar no sistema
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <Link href="/privacidade" className="font-semibold text-[#c9d3f5] underline-offset-4 hover:text-white hover:underline">
                Política de Privacidade
              </Link>
            </div>
          </div>

          {/* Prévia ilustrativa da ficha (decorativa) */}
          <div aria-hidden="true" className="relative hidden lg:block">
            <div className="absolute -top-6 -left-6 h-full w-full rounded-3xl bg-white/10 ring-1 ring-white/15" />
            <div className="relative flex flex-col gap-5 rounded-3xl bg-white p-6 text-tinta shadow-[0_30px_80px_-30px_rgb(0_0_0/0.6)]">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-marinho font-titulo text-xl font-semibold text-white">AE</span>
                <div className="flex-1">
                  <b className="block text-lg">Aluno Exemplo</b>
                  <span className="text-sm text-suave">Ensino Médio · EJA</span>
                </div>
                <span className="rounded-md bg-azul-claro px-2.5 py-1 text-sm font-semibold text-[#005a8e]">Em curso</span>
              </div>
              <div className="flex rounded-2xl bg-fundo/60 px-2 py-4">
                <Etapa rotulo="Matrícula" estado="feito" />
                <Etapa rotulo="Login" estado="feito" />
                <Etapa rotulo="Em curso" estado="atual" />
                <Etapa rotulo="Concluído" estado="futuro" />
                <Etapa rotulo="Certificado" estado="futuro" />
              </div>
              <ul className="flex flex-col gap-2.5 text-[15px]">
                {[
                  ["RG e CPF", true],
                  ["Comprovante de residência", true],
                  ["Histórico escolar", false],
                ].map(([nome, ok]) => (
                  <li key={String(nome)} className="flex items-center justify-between rounded-xl border border-borda px-4 py-2.5">
                    {nome}
                    <span className={`text-sm font-semibold ${ok ? "text-sucesso" : "text-alerta"}`}>{ok ? "Entregue" : "Pendente"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <svg aria-hidden="true" viewBox="0 0 200 130" className="pointer-events-none absolute -bottom-16 -left-20 w-[460px] text-white opacity-[0.05]">
          <path fill="currentColor" d="M100 0 200 30 100 60 0 30zM35 48v34c19 11 42 17 65 17s46-6 65-17V48l-65 20zM182 36v44h6V34z" />
        </svg>
      </header>

      <main className="mx-auto -mt-12 grid w-full max-w-6xl gap-5 px-6 pb-16 md:grid-cols-3">
        {RECURSOS.map((r) => (
          <section key={r.titulo} className="relative flex flex-col gap-3 rounded-3xl bg-white p-7 shadow-[0_20px_50px_-25px_rgb(0_23_128/0.3)] ring-1 ring-borda">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-azul-claro text-azul">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d={r.icone} />
              </svg>
            </span>
            <h2 className="font-titulo text-xl font-semibold text-marinho">{r.titulo}</h2>
            <p className="text-suave">{r.texto}</p>
          </section>
        ))}
      </main>

      <footer className="mt-auto border-t border-borda bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-sm text-suave">
          <span>© UniDiFranco</span>
          <span className="flex gap-5">
            <Link href="/privacidade" className="hover:text-marinho hover:underline">
              Política de Privacidade
            </Link>
            <a href="mailto:unidifranco@gmail.com" className="hover:text-marinho hover:underline">
              unidifranco@gmail.com
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
