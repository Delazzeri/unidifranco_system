"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { botaoPrimario, painel, selo } from "@/components/estilos";
import { formatarData, formatarTelefone } from "@/lib/formatos";
import { ABERTAS, DIAS_PARADO, ETAPAS, cobranca, descreverProposta, etapaAberta, type Etapa } from "@/lib/leads";
import { mudarEtapa } from "./actions";
import { FichaLead } from "./ficha-lead";
import { JanelaDesistiu } from "./desistiu";
import { JanelaMensagens } from "./mensagens";
import type { Lead, Opcoes } from "./tipos";

type Aberta = { tipo: "novo" } | { tipo: "ficha" | "mensagens" | "desistiu"; id: string } | null;

const curta = (d: string) => formatarData(d).slice(0, 5);

/** "Falar hoje", "Falar desde 03/01", "Parado há 5 dias"... ou null se está em dia. */
function Prazo({ lead, hoje }: { lead: Lead; hoje: string }) {
  const c = cobranca(lead);
  if (!c || (c.motivo !== "marcado" && c.desde > hoje)) return null;
  const dias = Math.round((Date.parse(hoje) - Date.parse(c.desde)) / 864e5) + DIAS_PARADO;
  const texto =
    c.motivo === "novo"
      ? "Ainda sem contato"
      : c.motivo === "parado"
        ? `Parado há ${dias} dias`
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

  const itens = leads.filter((l) => (ver === "todos" ? true : ver === "abertos" ? etapaAberta(l.situacao) : l.situacao === ver));
  const escolhido = aberta && aberta.tipo !== "novo" ? leads.find((l) => l.id === aberta.id) : undefined;
  const acoes = {
    abrir: (id: string) => setAberta({ tipo: "ficha", id }),
    mensagens: (id: string) => setAberta({ tipo: "mensagens", id }),
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => setAberta({ tipo: "novo" })} className={botaoPrimario}>
          <span aria-hidden="true" className="text-xl leading-none">+</span> Novo lead
        </button>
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
          {[l.telefone && formatarTelefone(l.telefone), l.curso ?? "Curso a definir", proposta, l.origem, l.vendedor && `Responsável: ${l.vendedor}`].filter(Boolean).join(" · ")}
        </span>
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
          <button type="button" onClick={() => mensagens(l.id)} aria-label={`WhatsApp de ${l.nome}`} className={botaoIconeLista}>
            <IconeWhatsApp className="h-5 w-5" />
          </button>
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

// Quadro do computador: uma coluna por etapa; Matriculou e Desistiu mostram os últimos, com link para todos. Arrastar muda a etapa; em "Matriculou" abre o cadastro do aluno e em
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
          {([...ABERTAS, "matriculou", "desistiu"] as Etapa[]).map((etapa) => {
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
      className={`rounded-xl bg-white p-3 shadow-[0_1px_3px_rgb(0_23_128/0.10)] ${movel ? "cursor-grab active:cursor-grabbing" : ""} ${arrastando ? "opacity-40" : ""}`}
    >
      <button type="button" onClick={() => abrir(l.id)} className="block w-full rounded text-left focus-visible:outline-2 focus-visible:outline-azul">
        <span className="block font-semibold break-words hover:text-azul">{l.nome}</span>
        <span className="block text-sm text-suave">{l.curso ?? "Curso a definir"}</span>
        {l.situacao === "desistiu" ? l.motivo && <span className="block text-sm">{l.motivo}</span> : proposta && <span className="block text-sm">{proposta}</span>}
        <Prazo lead={l} hoje={hoje} />
      </button>
      <div className="mt-1 -mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-xs text-suave">{l.vendedor ?? "Sem responsável"}</span>
        <BotoesDoLead lead={l} mensagens={mensagens} />
      </div>
    </article>
  );
}
