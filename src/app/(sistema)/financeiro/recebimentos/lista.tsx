"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { avisar } from "@/components/avisos-tela";
import { CampoData } from "@/components/campo-data";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel } from "@/components/estilos";
import { FORMA_PAGAMENTO, formatarData, formatarMoeda, numeroMatricula } from "@/lib/formatos";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { mensagemBoleto, type Situacao } from "@/lib/financeiro";
import { linkWhatsApp } from "@/lib/notificacoes";
import { desfazerRecebida, marcarNaoPagas, marcarRecebidas, type Resultado } from "../actions";

export type Parcela = {
  id: string;
  alunoId: string;
  nome: string;
  matricula: number;
  numero: number;
  total: number;
  forma: keyof typeof FORMA_PAGAMENTO;
  valor: number;
  liquido: number;
  taxa: number | null;
  vencimento: string | null;
  pagoEm: string | null;
  telefone: string | null;
  noAsaas: boolean;
  link: string | null;
};

const VAZIO: Partial<Record<Situacao, string>> = {
  aberta: "Nada a receber neste mês.",
  atrasada: "Nenhuma parcela atrasada.",
  conferir: "Nenhum boleto antigo para conferir.",
  paga: "Nada recebido neste mês.",
  sem_data: "Todos os boletos têm vencimento.",
};

export function ListaRecebimentos({ parcelas, situacao, hoje }: { parcelas: Parcela[]; situacao: Situacao; hoje: string }) {
  const [escolhidas, setEscolhidas] = useState<Set<string>>(new Set());
  const [data, setData] = useState(hoje);
  const [ocupado, iniciar] = useTransition();
  // Boleto ligado ao Asaas recebe a baixa sozinho: não se marca à mão.
  const manuais = parcelas.filter((p) => !p.noAsaas);
  const marcavel = situacao !== "paga" && manuais.length > 0;
  // Só o que ainda está na tela (a lista muda depois de cada baixa).
  const marcadas = parcelas.filter((p) => escolhidas.has(p.id));
  const soma = (l: Parcela[]) => l.reduce((s, p) => s + p.valor, 0);

  function rodar(acao: () => Promise<Resultado>, ok: string) {
    iniciar(async () => {
      const r = await acao();
      if (r.erro) return avisar(r.erro);
      setEscolhidas(new Set());
      avisar(ok);
    });
  }
  function alternar(ids: string[], marcar: boolean) {
    setEscolhidas((antes) => {
      const novo = new Set(antes);
      for (const i of ids) if (marcar) novo.add(i); else novo.delete(i);
      return novo;
    });
  }

  if (parcelas.length === 0) return <p className={`${painel} text-suave`}>{VAZIO[situacao]}</p>;
  const ids = marcadas.map((p) => p.id);

  return (
    <section data-tour="lista-recebimentos" className={`${painel} flex flex-col gap-2`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {marcavel ? (
          <label className="flex items-center gap-3 font-semibold">
            <input
              type="checkbox"
              checked={marcadas.length === manuais.length}
              onChange={(e) => alternar(manuais.map((p) => p.id), e.target.checked)}
              className="h-5 w-5 accent-marinho"
            />
            Marcar todas
          </label>
        ) : (
          <span />
        )}
        <span className="text-suave">
          {parcelas.length} {parcelas.length === 1 ? "parcela" : "parcelas"} · <b className="text-tinta tabular-nums">{formatarMoeda(soma(parcelas))}</b>
        </span>
      </div>

      <ul className="flex flex-col divide-y divide-[#eef1f6]">
        {parcelas.map((p) => (
          <li key={p.id} className="group flex items-center gap-3 py-2.5">
            {marcavel && (
              <input
                type="checkbox"
                disabled={p.noAsaas}
                checked={escolhidas.has(p.id)}
                onChange={(e) => alternar([p.id], e.target.checked)}
                aria-label={`Escolher parcela ${p.numero} de ${p.nome}`}
                className="h-5 w-5 shrink-0 accent-marinho"
              />
            )}
            <div className="min-w-0 flex-1">
              <Link href={`/alunos/${p.alunoId}?aba=cursos`} className="block truncate font-semibold hover:underline">
                {p.nome}
              </Link>
              <span className="text-sm text-suave">
                {numeroMatricula(p.matricula)} · {FORMA_PAGAMENTO[p.forma]}
                {p.total > 1 && (p.forma === "boleto" ? ` ${p.numero}/${p.total}` : ` ${p.total}x`)}
                {p.pagoEm ? ` · recebido em ${formatarData(p.pagoEm)}` : p.vencimento ? ` · vence ${formatarData(p.vencimento)}` : ""}
                {p.noAsaas && " · Asaas"}
              </span>
            </div>
            <div className="text-right tabular-nums">
              <b>{formatarMoeda(p.valor)}</b>
              {p.taxa !== null && p.taxa > 0 && <span className="block text-sm text-suave">fica {formatarMoeda(p.liquido)}</span>}
            </div>
            {!p.pagoEm && p.link && p.vencimento && linkWhatsApp(p.telefone, "x") && (
              <Dica texto="Enviar o boleto pelo WhatsApp">
                <a
                  href={linkWhatsApp(p.telefone, mensagemBoleto({ ...p, vencimento: p.vencimento, link: p.link, atrasado: situacao === "atrasada" })) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Enviar o boleto de ${p.nome} pelo WhatsApp`}
                  className={botaoIconeLista}
                >
                  <IconeWhatsApp className="h-5 w-5" />
                </a>
              </Dica>
            )}
            {situacao === "paga" && p.forma === "boleto" && !p.noAsaas && (
              <Dica texto="Desfazer">
                <button
                  type="button"
                  disabled={ocupado}
                  aria-label={`Desfazer recebimento de ${p.nome}`}
                  onClick={() => confirm(`Desfazer o recebimento da parcela ${p.numero} de ${p.nome}?`) && rodar(() => desfazerRecebida(p.id), "Recebimento desfeito")}
                  className={botaoIconeLista}
                >
                  <Icone d={ICONES.reabrir} />
                </button>
              </Dica>
            )}
            {situacao === "sem_data" && (
              <span className="acoes-hover flex">
                <Dica texto="Informar o vencimento">
                  <Link href={`/alunos/${p.alunoId}/editar`} aria-label={`Informar o vencimento de ${p.nome}`} className={botaoIconeLista}>
                    <Icone d={ICONES.lapis} />
                  </Link>
                </Dica>
              </span>
            )}
          </li>
        ))}
      </ul>

      {marcadas.length > 0 && (
        <div className="sticky bottom-24 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-borda bg-white p-3 shadow-[0_8px_24px_rgb(0_23_128/0.18)] md:bottom-2">
          <span className="mr-auto font-semibold">
            {marcadas.length} {marcadas.length === 1 ? "escolhida" : "escolhidas"} · <span className="tabular-nums">{formatarMoeda(soma(marcadas))}</span>
          </span>
          <div className="w-full sm:w-44">
            <CampoData name="recebido_em" valor={data} aoMudar={setData} max={hoje} className={campo} />
          </div>
          <button type="button" disabled={ocupado || !data} onClick={() => rodar(() => marcarRecebidas(ids, data), "Recebimento marcado")} className={`${botaoPrimario} max-sm:flex-1`}>
            Recebido nesta data
          </button>
          {(situacao === "conferir" || situacao === "atrasada") && (
            <button type="button" disabled={ocupado} onClick={() => rodar(() => marcarRecebidas(ids, null), "Recebimento marcado")} className={`${botaoSecundario} max-sm:flex-1 max-sm:px-3`}>
              Recebido no vencimento
            </button>
          )}
          {situacao === "conferir" && (
            <button type="button" disabled={ocupado} onClick={() => rodar(() => marcarNaoPagas(ids), "Passou para Atrasadas")} className={`${botaoSecundario} max-sm:flex-1 max-sm:px-3`}>
              Não pagou
            </button>
          )}
        </div>
      )}
    </section>
  );
}
