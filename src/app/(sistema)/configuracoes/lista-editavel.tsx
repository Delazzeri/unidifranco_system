"use client";

import { useState, useTransition, type ReactNode } from "react";
import { adicionarItem, alternarAtivo, renomearItem, type Lista } from "./listas-actions";
import { painel, tituloPainel } from "@/components/estilos";

type Item = { id: string; nome: string; ativo: boolean };

// Compara sem acento e sem diferença de maiúsculas ("pos" acha "Pós").
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Lista editável: busca e inclusão num campo só; ações (renomear, desativar) aparecem em ícones ao passar o mouse.
export function ListaEditavel({
  lista,
  titulo,
  descricao,
  itens,
  cursoId,
  topo,
  vazio = "Nenhum item ainda.",
  colunas = false,
}: {
  lista: Lista;
  titulo: string;
  descricao: string;
  itens: Item[];
  cursoId?: string;
  topo?: ReactNode;
  vazio?: string;
  colunas?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  const termo = normalizar(busca);
  const ativos = itens.filter((i) => i.ativo && (!termo || normalizar(i.nome).includes(termo)));
  const inativos = itens.filter((i) => !i.ativo && (!termo || normalizar(i.nome).includes(termo)));
  const nomeNovo = busca.trim().replace(/\s+/g, " ");
  const jaExiste = itens.some((i) => normalizar(i.nome) === termo);
  const podeAdicionar = nomeNovo.length >= 2 && !jaExiste;

  function adicionar() {
    if (!podeAdicionar || salvando) return;
    const dados = new FormData();
    dados.set("lista", lista);
    dados.set("nome", nomeNovo);
    if (cursoId) dados.set("curso_id", cursoId);
    iniciar(async () => {
      const r = await adicionarItem({ erro: null }, dados);
      setErro(r.erro);
      if (!r.erro) setBusca("");
    });
  }

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>{titulo}</h2>
        <p className="text-suave">{descricao}</p>
      </div>
      {topo}

      <div className="relative max-w-md">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-suave" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setErro(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              adicionar();
            }
          }}
          maxLength={120}
          placeholder="Buscar ou adicionar…"
          aria-label={`Buscar ou adicionar em ${titulo}`}
          className="h-10 w-full rounded-lg border border-[#cfd7e4] bg-white pl-9 pr-3 text-[15px] outline-none focus:border-azul focus:ring-2 focus:ring-azul/25"
        />
      </div>
      {podeAdicionar && (
        <button
          type="button"
          onClick={adicionar}
          disabled={salvando}
          className="-mt-2 self-start rounded-lg px-2 py-1 text-sm font-semibold text-azul hover:bg-azul-claro disabled:text-suave"
        >
          {salvando ? "Adicionando…" : `+ Adicionar “${nomeNovo}”`}
        </button>
      )}
      {erro && <p role="alert" className="-mt-2 text-sm text-perigo">{erro}</p>}

      <ul className={`grid max-h-[26rem] content-start gap-x-6 overflow-y-auto ${colunas ? "sm:grid-cols-2" : ""}`}>
        {ativos.map((item) => (
          <Linha key={item.id} lista={lista} item={item} />
        ))}
        {ativos.length === 0 && (
          <li className="py-2 text-sm text-suave">{termo ? "Nada encontrado." : vazio}</li>
        )}
      </ul>

      {inativos.length > 0 && (
        <details className="border-t border-[#eef1f6] pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-suave hover:text-marinho">
            Desativados ({inativos.length})
          </summary>
          <ul className={`mt-1 grid gap-x-6 ${colunas ? "sm:grid-cols-2" : ""}`}>
            {inativos.map((item) => (
              <Linha key={item.id} lista={lista} item={item} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const ICONE = {
  lapis: "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z",
  desativar: "M12 2v10M18.36 6.64a9 9 0 1 1-12.73 0",
  reativar: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5",
  ok: "M20 6 9 17l-5-5",
  fechar: "M18 6 6 18M6 6l12 12",
};

function BotaoIcone({ rotulo, icone, onClick, perigo, tipo = "button" }: { rotulo: string; icone: string; onClick?: () => void; perigo?: boolean; tipo?: "button" | "submit" }) {
  return (
    <button
      type={tipo}
      onClick={onClick}
      title={rotulo}
      aria-label={rotulo}
      className={`flex h-8 w-8 items-center justify-center rounded-lg text-suave ${perigo ? "hover:bg-perigo-claro hover:text-perigo" : "hover:bg-azul-claro hover:text-azul"}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={icone} />
      </svg>
    </button>
  );
}

function Linha({ lista, item }: { lista: Lista; item: Item }) {
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(item.nome);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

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
      <li className="border-b border-[#eef1f6] py-1.5">
        <span className="flex h-8 items-center gap-1">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                salvar();
              }
              if (e.key === "Escape") {
                setNome(item.nome);
                setEditando(false);
              }
            }}
            maxLength={120}
            autoFocus
            disabled={salvando}
            aria-label={`Novo nome para ${item.nome}`}
            className="h-8 min-w-0 flex-1 rounded-md border border-azul px-2 text-[15px] outline-none ring-2 ring-azul/20"
          />
          <BotaoIcone rotulo="Salvar" icone={ICONE.ok} onClick={salvar} />
          <BotaoIcone
            rotulo="Cancelar"
            icone={ICONE.fechar}
            onClick={() => {
              setNome(item.nome);
              setEditando(false);
              setErro(null);
            }}
          />
        </span>
        {erro && <span role="alert" className="text-sm text-perigo">{erro}</span>}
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
      <span className={`flex shrink-0 items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 ${salvando ? "opacity-100" : ""}`}>
        {item.ativo ? (
          <>
            <BotaoIcone rotulo="Renomear" icone={ICONE.lapis} onClick={() => setEditando(true)} />
            <BotaoIcone rotulo="Desativar" icone={ICONE.desativar} onClick={alternar} perigo />
          </>
        ) : (
          <BotaoIcone rotulo="Reativar" icone={ICONE.reativar} onClick={alternar} />
        )}
      </span>
    </li>
  );
}
