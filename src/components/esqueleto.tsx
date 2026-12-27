// Blocos cinza no formato da página enquanto ela carrega (no lugar de "Carregando…").
const bloco = "animate-pulse rounded-lg bg-[#dfe5ef]";

function Linhas({ n }: { n: number }) {
  return (
    <div className="flex flex-col divide-y divide-[#eef1f6]">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-4">
          <span className={`${bloco} h-4 w-12`} />
          <span className={`${bloco} h-4 flex-1`} style={{ maxWidth: `${55 - (i % 3) * 12}%` }} />
          <span className={`${bloco} ml-auto h-6 w-20 rounded-md`} />
        </div>
      ))}
    </div>
  );
}

/** Lista (Alunos, Acompanhamento, Registros...): título, cartão de resumo e linhas. */
export function EsqueletoLista({ resumo = true }: { resumo?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-4">
      <span className={`${bloco} h-8 w-48`} />
      {resumo && (
        <div className="grid grid-cols-2 gap-4 rounded-2xl bg-white p-5 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <span key={i} className="flex items-center gap-3">
              <span className={`${bloco} h-11 w-11 rounded-xl`} />
              <span className={`${bloco} h-4 flex-1`} />
            </span>
          ))}
        </div>
      )}
      <div className="rounded-2xl bg-white px-5 py-2">
        <Linhas n={6} />
      </div>
    </div>
  );
}

/** Ficha do aluno: cabeçalho com avatar e painéis. */
export function EsqueletoFicha() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-4">
      <div className="flex items-center gap-4 rounded-2xl bg-white p-5">
        <span className={`${bloco} h-16 w-16 shrink-0 rounded-full`} />
        <span className="flex flex-1 flex-col gap-2">
          <span className={`${bloco} h-6 w-2/3 max-w-80`} />
          <span className={`${bloco} h-4 w-1/2 max-w-56`} />
        </span>
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className={`${bloco} h-9 w-24 rounded-full`} />
        ))}
      </div>
      <div className="rounded-2xl bg-white px-5 py-2">
        <Linhas n={5} />
      </div>
    </div>
  );
}

/** Painéis em grade (Dashboard, Configurações). */
export function EsqueletoPaineis({ n = 4 }: { n?: number }) {
  return (
    <div aria-busy="true" aria-label="Carregando" className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl bg-white p-5">
          <span className={`${bloco} h-5 w-40`} />
          <span className={`${bloco} h-32 w-full`} />
        </div>
      ))}
    </div>
  );
}

/** Formulário (cadastro, edição, perfil). */
export function EsqueletoFormulario() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="flex flex-col gap-4 rounded-2xl bg-white p-5">
      <span className={`${bloco} h-6 w-48`} />
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="flex flex-col gap-2">
            <span className={`${bloco} h-3.5 w-24`} />
            <span className={`${bloco} h-11 w-full`} />
          </span>
        ))}
      </div>
    </div>
  );
}
