"use client";

import { useEffect, useRef, useState } from "react";
import { buscarQuemIndicou, type AlunoSugerido } from "@/app/(sistema)/indicacoes/actions";
import { numeroMatricula } from "@/lib/formatos";

export type Origem = { id: string; nome: string; pai_id: string | null; pede_nome: boolean; ativo?: boolean };

// Como conheceu em dois níveis: o tópico é obrigatório (Rede social, Placas, Indicação...); a opção dentro dele
// é opcional (Instagram, Descida shopping...). Tópico que pede nome (Indicação) abre o campo de quem indicou.
// Devolve os campos soltos (labels) para ficarem na grade do formulário.
export function CampoComoConheceu({
  origens,
  inicial,
  classeRotulo,
  classeCampo,
  alunoId,
}: {
  origens: Origem[];
  inicial?: { origemId?: string | null; detalheId?: string | null; indicacao?: string | null; indicadoPorId?: string | null };
  classeRotulo: string;
  classeCampo: string;
  /** Na edição: o próprio aluno não aparece como quem indicou. */
  alunoId?: string;
}) {
  const visiveis = origens.filter((o) => o.ativo !== false || o.id === inicial?.origemId || o.id === inicial?.detalheId);
  const topicos = visiveis.filter((o) => !o.pai_id);
  const [topo, setTopo] = useState(inicial?.origemId ?? "");
  const atual = topicos.find((t) => t.id === topo);
  const opcoes = visiveis.filter((o) => o.pai_id === topo);

  return (
    <>
      <label className={classeRotulo}>
        Como conheceu a escola *
        <select name="origem_id" required value={topo} onChange={(e) => setTopo(e.target.value)} className={classeCampo}>
          <option value="" disabled>
            {topicos.length ? "Escolha" : "Cadastre em Configurações"}
          </option>
          {topicos.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </label>
      {opcoes.length > 0 && (
        <label className={classeRotulo}>
          {atual?.nome ?? "Qual"}: qual?
          <select
            key={topo}
            name="origem_detalhe_id"
            defaultValue={topo === inicial?.origemId ? (inicial?.detalheId ?? "") : ""}
            className={classeCampo}
          >
            <option value="">Não informado</option>
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {atual?.pede_nome && (
        <QuemIndicou
          key={topo}
          inicialTexto={topo === inicial?.origemId ? (inicial?.indicacao ?? "") : ""}
          inicialId={topo === inicial?.origemId ? (inicial?.indicadoPorId ?? null) : null}
          alunoId={alunoId}
          classeRotulo={classeRotulo}
          classeCampo={classeCampo}
        />
      )}
    </>
  );
}

// Nome de quem indicou: digita e escolhe um aluno da lista (fica ligado para a tela Indicações).
// Quem não é aluno pode ficar só com o nome escrito.
function QuemIndicou({
  inicialTexto,
  inicialId,
  alunoId,
  classeRotulo,
  classeCampo,
}: {
  inicialTexto: string;
  inicialId: string | null;
  alunoId?: string;
  classeRotulo: string;
  classeCampo: string;
}) {
  const [texto, setTexto] = useState(inicialTexto);
  const [escolhido, setEscolhido] = useState<string | null>(inicialId);
  const [sugestoes, setSugestoes] = useState<AlunoSugerido[]>([]);
  const [aberto, setAberto] = useState(false);
  const pedido = useRef(0);

  useEffect(() => {
    if (escolhido || texto.trim().length < 2) return;
    const n = ++pedido.current;
    const t = setTimeout(async () => {
      const r = await buscarQuemIndicou(texto, alunoId);
      if (n === pedido.current) setSugestoes(r);
    }, 250);
    return () => clearTimeout(t);
  }, [texto, escolhido, alunoId]);

  const lista = escolhido || texto.trim().length < 2 ? [] : sugestoes;

  return (
    <label className={`${classeRotulo} relative`}>
      Nome de quem indicou
      <input type="hidden" name="indicado_por_id" value={escolhido ?? ""} />
      <input
        name="origem_indicacao"
        maxLength={120}
        value={texto}
        autoComplete="off"
        role="combobox"
        aria-expanded={aberto && lista.length > 0}
        aria-autocomplete="list"
        onChange={(e) => {
          setTexto(e.target.value);
          setEscolhido(null);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        className={classeCampo}
      />
      <span className={`text-xs font-normal ${escolhido ? "text-sucesso" : "text-suave"}`}>
        {escolhido ? "✓ Aluno da escola: conta em Indicações" : "Digite e escolha o aluno na lista (se for aluno)."}
      </span>
      {aberto && lista.length > 0 && (
        <ul role="listbox" className="absolute top-full left-0 z-40 -mt-5 w-full overflow-hidden rounded-xl border border-borda bg-white shadow-xl">
          {lista.map((a) => (
            <li key={a.id} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setTexto(a.nome);
                  setEscolhido(a.id);
                  setAberto(false);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-[15px] font-normal text-tinta hover:bg-azul-claro"
              >
                <span className="truncate">{a.nome}</span>
                <span className="shrink-0 text-sm text-suave">{numeroMatricula(a.matricula_numero)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </label>
  );
}
