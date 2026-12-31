"use client";

import { useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { Dica, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario } from "@/components/estilos";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { PedirSenhaAcesso } from "@/components/pedir-senha-acesso";
import { SITUACOES, mensagemBoleto, type Situacao } from "@/lib/financeiro";
import { formatarData, formatarMoeda } from "@/lib/formatos";
import { linkWhatsApp } from "@/lib/notificacoes";
import { cancelarBoletos, gerarBoletos } from "../../financeiro/asaas-actions";

export type Boleto = {
  id: string;
  numero: number;
  total: number;
  valor: number;
  vencimento: string | null;
  pagoEm: string | null;
  situacao: Situacao;
  noAsaas: boolean;
  link: string | null;
};

const ABRIR = "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6";

export function BoletosAluno({ alunoId, nome, telefone, boletos, asaas }: { alunoId: string; nome: string; telefone: string | null; boletos: Boleto[]; asaas: boolean }) {
  const [ocupado, iniciar] = useTransition();
  const [cancelando, setCancelando] = useState(false);
  const gerar = boletos.filter((b) => b.situacao === "aberta" && !b.noAsaas);
  const abertos = boletos.filter((b) => b.noAsaas && !b.pagoEm);
  const cancelado = abertos.some((b) => b.situacao === "cancelada");

  function rodar(acao: () => Promise<{ erro: string | null; feitos: number }>, feito: (n: number) => string) {
    iniciar(async () => {
      const r = await acao();
      avisar(r.erro ? (r.feitos ? `${feito(r.feitos)}, mas parou: ${r.erro}` : r.erro) : feito(r.feitos));
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {asaas && cancelado && (
        <p className="rounded-xl bg-alerta-claro p-3 text-sm font-semibold text-alerta">
          O aluno está cancelado, mas ainda tem {abertos.length === 1 ? "1 boleto aberto" : `${abertos.length} boletos abertos`} no Asaas. Cancelar também?
        </p>
      )}
      <ul className="flex flex-col divide-y divide-[#dce3ee] rounded-xl bg-fundo px-3 py-1 text-sm">
        {boletos.map((b) => {
          const s = SITUACOES[b.situacao];
          const whats = b.link && b.vencimento && !b.pagoEm && b.situacao !== "cancelada" ? linkWhatsApp(telefone, mensagemBoleto({ nome, ...b, vencimento: b.vencimento, link: b.link, atrasado: b.situacao === "atrasada" })) : null;
          return (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-2 py-1.5">
              <span>
                Boleto {b.numero}/{b.total} · {b.pagoEm ? `recebido em ${formatarData(b.pagoEm)}` : b.vencimento ? `vence ${formatarData(b.vencimento)}` : "sem vencimento"}
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-1 tabular-nums">
                {b.link && (
                  <Dica texto="Abrir o boleto">
                    <a href={b.link} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o boleto ${b.numero}`} className={botaoIconeLista}>
                      <Icone d={ABRIR} className="h-4.5 w-4.5" />
                    </a>
                  </Dica>
                )}
                {whats && (
                  <Dica texto="Enviar pelo WhatsApp">
                    <a href={whats} target="_blank" rel="noopener noreferrer" aria-label={`Enviar o boleto ${b.numero} pelo WhatsApp`} className={botaoIconeLista}>
                      <IconeWhatsApp className="h-5 w-5" />
                    </a>
                  </Dica>
                )}
                {formatarMoeda(b.valor)}
                <span className={`ml-1 rounded-md px-2 py-0.5 font-semibold ${s.classe}`}>{s.um}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {asaas && (gerar.length > 0 || abertos.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {gerar.length > 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {
                const total = gerar.reduce((t, b) => t + b.valor, 0);
                if (!confirm(`Gerar ${gerar.length === 1 ? "1 boleto" : `${gerar.length} boletos`} no Asaas para ${nome}, no total de ${formatarMoeda(total)}? Os avisos automáticos do Asaas ficam desligados para este aluno: quem envia o boleto é você.`)) return;
                rodar(() => gerarBoletos(alunoId), (n) => `${n} ${n === 1 ? "boleto gerado" : "boletos gerados"}`);
              }}
              className={botaoPrimario}
            >
              {ocupado ? "Aguarde…" : gerar.length === 1 ? "Gerar boleto" : `Gerar ${gerar.length} boletos`}
            </button>
          )}
          {abertos.length > 0 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setCancelando(true)}
              className={`${botaoSecundario} text-perigo`}
            >
              Cancelar boletos em aberto
            </button>
          )}
        </div>
      )}
      <PedirSenhaAcesso
        aberta={cancelando}
        aoFechar={() => setCancelando(false)}
        titulo="Cancelar boletos no Asaas"
        botao="Cancelar os boletos"
        texto={`${abertos.length === 1 ? "O boleto em aberto" : `Os ${abertos.length} boletos em aberto`} de ${nome}, no total de ${formatarMoeda(abertos.reduce((t, b) => t + b.valor, 0))}, ${abertos.length === 1 ? "será cancelado" : "serão cancelados"} de verdade no Asaas. O aluno não poderá mais pagar por ${abertos.length === 1 ? "ele" : "eles"}, e não dá para desfazer por aqui. Para confirmar, digite a senha que você usa para entrar no sistema.`}
        confirmar={async (senha) => {
          const r = await cancelarBoletos(alunoId, senha);
          if (r.senhaRecusada) return r.senhaRecusada;
          const feito = `${r.feitos} ${r.feitos === 1 ? "boleto cancelado" : "boletos cancelados"} no Asaas`;
          avisar(r.erro ? (r.feitos ? `${feito}, mas parou: ${r.erro}` : r.erro) : feito);
          return null;
        }}
      />
    </div>
  );
}
