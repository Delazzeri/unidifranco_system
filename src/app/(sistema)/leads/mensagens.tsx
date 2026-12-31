"use client";

import { useState, useTransition } from "react";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { botaoPrimario, campo, rotulo } from "@/components/estilos";
import { MENSAGENS, NOME_FALTA, linkConversa, montarMensagem, type ChaveMensagem } from "@/lib/leads";
import { completarProposta, registrarMensagem } from "./actions";
import { CamposProposta } from "./campos-proposta";
import { Janela } from "./janela";
import type { Lead, Opcoes } from "./tipos";

// Escolhe a mensagem e abre a conversa com o texto escrito; quem envia é a pessoa. Abrir já anota no histórico e anda a
// etapa (Valores → Proposta enviada). Se faltar um dado (ex.: valor), pede ali mesmo antes de abrir.
export function JanelaMensagens({ lead, opcoes, fechar }: { lead: Lead; opcoes: Opcoes; fechar: () => void }) {
  const [completando, setCompletando] = useState<ChaveMensagem | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const documentos = opcoes.documentos.filter((d) => d.cursos === null || (lead.cursoId && d.cursos.includes(lead.cursoId))).map((d) => d.nome);
  const montar = (modelo: string) =>
    montarMensagem(modelo, { nome: lead.nome, atendente: opcoes.atendente, curso: lead.curso, parcelas: lead.parcelas, valorParcela: lead.valorParcela, formas: lead.formas, documentos });

  function abriu(chave: ChaveMensagem | null) {
    // O link abre em outra aba; aqui só fica o registro.
    iniciar(async () => {
      const r = await registrarMensagem(lead.id, chave);
      if (r.erro) return setErro(r.erro);
      fechar();
    });
  }

  const caixa = "block w-full rounded-xl border border-borda p-3 text-left hover:border-azul hover:bg-azul-claro/50 focus-visible:outline-2 focus-visible:outline-azul";
  return (
    <Janela titulo={`WhatsApp de ${lead.nome}`} fechar={fechar}>
      <p className="-mt-3 text-sm text-suave">Escolha a mensagem. A conversa abre com o texto pronto: confira e envie.</p>
      {erro && (
        <p role="alert" className="font-semibold text-perigo">
          {erro}
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {MENSAGENS.map(({ chave, rotulo: nome }) => {
          const modelo = opcoes.modelos.find((m) => m.chave === chave)?.texto;
          if (!modelo) return null;
          const { texto, falta } = montar(modelo);
          if (falta.length === 0) {
            return (
              <li key={chave}>
                <a href={linkConversa(lead.telefone, texto) ?? undefined} target="_blank" rel="noopener noreferrer" onClick={() => abriu(chave)} className={caixa}>
                  <span className="flex items-center gap-2 font-semibold">
                    <IconeWhatsApp className="h-5 w-5" /> {nome}
                  </span>
                  <span className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-suave">{texto}</span>
                </a>
              </li>
            );
          }
          return (
            <li key={chave}>
              {completando === chave ? (
                <form
                  className="grid gap-4 rounded-xl border border-azul p-3 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    setErro(null);
                    iniciar(async () => {
                      const r = await completarProposta(fd);
                      if (r.erro) return setErro(r.erro);
                      setCompletando(null);
                    });
                  }}
                >
                  <p className="font-semibold sm:col-span-2">{nome}: complete para montar a mensagem</p>
                  <input type="hidden" name="id" value={lead.id} />
                  <label className={`${rotulo} sm:col-span-2`}>
                    Curso
                    <select name="curso_id" required defaultValue={lead.cursoId ?? ""} className={campo}>
                      <option value="" disabled>
                        Escolha
                      </option>
                      {opcoes.cursos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                  {falta.some((f) => f !== "curso") ? <CamposProposta lead={lead} /> : <PropostaEscondida lead={lead} />}
                  <button type="submit" disabled={salvando} className={`${botaoPrimario} sm:col-span-2`}>
                    {salvando ? "Salvando…" : "Montar mensagem"}
                  </button>
                </form>
              ) : (
                <button type="button" onClick={() => setCompletando(chave)} className={caixa}>
                  <span className="block font-semibold">{nome}</span>
                  <span className="mt-1 block text-sm font-semibold text-alerta">Falta informar: {falta.map((f) => NOME_FALTA[f]).join(", ")}. Toque para preencher.</span>
                </button>
              )}
            </li>
          );
        })}
        <li>
          <a href={linkConversa(lead.telefone) ?? undefined} target="_blank" rel="noopener noreferrer" onClick={() => abriu(null)} className={caixa}>
            <span className="font-semibold">Sem mensagem</span>
            <span className="mt-1 block text-sm text-suave">Só abre a conversa.</span>
          </a>
        </li>
      </ul>
    </Janela>
  );
}

/** Só o curso faltava: o que já existe da proposta segue igual. */
function PropostaEscondida({ lead }: { lead: Lead }) {
  return (
    <>
      <input type="hidden" name="proposta_parcelas" value={lead.parcelas ?? 1} />
      <input type="hidden" name="proposta_valor" value={lead.valorParcela ? lead.valorParcela.toFixed(2).replace(".", ",") : ""} />
      {lead.formas.map((f) => (
        <input key={f} type="hidden" name="proposta_forma" value={f} />
      ))}
    </>
  );
}
