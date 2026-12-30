import { BotaoAcao } from "../../acompanhamento/botao-acao";
import type { AcaoRapida } from "@/lib/acompanhamento";
import { STATUS_MATRICULA, formatarData, hojeISO, type StatusMatricula } from "@/lib/formatos";
import { selo } from "@/components/estilos";

// Caminho da matrícula: feito em verde (com a data), etapa atual em azul, o que falta em cinza.
// O botão da etapa atual resolve com a data de hoje, pelas mesmas regras do Acompanhamento.
// Computador: na horizontal. Celular: na vertical.

type Matricula = {
  id: string;
  status: StatusMatricula;
  data_inicio: string;
  liberacao_login: string | null;
  prazo_min_conclusao: string | null;
  prazo_max_conclusao: string | null;
  data_conclusao: string | null;
  certificado_solicitado_em: string | null;
  certificado_chegou_em: string | null;
  data_retirada_certificado: string | null;
  retirada_agendada?: string | null;
  prova_unica?: boolean;
  data_prova?: string | null;
};

type Etapa = { nome: string; data: string | null; acao?: AcaoRapida; dica?: string | null };

export function LinhaDoTempo({ m, curso, aluno }: { m: Matricula; curso: string; aluno: string }) {
  const hoje = hojeISO();
  const parado = m.status === "trancado" || m.status === "abandono" || m.status === "cancelado";
  const podeConcluir = !m.prazo_min_conclusao || m.prazo_min_conclusao <= hoje;
  const prazos = [
    m.prazo_min_conclusao && `mín. ${formatarData(m.prazo_min_conclusao)}`,
    m.prazo_max_conclusao && `máx. ${formatarData(m.prazo_max_conclusao)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const etapas: Etapa[] = [
    { nome: "Matrícula", data: m.data_inicio },
    // Prova única não tem login: a etapa é a prova (fica feita depois do dia marcado).
    m.prova_unica
      ? {
          nome: "Prova",
          data: m.data_prova && m.data_prova <= hoje ? m.data_prova : null,
          dica: m.data_prova ? (m.data_prova > hoje ? `Marcada para ${formatarData(m.data_prova)}` : null) : "Data da prova não informada",
        }
      : { nome: "Login liberado", data: m.liberacao_login, acao: "liberar_login" },
    { nome: "Concluiu", data: m.data_conclusao, acao: podeConcluir ? "concluir" : undefined, dica: prazos ? `Prazo ${prazos}` : null },
    { nome: "Certificado solicitado", data: m.certificado_solicitado_em, acao: "solicitado" },
    { nome: "Certificado chegou", data: m.certificado_chegou_em, acao: "chegou" },
    {
      nome: "Entregue",
      data: m.data_retirada_certificado,
      acao: "entregue",
      dica: !m.data_retirada_certificado && m.retirada_agendada ? `Agendada para ${formatarData(m.retirada_agendada)}` : null,
    },
  ];
  // Conclusão vale mesmo sem a data de login (cadastros antigos): a etapa atual é a primeira sem data
  // depois da última com data.
  let ultimaFeita = 0;
  etapas.forEach((e, i) => {
    if (e.data) ultimaFeita = i;
  });
  const atual = parado || ultimaFeita === etapas.length - 1 ? -1 : ultimaFeita + 1;

  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        {curso}
        <span className={`${selo} ${STATUS_MATRICULA[m.status].classe}`}>{STATUS_MATRICULA[m.status].rotulo}</span>
      </p>
      <ol className={`flex flex-col md:flex-row ${parado ? "opacity-60 grayscale" : ""}`}>
        {etapas.map((e, i) => {
          const feito = i <= ultimaFeita;
          const eAtual = i === atual;
          const ultima = i === etapas.length - 1;
          return (
            <li key={e.nome} className="relative flex gap-3 pb-5 last:pb-0 md:flex-1 md:flex-col md:items-center md:gap-1.5 md:pb-0 md:text-center">
              {/* Traço até a próxima etapa (vertical no celular, horizontal no computador) */}
              {!ultima && (
                <span
                  aria-hidden="true"
                  className={`absolute top-8 bottom-0 left-[15px] w-0.5 md:top-[15px] md:right-[calc(-50%+16px)] md:bottom-auto md:left-[calc(50%+16px)] md:h-0.5 md:w-auto ${
                    i < ultimaFeita ? "bg-sucesso" : "bg-[#dfe4ec]"
                  }`}
                />
              )}
              <span
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  feito ? "bg-sucesso text-white" : eAtual ? "bg-azul text-white ring-4 ring-azul-claro" : "border-2 border-[#dfe4ec] bg-white text-suave"
                }`}
              >
                {feito ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  i + 1
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 pt-1 text-sm md:items-center md:pt-0">
                <b className={feito || eAtual ? "text-tinta" : "font-semibold text-suave"}>{e.nome}</b>
                {e.data ? (
                  <span className="text-suave">{formatarData(e.data)}</span>
                ) : (
                  eAtual && e.dica && <span className="text-suave">{e.dica}</span>
                )}
                {eAtual && e.acao && !e.data && (
                  <span className="mt-1 flex md:justify-center">
                    <BotaoAcao matriculaId={m.id} acao={e.acao} aluno={aluno} />
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
