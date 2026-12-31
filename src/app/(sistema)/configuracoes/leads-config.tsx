"use client";

import { useRef, useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, tituloPainel } from "@/components/estilos";
import { MENSAGENS, VARIAVEIS, montarMensagem, variaveisDesconhecidas } from "@/lib/leads";
import { ligarContaVendedor, salvarMensagemLead } from "./listas-actions";

/** Liga cada vendedor à conta dele: o aviso do lead vai só para o responsável. */
export function ContasVendedores({ vendedores, contas }: { vendedores: { id: string; nome: string; usuario_id: string | null }[]; contas: { id: string; nome: string }[] }) {
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>Avisos dos leads</h2>
        <p className="text-suave">Conta de cada vendedor. O aviso do lead vai só para o responsável; sem conta ligada, vai para todos.</p>
      </div>
      {vendedores.map((v) => (
        <label key={v.id} className={`${rotulo} sm:flex-row sm:items-center sm:justify-between sm:gap-4`}>
          <span className="min-w-0 truncate text-[15px]">{v.nome}</span>
          <select
            value={v.usuario_id ?? ""}
            disabled={ocupado}
            onChange={(e) => {
              const conta = e.target.value || null;
              setErro(null);
              iniciar(async () => {
                const r = await ligarContaVendedor(v.id, conta);
                if (r.erro) setErro(r.erro);
                else avisar("Salvo");
              });
            }}
            className={`${campo} sm:w-60`}
          >
            <option value="">Sem conta (avisa todos)</option>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
      ))}
      {vendedores.length === 0 && <p className="text-sm text-suave">Cadastre os vendedores na lista acima.</p>}
      {erro && (
        <p role="alert" className="font-semibold text-perigo">
          {erro}
        </p>
      )}
    </section>
  );
}

const EXEMPLO = { nome: "Maria", atendente: "Glores", curso: "Médio", parcelas: 10, valorParcela: 150, formas: ["pix", "credito", "boleto"], documentos: ["Documento com CPF", "Comprovante do ensino fundamental"] };

/** Mensagens prontas de WhatsApp dos leads: texto com campos entre chaves e um exemplo de como chega. */
export function MensagensLeads({ mensagens }: { mensagens: { chave: string; texto: string }[] }) {
  const [aba, setAba] = useState(MENSAGENS[0].chave);
  const atual = MENSAGENS.find((m) => m.chave === aba)!;
  const salvo = mensagens.find((m) => m.chave === aba)?.texto ?? "";
  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>Mensagens de WhatsApp dos leads</h2>
        <p className="text-suave">O que está entre chaves é trocado pelos dados do lead.</p>
      </div>
      <div role="tablist" aria-label="Mensagem" className="flex flex-wrap gap-1 border-b border-[#eef1f6]">
        {MENSAGENS.map((m) => (
          <button
            key={m.chave}
            type="button"
            role="tab"
            aria-selected={m.chave === aba}
            onClick={() => setAba(m.chave)}
            className={`-mb-px border-b-2 px-3 py-2 text-[15px] font-semibold ${m.chave === aba ? "border-marinho text-marinho" : "border-transparent text-suave hover:text-marinho"}`}
          >
            {m.rotulo}
          </button>
        ))}
      </div>
      <Editor key={aba} chave={aba} rotuloMensagem={atual.rotulo} quando={atual.quando} salvo={salvo} />
    </section>
  );
}

function Editor({ chave, rotuloMensagem, quando, salvo }: { chave: string; rotuloMensagem: string; quando: string; salvo: string }) {
  const [texto, setTexto] = useState(salvo);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const area = useRef<HTMLTextAreaElement>(null);
  const erradas = variaveisDesconhecidas(texto);

  function inserir(variavel: string) {
    const el = area.current;
    const [de, ate] = [el?.selectionStart ?? texto.length, el?.selectionEnd ?? texto.length];
    setTexto(texto.slice(0, de) + `{${variavel}}` + texto.slice(ate));
    el?.focus();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3">
        <label className={rotulo}>
          {rotuloMensagem}
          <span className="font-normal text-suave">{quando}</span>
          <textarea ref={area} value={texto} onChange={(e) => setTexto(e.target.value)} rows={9} maxLength={1500} className={`${campo} h-auto py-2`} />
        </label>
        <div className="flex flex-wrap gap-1.5" aria-label="Campos que podem ser usados">
          {VARIAVEIS.map((v) => (
            <button key={v} type="button" onClick={() => inserir(v)} className="rounded-md bg-fundo px-2 py-1 text-sm text-tinta hover:bg-azul-claro">
              {`{${v}}`}
            </button>
          ))}
        </div>
        {(erro || erradas.length > 0) && (
          <p role="alert" className="font-semibold text-perigo">
            {erradas.length > 0 ? `Não conheço ${erradas.map((v) => `{${v}}`).join(", ")}. Use só os campos da lista.` : erro}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={salvando || texto.trim() === salvo.trim() || erradas.length > 0}
            onClick={() => {
              setErro(null);
              iniciar(async () => {
                const r = await salvarMensagemLead(chave, texto);
                if (r.erro) setErro(r.erro);
                else avisar("Mensagem salva");
              });
            }}
            className={botaoPrimario}
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
          {texto !== salvo && (
            <button type="button" onClick={() => setTexto(salvo)} className={botaoSecundario}>
              Desfazer
            </button>
          )}
        </div>
      </div>
      <div className="min-w-0">
        <p className="mb-1.5 text-sm font-semibold text-[#33405f]">Exemplo de como chega</p>
        <p className="rounded-2xl rounded-tl-sm bg-sucesso-claro p-4 text-[15px] break-words whitespace-pre-line">{montarMensagem(texto, EXEMPLO).texto}</p>
      </div>
    </div>
  );
}
