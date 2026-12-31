"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { botaoPrimario, painel, selo } from "@/components/estilos";
import { formatarData, formatarTelefone } from "@/lib/formatos";
import { ABERTAS, ETAPAS, cobranca, descreverProposta, dia, etapaAberta, type Etapa } from "@/lib/leads";
import { mudarEtapa } from "./actions";
import { BotaoWhatsApp } from "./botao-whatsapp";
import { FichaLead } from "./ficha-lead";
import { JanelaDesistiu } from "./desistiu";
import { JanelaMensagens } from "./mensagens";
import type { Lead, Opcoes } from "./tipos";

type Aberta = { tipo: "novo" } | { tipo: "ficha" | "mensagens" | "desistiu"; id: string } | null;

const curta = (d: string) => formatarData(d).slice(0, 5);

/** Precisa de contato agora: data marcada que chegou ou 3 dias sem contato. */
function pedeContato(lead: Lead, hoje: string) {
  const c = cobranca(lead);
  return c !== null && c.desde <= hoje;
}

/** "Falar hoje", "Falar desde 03/01", "Sem contato há 5 dias"... ou null se está em dia. */
function Prazo({ lead, hoje }: { lead: Lead; hoje: string }) {
  const c = cobranca(lead);
  if (!c || (c.motivo === "parado" && c.desde > hoje)) return null;
  const texto =
    c.motivo === "parado"
      ? `Sem contato há ${Math.round((Date.parse(hoje) - Date.parse(dia(lead.ultimoContato))) / 864e5)} dias`
      : c.desde === hoje
        ? "Falar hoje"
        : c.desde < hoje
          ? `Falar desde ${curta(c.desde)}`
          : `Falar em ${curta(c.desde)}`;
  return <span className={`text-sm font-semibold ${c.desde < hoje ? "text-perigo" : c.desde === hoje ? "text-alerta" : "text-suave"}`}>{texto}</span>;
}

export function TelaLeads({ leads: doServidor, ver, quadro, hoje, abrir, opcoes }: { leads: Lead[]; ver: string; quadro: boolean; hoje: string; abrir: string | null; opcoes: Opcoes }) {
  const router = useRouter();
  const [aberta, setAberta] = useState<Aberta>(() => (abrir && doServidor.some((l) => l.id === abrir) ? { tipo: "ficha", id: abrir } : null));
  const [erro, setErro] = useState<string | null>(null);
  const [, iniciar] = useTransition();
  // O cartão já aparece na coluna nova enquanto o servidor grava; se falhar, volta.
  const [leads, mover] = useOptimistic(doServidor, (atual, m: { id: string; situacao: Etapa }) => atual.map((l) => (l.id === m.id ? { ...l, situacao: m.situacao } : l)));

  function mudar(id: string, etapa: Etapa) {
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.situacao === etapa || lead.situacao === "matriculou") return;
    if (etapa === "matriculou") return router.push(`/alunos/novo?interessado=${id}`);
    if (etapa === "ex_aluno" && !lead.exAlunoId) return avisar("Só para quem já foi aluno");
    if (etapa === "desistiu") return setAberta({ tipo: "desistiu", id });
    setErro(null);
    iniciar(async () => {
      mover({ id, situacao: etapa });
      const r = await mudarEtapa(id, etapa);
      if (r.erro) setErro(r.erro);
      else avisar(`${lead.nome.split(" ")[0]}: ${ETAPAS[etapa].rotulo}`);
    });
  }

  function fechar() {
    setAberta(null);
    if (abrir) router.replace("/leads", { scroll: false });
  }

  const itens = leads.filter((l) => (ver === "todos" ? l.situacao !== "desistiu" : ver === "abertos" ? etapaAberta(l.situacao) : l.situacao === ver));
  const escolhido = aberta && aberta.tipo !== "novo" ? leads.find((l) => l.id === aberta.id) : undefined;
  const acoes = {
    abrir: (id: string) => setAberta({ tipo: "ficha", id }),
    mensagens: (id: string) => setAberta({ tipo: "mensagens", id }),
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setAberta({ tipo: "novo" })} className={botaoPrimario}>
            <span aria-hidden="true" className="text-xl leading-none">+</span> Novo lead
          </button>
          <Desistencias total={leads.filter((l) => l.situacao === "desistiu").length} ativo={ver === "desistiu"} soltar={(id) => mudar(id, "desistiu")} />
        </div>
        <nav aria-label="Modo de ver" className="hidden rounded-full bg-white p-1 md:flex">
          <Link href="/leads" aria-current={quadro ? "page" : undefined} className={`rounded-full px-4 py-1 text-sm font-semibold ${quadro ? "bg-marinho text-white" : "text-tinta hover:bg-azul-claro"}`}>
            Quadro
          </Link>
          <Link href="/leads?modo=lista" aria-current={quadro ? undefined : "page"} className={`rounded-full px-4 py-1 text-sm font-semibold ${quadro ? "text-tinta hover:bg-azul-claro" : "bg-marinho text-white"}`}>
            Lista
          </Link>
        </nav>
      </div>
      {erro && (
        <p role="alert" className="font-semibold text-perigo">
          {erro}
        </p>
      )}
      {quadro && <Quadro leads={leads} hoje={hoje} mudar={mudar} {...acoes} />}
      <div className={quadro ? "md:hidden" : ""}>
        {itens.length === 0 ? (
          <p className={`${painel} text-suave`}>{ver === "abertos" ? "Nenhum lead em aberto. Use “Novo lead” quando alguém perguntar de um curso." : "Ninguém aqui."}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[#eef1f6] rounded-2xl bg-white">
            {itens.map((l) => (
              <Linha key={l.id} lead={l} hoje={hoje} {...acoes} />
            ))}
          </ul>
        )}
      </div>

      {aberta?.tipo === "novo" && <FichaLead lead={null} hoje={hoje} opcoes={opcoes} fechar={fechar} abrirLead={acoes.abrir} mudar={mudar} mensagens={acoes.mensagens} />}
      {aberta?.tipo === "ficha" && escolhido && (
        <FichaLead key={escolhido.id} lead={escolhido} hoje={hoje} opcoes={opcoes} fechar={fechar} abrirLead={acoes.abrir} mudar={mudar} mensagens={acoes.mensagens} />
      )}
      {aberta?.tipo === "mensagens" && escolhido && <JanelaMensagens key={escolhido.id} lead={escolhido} opcoes={opcoes} fechar={fechar} />}
      {aberta?.tipo === "desistiu" && escolhido && <JanelaDesistiu key={escolhido.id} lead={escolhido} motivos={opcoes.motivos} fechar={fechar} />}
    </>
  );
}

/** Quem desistiu, à parte dos outros: ícone com a contagem. Abre a lista e recebe o cartão arrastado do quadro. */
function Desistencias({ total, ativo, soltar }: { total: number; ativo: boolean; soltar: (id: string) => void }) {
  const [sobre, setSobre] = useState(false);
  return (
    <Dica texto={ativo ? "Voltar para os leads" : "Desistências"} lado="centro">
      <Link
        href={ativo ? "/leads" : "/leads?ver=desistiu"}
        aria-label={ativo ? "Voltar para os leads" : `Desistências: ${total}`}
        aria-current={ativo ? "page" : undefined}
        draggable={false}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("text/lead")) return;
          e.preventDefault();
          setSobre(true);
        }}
        onDragLeave={() => setSobre(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSobre(false);
          soltar(e.dataTransfer.getData("text/lead"));
        }}
        className={`relative flex size-11 items-center justify-center rounded-full ${sobre ? "bg-perigo-claro text-perigo ring-2 ring-perigo" : ativo ? "bg-marinho text-white" : "bg-white text-suave hover:text-perigo"}`}
      >
        <Icone d={ICONES.desistir} />
        {total > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-perigo px-1 text-xs font-bold text-white">{total}</span>}
      </Link>
    </Dica>
  );
}

/** Ex-aluno: o que fez, quando, e o que oferecer. */
function JaFez({ lead: l }: { lead: Lead }) {
  if (l.fez.length === 0) return null;
  return (
    <>
      {l.fez.map((f, i) => (
        <span key={i} className="block text-sm text-suave">
          Fez {f.curso}
          {f.quando ? ` em ${formatarData(f.quando)}` : ""}
        </span>
      ))}
      {l.oferecer && l.situacao === "ex_aluno" && (
        <span className="block text-sm">
          Oferecer: <b className="font-semibold">{l.oferecer}</b>
        </span>
      )}
    </>
  );
}

type Acoes = { abrir: (id: string) => void; mensagens: (id: string) => void };

function Linha({ lead: l, hoje, abrir, mensagens }: { lead: Lead; hoje: string } & Acoes) {
  const proposta = descreverProposta(l.parcelas, l.valorParcela);
  return (
    <li className="flex items-center gap-2 px-4 py-3 sm:px-5">
      <button type="button" onClick={() => abrir(l.id)} className="group min-w-0 flex-1 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-azul">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold group-hover:text-azul">{l.nome}</span>
          <span className={`${selo} ${ETAPAS[l.situacao].cor}`}>{ETAPAS[l.situacao].rotulo}</span>
          <Prazo lead={l} hoje={hoje} />
        </span>
        <span className="block text-sm text-suave">
          {[l.telefone && formatarTelefone(l.telefone), l.situacao === "ex_aluno" ? null : (l.curso ?? "Curso a definir"), proposta, l.exAlunoId ? null : l.origem, l.vendedor && `Responsável: ${l.vendedor}`].filter(Boolean).join(" · ")}
        </span>
        <JaFez lead={l} />
        {(l.situacao === "desistiu" ? l.motivo : l.observacao) && (
          <span className="line-clamp-2 text-sm text-[#33405f]">{l.situacao === "desistiu" ? `Motivo: ${l.motivo}` : l.observacao}</span>
        )}
        <span className="block text-xs text-suave">
          Entrou em {formatarData(l.criadoEm)}
          {l.autor ? `, por ${l.autor}` : ""}
        </span>
      </button>
      <BotoesDoLead lead={l} mensagens={mensagens} />
    </li>
  );
}

function BotoesDoLead({ lead: l, mensagens }: { lead: Lead; mensagens: (id: string) => void }) {
  return (
    <span className="flex shrink-0 items-center">
      {l.telefone && (
        <Dica texto="WhatsApp">
          <BotaoWhatsApp lead={l} mensagens={mensagens} aria-label={`WhatsApp de ${l.nome}`} className={botaoIconeLista}>
            <IconeWhatsApp className="h-5 w-5" />
          </BotaoWhatsApp>
        </Dica>
      )}
      {etapaAberta(l.situacao) && (
        <Dica texto="Matricular">
          <Link href={`/alunos/novo?interessado=${l.id}`} aria-label={`Matricular ${l.nome}`} className={botaoIconeLista}>
            <Icone d={ICONES.matricular} />
          </Link>
        </Dica>
      )}
      {l.alunoId && (
        <Dica texto="Abrir ficha do aluno">
          <Link href={`/alunos/${l.alunoId}`} aria-label={`Abrir a ficha de ${l.nome}`} className={botaoIconeLista}>
            <Icone d={ICONES.pdf} />
          </Link>
        </Dica>
      )}
    </span>
  );
}

// Quadro do computador: uma coluna por etapa; Matriculou mostra os últimos, com link para todos. Arrastar muda a etapa; em "Matriculou" abre o cadastro do aluno e em
// "Desistiu" pede o motivo. Sem mouse, a etapa também muda dentro do lead.
const ULTIMOS = 10;

function Quadro({ leads, hoje, mudar, abrir, mensagens }: { leads: Lead[]; hoje: string; mudar: (id: string, e: Etapa) => void } & Acoes) {
  const [sobre, setSobre] = useState<Etapa | null>(null);

  const alvo = (etapa: Etapa) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes("text/lead")) return;
      e.preventDefault();
      if (sobre !== etapa) setSobre(etapa);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setSobre(null);
      mudar(e.dataTransfer.getData("text/lead"), etapa);
    },
  });

  return (
    <div className="hidden flex-col gap-3 md:flex">
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[62rem] grid-cols-5 items-start gap-3">
          {([...ABERTAS, "matriculou"] as Etapa[]).map((etapa) => {
            const todos = leads.filter((l) => l.situacao === etapa);
            const daColuna = etapaAberta(etapa) ? todos : todos.slice(0, ULTIMOS);
            return (
              <div key={etapa} className="flex flex-col gap-1.5">
                <span aria-hidden="true" className={`h-1.5 rounded-full ${ETAPAS[etapa].linha}`} />
                <section
                  aria-label={ETAPAS[etapa].rotulo}
                  {...alvo(etapa)}
                  className={`flex min-h-72 flex-col gap-2 rounded-2xl p-2.5 ${sobre === etapa ? "bg-azul-claro ring-2 ring-azul" : "bg-[#dde5f1]"}`}
                >
                  <h2 className="flex items-center justify-between gap-2 px-1.5 py-1 text-[15px] font-bold">
                    <span className="truncate">{ETAPAS[etapa].rotulo}</span>
                    <span className="rounded-full bg-white px-2.5 text-sm text-marinho">{todos.length}</span>
                  </h2>
                  {daColuna.map((l) => (
                    <Cartao key={l.id} lead={l} hoje={hoje} abrir={abrir} mensagens={mensagens} />
                  ))}
                  {todos.length > daColuna.length && (
                    <Link href={`/leads?ver=${etapa}`} className="px-1.5 py-1 text-sm font-semibold text-azul hover:underline">
                      Ver todos
                    </Link>
                  )}
                </section>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Cartao({ lead: l, hoje, abrir, mensagens }: { lead: Lead; hoje: string } & Acoes) {
  const [arrastando, setArrastando] = useState(false);
  const movel = l.situacao !== "matriculou";
  const proposta = descreverProposta(l.parcelas, l.valorParcela);
  return (
    <article
      draggable={movel}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/lead", l.id);
        e.dataTransfer.effectAllowed = "move";
        setArrastando(true);
      }}
      onDragEnd={() => setArrastando(false)}
      className={`relative rounded-xl bg-white p-3 shadow-[0_1px_3px_rgb(0_23_128/0.10)] ${movel ? "cursor-grab active:cursor-grabbing" : ""} ${arrastando ? "opacity-40" : ""}`}
    >
      {pedeContato(l, hoje) && <span aria-hidden="true" className="absolute -top-1 -right-1 size-3.5 rounded-full border-2 border-white bg-perigo" />}
      <button type="button" onClick={() => abrir(l.id)} className="block w-full rounded text-left focus-visible:outline-2 focus-visible:outline-azul">
        <span className="block font-semibold break-words hover:text-azul">{l.nome}</span>
        <JaFez lead={l} />
        {l.situacao !== "ex_aluno" && <span className="block text-sm text-suave">{l.curso ?? "Curso a definir"}</span>}
        {proposta && <span className="block text-sm">{proposta}</span>}
        <Prazo lead={l} hoje={hoje} />
      </button>
      <div className="mt-1 -mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs text-suave">{l.vendedor ?? "Sem responsável"}</span>
        <BotoesDoLead lead={l} mensagens={mensagens} />
      </div>
    </article>
  );
}
