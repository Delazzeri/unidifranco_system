"use client";

import Link from "next/link";
import { contemPalavras } from "@/lib/busca";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { useMemo, useState } from "react";
import { FUSO, formatarData, formatarDataHora } from "@/lib/formatos";
import { ANIVERSARIO_DIAS_ABERTO, LISTA_TIPOS_AVISO, TIPOS_AVISO, type TipoAviso } from "@/lib/notificacoes";

export type Linha = {
  chave: string;
  tipo: TipoAviso;
  alunoId: string | null;
  aluno: string;
  detalhe: string;
  /** Dia em que a notificação começou ("aaaa-mm-dd"). */
  desde: string;
  /** Momento em que começou (ISO), quando se sabe; senão, null e fica no fim do dia. */
  hora: string | null;
  situacao: { feito: true; em: string; por: string; whatsapp: boolean } | { feito: false; dias: number; naoFeito?: boolean };
};

type FiltroSituacao = "" | "abertas" | "atrasadas" | "feitas" | "nao_feitas";

const POR_PAGINA = 100;

const filtro =
  "h-9 rounded-lg border border-[#cfd7e4] bg-white px-2 text-sm font-normal text-tinta outline-none focus:border-azul focus:ring-2 focus:ring-azul/25";

export function TabelaRegistros({ linhas }: { linhas: Linha[] }) {
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<TipoAviso | "">("");
  const [situacao, setSituacao] = useState<FiltroSituacao>("");
  const [limite, setLimite] = useState(POR_PAGINA);

  const filtradas = useMemo(() => {
    const termo = busca.trim();
    return linhas.filter((l) => {
      if (tipo && l.tipo !== tipo) return false;
      if (situacao === "feitas" && !l.situacao.feito) return false;
      const naoFeita = !l.situacao.feito && !!l.situacao.naoFeito;
      if (situacao === "nao_feitas" && !naoFeita) return false;
      if (situacao === "abertas" && (l.situacao.feito || naoFeita)) return false;
      if (situacao === "atrasadas" && (l.situacao.feito || naoFeita || l.situacao.dias === 0)) return false;
      return !termo || contemPalavras(l.aluno, termo);
    });
  }, [linhas, busca, tipo, situacao]);

  const mudar = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setLimite(POR_PAGINA);
  };

  return (
    <section className="overflow-hidden rounded-2xl bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-borda p-3">
        <label className="relative flex-1 basis-56">
          <span className="sr-only">Buscar aluno</span>
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-suave" fill="none" stroke="currentColor" strokeWidth={2}>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={busca}
            onChange={(e) => mudar(setBusca)(e.target.value)}
            placeholder="Buscar pelo nome do aluno"
            className={`${filtro} w-full pl-8`}
          />
        </label>
        <span className="ml-auto text-sm text-suave">
          {filtradas.length} {filtradas.length === 1 ? "notificação" : "notificações"}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table data-tour="tabela-registros" className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-fundo/60 text-xs font-semibold tracking-wide text-suave uppercase">
            <tr>
              <th className="w-28 px-3 py-2">Data</th>
              <th className="w-52 px-3 py-2">
                <span className="sr-only">Tipo</span>
                <select aria-label="Filtrar por tipo" value={tipo} onChange={(e) => mudar(setTipo)(e.target.value as TipoAviso | "")} className={`${filtro} w-full normal-case`}>
                  <option value="">Tipo: todos</option>
                  {LISTA_TIPOS_AVISO.map((t) => (
                    <option key={t} value={t}>
                      {TIPOS_AVISO[t].rotulo}
                    </option>
                  ))}
                </select>
              </th>
              <th className="px-3 py-2">Aluno</th>
              <th className="px-3 py-2">Detalhe</th>
              <th className="w-56 px-3 py-2">
                <span className="sr-only">Status</span>
                <select aria-label="Filtrar por status" value={situacao} onChange={(e) => mudar(setSituacao)(e.target.value as FiltroSituacao)} className={`${filtro} w-full normal-case`}>
                  <option value="">Status: todos</option>
                  <option value="abertas">Em aberto</option>
                  <option value="atrasadas">Atrasadas</option>
                  <option value="feitas">Feitas</option>
                  <option value="nao_feitas">Não feitas</option>
                </select>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef1f6]">
            {filtradas.slice(0, limite).map((l) => (
              <tr key={l.chave} className="hover:bg-fundo/50">
                <td className="px-3 py-2.5 whitespace-nowrap text-suave">
                  {formatarData(l.desde)}
                  {l.hora && <span className="block text-xs">{new Date(l.hora).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" })}</span>}
                </td>
                <td className="px-3 py-2.5">{TIPOS_AVISO[l.tipo].rotulo}</td>
                <td className="px-3 py-2.5">
                  {l.alunoId ? (
                    <Link href={`/alunos/${l.alunoId}`} className="font-semibold text-marinho hover:underline">
                      {l.aluno}
                    </Link>
                  ) : (
                    <span className="font-semibold">{l.aluno}</span>
                  )}
                </td>
                <td className="max-w-80 truncate px-3 py-2.5 text-suave" title={l.detalhe}>
                  {l.detalhe}
                </td>
                <td className="px-3 py-2.5">
                  <Status s={l.situacao} />
                </td>
              </tr>
            ))}
            {filtradas.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-10 text-center text-suave">
                  Nenhuma notificação{busca || tipo || situacao ? " com esses filtros" : ""}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {filtradas.length > limite && (
        <div className="border-t border-borda p-3 text-center">
          <button type="button" onClick={() => setLimite((n) => n + POR_PAGINA)} className="text-sm font-semibold text-azul hover:underline">
            Mostrar mais ({filtradas.length - limite} restantes)
          </button>
        </div>
      )}
    </section>
  );
}

function Status({ s }: { s: Linha["situacao"] }) {
  const chip = "inline-block rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap";
  if (s.feito) {
    return (
      <span className="flex flex-col gap-0.5" title={s.whatsapp ? "WhatsApp enviado" : undefined}>
        <span className="flex items-center gap-1.5">
          <span className={`${chip} w-fit bg-sucesso-claro text-sucesso`}>Feito</span>
          {s.whatsapp && <IconeWhatsApp className="h-5 w-5" />}
        </span>
        <span className="text-xs text-suave">
          {formatarDataHora(s.em)} · {s.por}
        </span>
      </span>
    );
  }
  if (s.naoFeito) {
    return (
      <span className="flex flex-col gap-0.5">
        <span className={`${chip} w-fit bg-[#e3e6ee] text-[#3b4566]`}>Não feito</span>
        <span className="text-xs text-suave">Encerrado após {ANIVERSARIO_DIAS_ABERTO} dias</span>
      </span>
    );
  }
  if (s.dias === 0) return <span className={`${chip} bg-azul-claro text-azul`}>Nova · hoje</span>;
  return (
    <span className={`${chip} bg-perigo-claro text-perigo`}>
      Atrasada há {s.dias} {s.dias === 1 ? "dia" : "dias"}
    </span>
  );
}
