"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { CampoComoConheceu } from "@/components/campo-como-conheceu";
import { CampoData } from "@/components/campo-data";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { botaoPrimario, botaoSecundario, campo, rotulo } from "@/components/estilos";
import { formatarDataHora, somenteDigitos } from "@/lib/formatos";
import { ABERTAS, ETAPAS, etapaAberta, type Etapa } from "@/lib/leads";
import { anotar, apagarLead, buscarWhatsApp, lerHistorico, salvarLead, type ItemHistorico, type JaExiste } from "./actions";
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

// Lead aberto: etapa e atalhos no alto, conversa (anotações) de um lado e dados do outro. Lead novo: só os dados.
export function FichaLead(p: Props) {
  const { lead, fechar } = p;
  if (!lead) {
    return (
      <Janela titulo="Novo lead" largura="42rem" fechar={fechar}>
        <Dados {...p} />
      </Janela>
    );
  }
  return (
    <Janela titulo={lead.nome} largura="68rem" fechar={fechar}>
      <Etapas {...p} lead={lead} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Conversa lead={lead} hoje={p.hoje} />
        <section className="border-t border-[#eef1f6] pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <h3 className="mb-3 font-bold">Dados</h3>
          <Dados {...p} />
        </section>
      </div>
    </Janela>
  );
}

function Etapas({ lead, mudar, mensagens }: Props & { lead: Lead }) {
  const aberta = etapaAberta(lead.situacao);
  return (
    <div className="flex flex-col gap-3">
      {lead.situacao === "matriculou" ? (
        <p className="rounded-xl bg-sucesso-claro px-4 py-3 font-semibold text-sucesso">Matriculou</p>
      ) : (
        <div role="group" aria-label="Etapa" className="flex flex-wrap gap-1.5">
          {[...ABERTAS, "desistiu" as const].map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={lead.situacao === e}
              onClick={() => mudar(lead.id, e)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${lead.situacao === e ? "bg-marinho text-white" : "bg-fundo text-tinta hover:bg-azul-claro"}`}
            >
              {ETAPAS[e].rotulo}
            </button>
          ))}
        </div>
      )}
      {lead.situacao === "desistiu" && lead.motivo && <p className="text-[15px]">Motivo: {lead.motivo}</p>}
      <div className="flex flex-wrap gap-2">
        {lead.telefone && (
          <button type="button" onClick={() => mensagens(lead.id)} className={botaoSecundario}>
            <IconeWhatsApp className="h-5 w-5" /> WhatsApp
          </button>
        )}
        {aberta && (
          <Link href={`/alunos/novo?interessado=${lead.id}`} className={botaoSecundario}>
            Matricular
          </Link>
        )}
        {lead.alunoId && (
          <Link href={`/alunos/${lead.alunoId}`} className={botaoSecundario}>
            Abrir ficha do aluno
          </Link>
        )}
      </div>
    </div>
  );
}

function Conversa({ lead, hoje }: { lead: Lead; hoje: string }) {
  const [itens, setItens] = useState<ItemHistorico[] | null>(null);
  const [versao, setVersao] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const carregar = useCallback(() => lerHistorico(lead.id), [lead.id]);

  // Recarrega também quando a etapa muda (a mudança entra no histórico).
  useEffect(() => {
    let vale = true;
    carregar().then((r) => vale && setItens(r));
    return () => {
      vale = false;
    };
  }, [carregar, versao, lead.situacao]);

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h3 className="font-bold">Conversa</h3>
      {etapaAberta(lead.situacao) && (
        <form
          key={versao}
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setErro(null);
            iniciar(async () => {
              const r = await anotar(lead.id, String(fd.get("nota") ?? ""), String(fd.get("proximo") ?? "") || null);
              if (r.erro) return setErro(r.erro);
              avisar("Anotado");
              setVersao((v) => v + 1);
            });
          }}
        >
          <label className={rotulo}>
            Nova anotação
            <textarea name="nota" required maxLength={1000} rows={2} placeholder="Ex.: achou caro, pediu parcelamento" className={`${campo} h-auto py-2`} />
          </label>
          <div className="flex flex-wrap items-end gap-3">
            <label className={`${rotulo} min-w-44 flex-1`}>
              Falar de novo em (opcional)
              <CampoData name="proximo" min={hoje} className={campo} />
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
        <ol className="flex max-h-80 flex-col gap-3 overflow-y-auto">
          {itens.map((h) => (
            <li key={h.id} className={h.tipo === "nota" ? "rounded-xl bg-fundo px-3 py-2" : "px-3"}>
              <p className={`break-words whitespace-pre-line ${h.tipo === "nota" ? "text-[15px]" : "text-sm text-suave"}`}>{h.tipo === "etapa" ? `Etapa: ${h.texto}` : h.texto}</p>
              <p className="text-xs text-suave">{[formatarDataHora(h.quando), h.autor].filter(Boolean).join(" · ")}</p>
            </li>
          ))}
          <li className="px-3 text-xs text-suave">
            Entrou em {formatarDataHora(lead.criadoEm)}
            {lead.autor ? ` · ${lead.autor}` : ""}
          </li>
        </ol>
      )}
    </section>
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
        <Escolha nome="polo_id" titulo="Polo" vazio="Não informado" opcoes={opcoes.polos} inicial={lead?.poloId} />
        <Escolha
          nome="vendedor_id"
          titulo="Responsável"
          vazio="Sem responsável"
          opcoes={opcoes.vendedores}
          inicial={lead ? lead.vendedorId : opcoes.meuVendedorId}
          ajuda="Só essa pessoa recebe o aviso. Sem responsável, avisa todos."
        />
        {(!lead || etapaAberta(lead.situacao)) && (
          <label className={rotulo}>
            Falar de novo em
            <CampoData key={lead?.retorno ?? "sem"} name="retorno_em" defaultValue={lead?.retorno ?? undefined} min={lead?.retorno && lead.retorno < hoje ? undefined : hoje} className={campo} />
            <span className="text-xs font-normal text-suave">No dia, aparece no sino.</span>
          </label>
        )}
        <CamposProposta lead={lead} />
        <label className={`${rotulo} sm:col-span-2`}>
          Observação
          <textarea name="observacao" maxLength={1000} rows={2} defaultValue={lead?.observacao ?? ""} className={`${campo} h-auto py-2`} />
        </label>
      </div>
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
