"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { CampoComoConheceu } from "@/components/campo-como-conheceu";
import { CampoData } from "@/components/campo-data";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { botaoPrimario, botaoSecundario, campo, rotulo } from "@/components/estilos";
import { formatarData, formatarDataHora, formatarTelefone, somenteDigitos } from "@/lib/formatos";
import { ABERTAS, ETAPAS, descreverProposta, etapaAberta, type Etapa } from "@/lib/leads";
import { anotar, apagarLead, buscarWhatsApp, lerHistorico, salvarLead, type ItemHistorico, type JaExiste } from "./actions";
import { BotaoWhatsApp } from "./botao-whatsapp";
import { CamposProposta } from "./campos-proposta";
import { Janela } from "./janela";
import type { Lead, Opcoes } from "./tipos";

function mascaraTelefone(v: string) {
  const d = somenteDigitos(v).slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

type Props = {
  lead: Lead | null;
  hoje: string;
  opcoes: Opcoes;
  fechar: () => void;
  abrirLead: (id: string) => void;
  mudar: (id: string, etapa: Etapa) => void;
  mensagens: (id: string) => void;
};

// Lead aberto: etapa e atalhos, anotações e, recolhidos, os dados. Lead novo: o essencial, e o resto recolhido.
export function FichaLead(p: Props) {
  const { lead, fechar } = p;
  if (!lead) {
    return (
      <Janela titulo="Novo lead" largura="38rem" fechar={fechar}>
        <Dados {...p} />
      </Janela>
    );
  }
  const resumo = [lead.telefone && formatarTelefone(lead.telefone), lead.curso, descreverProposta(lead.parcelas, lead.valorParcela), lead.vendedor].filter(Boolean).join(" · ");
  return (
    <Janela titulo={lead.nome} largura="38rem" fechar={fechar}>
      {resumo && <p className="-mt-3 text-[15px] text-suave">{resumo}</p>}
      {lead.fez.length > 0 && (
        <p className="-mt-2 text-[15px]">
          Já fez {lead.fez.map((f) => (f.quando ? `${f.curso} (${formatarData(f.quando)})` : f.curso)).join(" e ")}.{lead.oferecer && ` Oferecer: ${lead.oferecer}.`}
        </p>
      )}
      <Atalhos {...p} lead={lead} />
      <Conversa lead={lead} hoje={p.hoje} />
      <Recolhido titulo="Dados e proposta">
        <Dados {...p} />
      </Recolhido>
    </Janela>
  );
}

/** Parte fechada que abre com um toque. Campo com erro lá dentro abre sozinho, para o aviso aparecer. */
function Recolhido({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-[#eef1f6] pt-3" onInvalidCapture={(e) => (e.currentTarget.open = true)}>
      <summary className="flex h-11 cursor-pointer list-none items-center justify-between rounded-lg font-semibold text-azul [&::-webkit-details-marker]:hidden">
        {titulo}
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2 group-open:rotate-180">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}

function Atalhos({ lead, mudar, mensagens }: Props & { lead: Lead }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {lead.situacao === "matriculou" ? (
          <span className="font-semibold text-sucesso">Matriculou</span>
        ) : (
          <select aria-label="Etapa" value={lead.situacao} onChange={(e) => mudar(lead.id, e.target.value as Etapa)} className={`${campo} basis-full font-semibold sm:min-w-44 sm:flex-1 sm:basis-0`}>
            {[...ABERTAS.filter((e) => e !== "ex_aluno" || lead.exAlunoId), "desistiu" as const].map((e) => (
              <option key={e} value={e}>
                {ETAPAS[e].rotulo}
              </option>
            ))}
          </select>
        )}
        <BotaoWhatsApp lead={lead} mensagens={mensagens} className={`${botaoSecundario} flex-1 sm:flex-none`}>
          <IconeWhatsApp className="h-5 w-5" /> WhatsApp
        </BotaoWhatsApp>
        {etapaAberta(lead.situacao) && (
          <Link href={`/alunos/novo?interessado=${lead.id}`} className={`${botaoSecundario} flex-1 sm:flex-none`}>
            Matricular
          </Link>
        )}
        {(lead.alunoId ?? lead.exAlunoId) && (
          <Link href={`/alunos/${lead.alunoId ?? lead.exAlunoId}`} className={`${botaoSecundario} flex-1 sm:flex-none`}>
            Abrir ficha do aluno
          </Link>
        )}
      </div>
      {lead.situacao === "desistiu" && lead.motivo && <p className="text-[15px]">Motivo: {lead.motivo}</p>}
    </div>
  );
}

// Anotações da conversa. A mudança de etapa continua gravada no histórico, mas não aparece aqui: a etapa já está no alto.
function Conversa({ lead, hoje }: { lead: Lead; hoje: string }) {
  const [itens, setItens] = useState<ItemHistorico[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  // Data que já chegou não volta preenchida: a anotação de hoje conta como o contato feito.
  const marcada = lead.retorno && lead.retorno > hoje ? lead.retorno : "";
  const venceu = lead.retorno && !marcada ? lead.retorno : null;

  useEffect(() => {
    let vale = true;
    lerHistorico(lead.id).then((r) => vale && setItens(r.filter((h) => h.tipo !== "etapa")));
    return () => {
      vale = false;
    };
  }, [lead.id, versao]);

  return (
    <section aria-label="Anotações" className="flex min-w-0 flex-col gap-4">
      {etapaAberta(lead.situacao) && (
        <form
          key={`${versao}-${marcada}`}
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const nota = String(fd.get("nota") ?? "").trim();
            const proximo = String(fd.get("proximo") ?? "");
            if (!nota && proximo === marcada) return setErro("Escreva a anotação ou mude a data.");
            setErro(null);
            iniciar(async () => {
              const r = await anotar(lead.id, nota, proximo || null);
              if (r.erro) return setErro(r.erro);
              avisar(nota ? "Anotado" : "Data salva");
              setVersao((v) => v + 1);
            });
          }}
        >
          <textarea name="nota" aria-label="Anotação" maxLength={1000} rows={2} placeholder="Anotação. Ex.: achou caro, pediu parcelamento" className={`${campo} h-auto py-2`} />
          <div className="flex flex-wrap items-end gap-3">
            <label className={`${rotulo} min-w-44 flex-1`}>
              {venceu ? `Falar de novo em (estava para ${formatarData(venceu)})` : "Falar de novo em"}
              <CampoData name="proximo" defaultValue={marcada || undefined} min={hoje} className={campo} />
            </label>
            <button type="submit" disabled={salvando} className={botaoPrimario}>
              {salvando ? "Salvando…" : "Anotar"}
            </button>
          </div>
          {erro && (
            <p role="alert" className="font-semibold text-perigo">
              {erro}
            </p>
          )}
        </form>
      )}
      {itens === null ? (
        <p className="text-sm text-suave">Carregando…</p>
      ) : (
        (itens.length > 0 || lead.observacao) && (
          <ul className="flex max-h-72 flex-col divide-y divide-[#eef1f6] overflow-y-auto">
            {itens.map((h) => (
              <Anotacao key={h.id} texto={h.texto} quando={h.quando} autor={h.autor} suave={h.tipo !== "nota"} />
            ))}
            {lead.observacao && <Anotacao texto={lead.observacao} quando={lead.criadoEm} autor={lead.autor} />}
          </ul>
        )
      )}
    </section>
  );
}

function Anotacao({ texto, quando, autor, suave }: { texto: string; quando: string; autor: string | null; suave?: boolean }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-2">
      <span className={`min-w-0 text-[15px] break-words whitespace-pre-line ${suave ? "text-suave" : ""}`}>{texto}</span>
      <span title={formatarDataHora(quando)} className="shrink-0 text-xs text-suave">
        {[formatarData(quando), autor].filter(Boolean).join(" · ")}
      </span>
    </li>
  );
}

function Dados({ lead, hoje, opcoes, fechar, abrirLead }: Props) {
  const [telefone, setTelefone] = useState(mascaraTelefone(lead?.telefone ?? ""));
  const [repetidos, setRepetidos] = useState<JaExiste[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const numero = somenteDigitos(telefone);
  const idAtual = lead?.id ?? null;
  const original = lead?.telefone ?? "";

  // WhatsApp completo e diferente do que já estava salvo: vê se é de outro lead ou de aluno.
  useEffect(() => {
    if (numero.length < 10 || numero === original) return;
    let vale = true;
    const t = setTimeout(() => buscarWhatsApp(numero, idAtual).then((r) => vale && setRepetidos(r)), 350);
    return () => {
      vale = false;
      clearTimeout(t);
    };
  }, [numero, original, idAtual]);
  const avisos = numero.length < 10 || numero === original ? [] : repetidos;

  const extras = (
    <>
      <Escolha nome="polo_id" titulo="Polo" vazio="Não informado" opcoes={opcoes.polos} inicial={lead?.poloId} />
      {!lead && (
        <label className={rotulo}>
          Falar de novo em
          <CampoData name="retorno_em" min={hoje} className={campo} />
          <span className="text-xs font-normal text-suave">No dia, aparece no sino.</span>
        </label>
      )}
      <CamposProposta lead={lead} />
      {(!lead || lead.observacao) && (
        <label className={`${rotulo} sm:col-span-2`}>
          Observação
          <textarea name="observacao" maxLength={1000} rows={2} defaultValue={lead?.observacao ?? ""} className={`${campo} h-auto py-2`} />
        </label>
      )}
    </>
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setErro(null);
        iniciar(async () => {
          const r = await salvarLead(fd);
          if (r.erro) return setErro(r.erro);
          avisar(lead ? "Salvo" : "Lead anotado");
          fechar();
        });
      }}
    >
      {lead && <input type="hidden" name="id" value={lead.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={rotulo}>
          Nome *
          <input name="nome" required minLength={2} maxLength={150} defaultValue={lead?.nome} className={campo} autoComplete="off" autoFocus={!lead} />
        </label>
        <label className={rotulo}>
          WhatsApp *
          <input
            name="telefone"
            required
            inputMode="tel"
            pattern="\(\d{2}\) \d{4,5}-\d{4}"
            title="DDD + número"
            value={telefone}
            onChange={(e) => {
              setTelefone(mascaraTelefone(e.target.value));
              setRepetidos([]);
            }}
            className={campo}
            autoComplete="off"
          />
        </label>
        {avisos.length > 0 && (
          <div role="status" className="rounded-xl bg-alerta-claro px-4 py-3 text-[15px] sm:col-span-2">
            <p className="font-semibold text-alerta">Este WhatsApp já está no sistema:</p>
            <ul>
              {avisos.map((r) => (
                <li key={r.tipo + r.id} className="flex flex-wrap gap-x-2">
                  {r.nome} ({r.tipo === "lead" ? "lead" : "aluno"})
                  {r.tipo === "lead" ? (
                    <button type="button" onClick={() => abrirLead(r.id)} className="font-semibold text-azul underline">
                      Abrir
                    </button>
                  ) : (
                    <Link href={`/alunos/${r.id}`} className="font-semibold text-azul underline">
                      Abrir ficha
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <CampoComoConheceu
          origens={opcoes.origens}
          inicial={lead ? { origemId: lead.origemId, detalheId: lead.detalheId, indicacao: lead.indicacao, indicadoPorId: lead.indicadoPorId } : undefined}
          classeRotulo={rotulo}
          classeCampo={campo}
        />
        <Escolha nome="curso_id" titulo="Curso de interesse" vazio="Não sabe ainda" opcoes={opcoes.cursos} inicial={lead?.cursoId} />
        <Escolha
          nome="vendedor_id"
          titulo="Responsável"
          vazio="Sem responsável"
          opcoes={opcoes.vendedores}
          inicial={lead ? lead.vendedorId : opcoes.meuVendedorId}
          ajuda={lead ? "Só essa pessoa recebe o aviso. Sem responsável, avisa todos." : undefined}
        />
        {lead && extras}
      </div>
      {!lead && (
        <Recolhido titulo="Mais informações">
          <div className="grid gap-4 sm:grid-cols-2">{extras}</div>
        </Recolhido>
      )}
      {erro && (
        <p role="alert" className="font-semibold text-perigo">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {lead && lead.situacao !== "matriculou" ? (
          <button
            type="button"
            disabled={salvando}
            onClick={() => {
              if (!window.confirm(`Apagar ${lead.nome} e todo o histórico da conversa? Se a pessoa não quer mais, use “Desistiu”.`)) return;
              iniciar(async () => {
                const r = await apagarLead(lead.id);
                if (r.erro) return setErro(r.erro);
                avisar("Apagado");
                fechar();
              });
            }}
            className="h-11 rounded-lg px-3 font-semibold text-perigo hover:bg-perigo-claro"
          >
            Apagar lead
          </button>
        ) : (
          <span />
        )}
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}

function Escolha({ nome, titulo, vazio, opcoes, inicial, ajuda }: { nome: string; titulo: string; vazio: string; opcoes: { id: string; nome: string }[]; inicial?: string | null; ajuda?: string }) {
  return (
    <label className={rotulo}>
      {titulo}
      <select name={nome} defaultValue={inicial ?? ""} className={campo}>
        <option value="">{vazio}</option>
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
      {ajuda && <span className="text-xs font-normal text-suave">{ajuda}</span>}
    </label>
  );
}
