"use client";

import { useState, useTransition, type ReactNode } from "react";
import { adicionarItem, excluirItem, mudarModalidade, renomearItem, type Lista } from "./listas-actions";
import { painel } from "@/components/estilos";
import { BotaoIcone, CabecalhoCard, ICONE, classeAcoes, ehCelular, useSegurar } from "./pecas";

type Item = { id: string; nome: string; ativo: boolean; tem_plataforma?: boolean; tem_prova_unica?: boolean };

const MODALIDADES = [
  { campo: "tem_plataforma", rotulo: "Plataforma", longo: "Acesso à plataforma" },
  { campo: "tem_prova_unica", rotulo: "Prova única", longo: "Somente prova única" },
] as const;

// Compara sem acento e sem diferença de maiúsculas ("pos" acha "Pós").
function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

// Lista editável: "+" ao lado do título abre a inclusão; busca só em lista longa;
// ações (renomear, excluir com confirmação) em ícones que aparecem ao passar o mouse.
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
  modalidades = false,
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
  /** Instituições: marcas de acesso à plataforma e prova única. */
  modalidades?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [incluindo, setIncluindo] = useState(false);
  const [editarTudo, setEditarTudo] = useState(false);

  const termo = normalizar(busca);
  const filtra = (i: Item) => !termo || normalizar(i.nome).includes(termo);
  const visiveis = itens.filter(filtra);
  const grade = `grid grid-cols-1 gap-x-6 ${colunas ? "sm:grid-cols-2" : ""}`;

  return (
    <section className={`${painel} flex min-w-0 flex-col gap-4`}>
      <CabecalhoCard
        titulo={titulo}
        descricao={descricao}
        rotuloNovo={rotuloNovo}
        aoAdicionar={() => setIncluindo(true)}
        editando={editarTudo}
        aoEditar={itens.length > 0 ? () => setEditarTudo((v) => !v) : undefined}
      />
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

      {incluindo && <NovoItem lista={lista} cursoId={cursoId} modalidades={modalidades} rotulo={rotuloNovo} existentes={itens} aoTerminar={() => setIncluindo(false)} />}

      <ul className={`${grade} max-h-[26rem] content-start overflow-y-auto`}>
        {visiveis.map((item) => (
          <Linha key={item.id} lista={lista} item={item} editarTudo={editarTudo} modalidades={modalidades} />
        ))}
        {visiveis.length === 0 && !incluindo && <li className="py-2 text-sm text-suave">{termo ? "Nada encontrado." : vazio}</li>}
      </ul>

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
  modalidades,
}: {
  lista: Lista;
  cursoId?: string;
  modalidades?: boolean;
  rotulo: string;
  existentes: Item[];
  aoTerminar: () => void;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const [marcas, setMarcas] = useState({ tem_plataforma: true, tem_prova_unica: false });

  function salvar() {
    const novo = nome.trim().replace(/\s+/g, " ");
    if (novo.length < 2) return setErro("Digite o nome (2 letras ou mais).");
    if (modalidades && !marcas.tem_plataforma && !marcas.tem_prova_unica) return setErro("Marque ao menos uma modalidade.");
    if (existentes.some((i) => normalizar(i.nome) === normalizar(novo))) return setErro("Já existe um item com esse nome.");
    const dados = new FormData();
    dados.set("lista", lista);
    dados.set("nome", novo);
    if (cursoId) dados.set("curso_id", cursoId);
    if (modalidades) for (const m of MODALIDADES) if (marcas[m.campo]) dados.set(m.campo, "on");
    iniciar(async () => {
      const r = await adicionarItem({ erro: null }, dados);
      if (r.erro) return setErro(r.erro);
      // Continua aberto para incluir o próximo em sequência.
      setNome("");
      setErro(null);
    });
  }

  const campoNome = <CampoNome valor={nome} aoMudar={setNome} aoSalvar={salvar} aoCancelar={aoTerminar} rotulo={rotulo} ocupado={ocupado} erro={erro} />;
  if (!modalidades) return campoNome;
  return (
    <div>
      {campoNome}
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-[#eef1f6] px-1 py-2 text-[15px]">
        {MODALIDADES.map((m) => (
          <label key={m.campo} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={marcas[m.campo]}
              onChange={(e) => setMarcas((v) => ({ ...v, [m.campo]: e.target.checked }))}
              className="h-4 w-4 accent-azul"
            />
            {m.longo}
          </label>
        ))}
      </div>
    </div>
  );
}

function Linha({ lista, item, editarTudo, modalidades }: { lista: Lista; item: Item; editarTudo: boolean; modalidades?: boolean }) {
  const segurar = useSegurar<HTMLLIElement>();
  const acoes = editarTudo || segurar.segurado;
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [nome, setNome] = useState(item.nome);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  function abrirEdicao() {
    if (segurar.ignorarClique()) return;
    // No celular, tocar no nome só renomeia com as ações à mostra (modo de edição ou linha segurada).
    if (ehCelular() && !acoes) return;
    segurar.soltar();
    setEditando(true);
  }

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

  function alternar(campo: (typeof MODALIDADES)[number]["campo"]) {
    setErro(null);
    iniciar(async () => {
      const r = await mudarModalidade(item.id, campo, !item[campo]);
      setErro(r.erro);
    });
  }

  function excluir() {
    setErro(null);
    iniciar(async () => {
      const r = await excluirItem(lista, item.id);
      setErro(r.erro);
      setConfirmando(false);
    });
  }

  if (editando) {
    return (
      <li>
        <CampoNome valor={nome} aoMudar={setNome} aoSalvar={salvar} aoCancelar={cancelar} rotulo={`Novo nome para ${item.nome}`} ocupado={ocupado} erro={erro} />
      </li>
    );
  }

  if (confirmando) {
    return (
      <li className="flex min-h-11 flex-wrap items-center gap-2 border-b border-[#eef1f6] bg-perigo-claro/60 px-2 py-1.5">
        <span className="min-w-0 flex-1 text-[15px]">
          Excluir <b>{item.nome}</b>?
        </span>
        <button type="button" onClick={excluir} disabled={ocupado} className="h-8 rounded-lg bg-perigo px-3 text-sm font-semibold text-white hover:bg-[#962020] disabled:opacity-60">
          {ocupado ? "Excluindo…" : "Excluir"}
        </button>
        <button type="button" onClick={() => setConfirmando(false)} disabled={ocupado} className="h-8 rounded-lg px-3 text-sm font-semibold text-suave hover:bg-white">
          Cancelar
        </button>
      </li>
    );
  }

  return (
    <li {...segurar.props} className={`select-none border-b border-[#eef1f6] [-webkit-touch-callout:none] ${segurar.segurado ? "rounded-lg bg-azul-claro/60" : ""}`}>
      <div className="group flex h-11 items-center gap-2 px-1">
        <button type="button" onClick={abrirEdicao} title={item.nome} className="min-w-0 flex-1 truncate text-left text-[15px] md:hover:text-azul">
          {item.nome}
        </button>
        {modalidades &&
          MODALIDADES.map((m) => (
            <button
              key={m.campo}
              type="button"
              role="checkbox"
              onClick={() => alternar(m.campo)}
              disabled={ocupado}
              aria-checked={!!item[m.campo]}
              title={`${m.longo}: ${item[m.campo] ? "sim (toque para tirar)" : "não (toque para marcar)"}`}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-1 py-0.5 text-[13px] hover:bg-fundo ${item[m.campo] ? "font-semibold text-tinta" : "text-suave"}`}
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 items-center justify-center rounded border ${item[m.campo] ? "border-azul bg-azul text-white" : "border-[#b7c1d3] bg-white"}`}
              >
                {item[m.campo] && (
                  <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                    <path d="m3.5 8.5 3 3 6-7" />
                  </svg>
                )}
              </span>
              {m.rotulo}
            </button>
          ))}
        <span className={`${classeAcoes(acoes)} ${ocupado ? "opacity-100" : ""}`}>
          <BotaoIcone rotulo="Renomear" icone={ICONE.lapis} onClick={() => { segurar.soltar(); setEditando(true); }} />
          <BotaoIcone rotulo="Excluir" icone={ICONE.lixeira} onClick={() => { segurar.soltar(); setConfirmando(true); }} perigo />
        </span>
      </div>
      {erro && (
        <p role="alert" className="mb-2 flex items-start gap-2 rounded-lg bg-perigo-claro px-3 py-2 text-sm text-perigo">
          <span className="flex-1">{erro}</span>
          <button type="button" onClick={() => setErro(null)} aria-label="Fechar aviso" className="font-bold">
            ×
          </button>
        </p>
      )}
    </li>
  );
}
