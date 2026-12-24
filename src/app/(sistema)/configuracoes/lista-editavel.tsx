"use client";

import { useState, useTransition, type ReactNode } from "react";
import { adicionarItem, alternarAtivo, renomearItem, type Lista } from "./listas-actions";
import { painel } from "@/components/estilos";
import { BotaoIcone, CabecalhoCard, ICONE, acoesNoHover } from "./pecas";

type Item = { id: string; nome: string; ativo: boolean };

// Compara sem acento e sem diferença de maiúsculas ("pos" acha "Pós").
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Lista editável: "+" ao lado do título abre a inclusão; busca só em lista longa;
// ações (renomear, desativar) em ícones que aparecem ao passar o mouse.
export function ListaEditavel({
  lista,
  titulo,
  descricao,
  rotuloNovo,
  itens,
  cursoId,
  topo,
  vazio = "Nenhum item ainda.",
  colunas = false,
  podeDesativar = true,
}: {
  lista: Lista;
  titulo: string;
  descricao: string;
  rotuloNovo: string;
  itens: Item[];
  cursoId?: string;
  topo?: ReactNode;
  vazio?: string;
  colunas?: boolean;
  podeDesativar?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [incluindo, setIncluindo] = useState(false);

  const termo = normalizar(busca);
  const filtra = (i: Item) => !termo || normalizar(i.nome).includes(termo);
  const ativos = itens.filter((i) => i.ativo && filtra(i));
  const inativos = itens.filter((i) => !i.ativo && filtra(i));
  const grade = `grid gap-x-6 ${colunas ? "sm:grid-cols-2" : ""}`;

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <CabecalhoCard titulo={titulo} descricao={descricao} rotuloNovo={rotuloNovo} aoAdicionar={() => setIncluindo(true)} />
      {topo}

      {itens.length > 8 && (
        <div className="relative max-w-sm">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-suave" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar…"
            aria-label={`Buscar em ${titulo}`}
            className="h-9 w-full rounded-lg border border-[#cfd7e4] bg-white pl-9 pr-3 text-[15px] outline-none focus:border-azul focus:ring-2 focus:ring-azul/25"
          />
        </div>
      )}

      {incluindo && <NovoItem lista={lista} cursoId={cursoId} rotulo={rotuloNovo} existentes={itens} aoTerminar={() => setIncluindo(false)} />}

      <ul className={`${grade} max-h-[26rem] content-start overflow-y-auto`}>
        {ativos.map((item) => (
          <Linha key={item.id} lista={lista} item={item} podeDesativar={podeDesativar} />
        ))}
        {ativos.length === 0 && !incluindo && <li className="py-2 text-sm text-suave">{termo ? "Nada encontrado." : vazio}</li>}
      </ul>

      {inativos.length > 0 && (
        <details className="border-t border-[#eef1f6] pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-suave hover:text-marinho">Desativados ({inativos.length})</summary>
          <ul className={`mt-1 ${grade}`}>
            {inativos.map((item) => (
              <Linha key={item.id} lista={lista} item={item} podeDesativar={podeDesativar} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function CampoNome({
  valor,
  aoMudar,
  aoSalvar,
  aoCancelar,
  rotulo,
  ocupado,
  erro,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  aoSalvar: () => void;
  aoCancelar: () => void;
  rotulo: string;
  ocupado: boolean;
  erro: string | null;
}) {
  return (
    <div className="border-b border-[#eef1f6] py-1.5">
      <span className="flex h-8 items-center gap-1">
        <input
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              aoSalvar();
            }
            if (e.key === "Escape") aoCancelar();
          }}
          maxLength={120}
          autoFocus
          disabled={ocupado}
          placeholder={rotulo}
          aria-label={rotulo}
          className="h-8 min-w-0 flex-1 rounded-md border border-azul px-2 text-[15px] outline-none ring-2 ring-azul/20"
        />
        <BotaoIcone rotulo="Salvar" icone={ICONE.ok} onClick={aoSalvar} disabled={ocupado} />
        <BotaoIcone rotulo="Cancelar" icone={ICONE.fechar} onClick={aoCancelar} />
      </span>
      {erro && <span role="alert" className="text-sm text-perigo">{erro}</span>}
    </div>
  );
}

function NovoItem({
  lista,
  cursoId,
  rotulo,
  existentes,
  aoTerminar,
}: {
  lista: Lista;
  cursoId?: string;
  rotulo: string;
  existentes: Item[];
  aoTerminar: () => void;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  function salvar() {
    const novo = nome.trim().replace(/\s+/g, " ");
    if (novo.length < 2) return setErro("Digite o nome (2 letras ou mais).");
    if (existentes.some((i) => normalizar(i.nome) === normalizar(novo))) return setErro("Já existe um item com esse nome.");
    const dados = new FormData();
    dados.set("lista", lista);
    dados.set("nome", novo);
    if (cursoId) dados.set("curso_id", cursoId);
    iniciar(async () => {
      const r = await adicionarItem({ erro: null }, dados);
      if (r.erro) return setErro(r.erro);
      // Continua aberto para incluir o próximo em sequência.
      setNome("");
      setErro(null);
    });
  }

  return <CampoNome valor={nome} aoMudar={setNome} aoSalvar={salvar} aoCancelar={aoTerminar} rotulo={rotulo} ocupado={ocupado} erro={erro} />;
}

function Linha({ lista, item, podeDesativar }: { lista: Lista; item: Item; podeDesativar: boolean }) {
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(item.nome);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  function cancelar() {
    setNome(item.nome);
    setEditando(false);
    setErro(null);
  }

  function salvar() {
    const novo = nome.trim().replace(/\s+/g, " ");
    if (novo === item.nome) return setEditando(false);
    const dados = new FormData();
    dados.set("lista", lista);
    dados.set("id", item.id);
    dados.set("nome", novo);
    iniciar(async () => {
      const r = await renomearItem({ erro: null }, dados);
      setErro(r.erro);
      if (!r.erro) setEditando(false);
    });
  }

  function alternar() {
    const dados = new FormData();
    dados.set("lista", lista);
    dados.set("id", item.id);
    dados.set("ativo", String(!item.ativo));
    iniciar(() => alternarAtivo(dados));
  }

  if (editando) {
    return (
      <li>
        <CampoNome valor={nome} aoMudar={setNome} aoSalvar={salvar} aoCancelar={cancelar} rotulo={`Novo nome para ${item.nome}`} ocupado={ocupado} erro={erro} />
      </li>
    );
  }

  return (
    <li className="group flex h-11 items-center gap-2 border-b border-[#eef1f6]">
      <button
        type="button"
        onClick={() => item.ativo && setEditando(true)}
        title={item.nome}
        className={`min-w-0 flex-1 truncate text-left text-[15px] ${item.ativo ? "hover:text-azul" : "cursor-default text-suave line-through"}`}
      >
        {item.nome}
      </button>
      <span className={`${acoesNoHover} ${ocupado ? "opacity-100" : ""}`}>
        {item.ativo ? (
          <>
            <BotaoIcone rotulo="Renomear" icone={ICONE.lapis} onClick={() => setEditando(true)} />
            {podeDesativar && <BotaoIcone rotulo="Desativar" icone={ICONE.desativar} onClick={alternar} perigo />}
          </>
        ) : (
          <BotaoIcone rotulo="Reativar" icone={ICONE.reativar} onClick={alternar} />
        )}
      </span>
    </li>
  );
}
