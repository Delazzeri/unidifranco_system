"use client";

import { useActionState, useState, useTransition } from "react";
import { excluirExigencia, salvarExigencia, type Resultado } from "./listas-actions";
import { campo, botaoPrimario, botaoSecundario, painel } from "@/components/estilos";
import type { Exigencia } from "@/lib/exigencias";
import { ListaEditavel } from "./lista-editavel";
import { BotaoIcone, CabecalhoCard, ICONE, classeAcoes, useSegurar } from "./pecas";

type Tipo = { id: string; nome: string };
type Curso = { id: string; nome: string };

const inicial: Resultado = { erro: null };

// Documentos que podem ser anexados na ficha (lista livre; só sai se não estiver em uso).
export function DocumentosConfig({ tipos }: { tipos: Tipo[] }) {
  return (
    <ListaEditavel
      lista="tipos_documento"
      titulo="Documentos do aluno"
      descricao="Tudo o que pode ser anexado na ficha. Quais são exigidos fica no quadro ao lado."
      rotuloNovo="Novo documento"
      itens={tipos.map((t) => ({ ...t, ativo: true }))}
    />
  );
}

// Exigências: o que cada curso pede. Uma exigência é cumprida por qualquer um dos documentos aceitos.
export function ExigenciasConfig({ exigencias, tipos, cursos }: { exigencias: Exigencia[]; tipos: Tipo[]; cursos: Curso[] }) {
  const [criando, setCriando] = useState(false);
  const [editarTudo, setEditarTudo] = useState(false);
  const nomeTipo = new Map(tipos.map((t) => [t.id, t.nome]));
  const nomeCurso = new Map(cursos.map((c) => [c.id, c.nome]));
  const ativas = exigencias;
  const linha = (e: Exigencia) => (
    <LinhaExigencia key={e.id} editarTudo={editarTudo} exigencia={e} tipos={tipos} cursos={cursos} nomeTipo={nomeTipo} nomeCurso={nomeCurso} />
  );

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <CabecalhoCard
        titulo="Documentos exigidos"
        descricao={
          <>
            O que cada curso pede. Se mais de um documento serve (ex.: CPF, RG ou CNH), basta o aluno entregar um.
            Enquanto faltar, aparece como <b className="text-alerta">pendente</b>.
          </>
        }
        rotuloNovo="Nova exigência"
        aoAdicionar={() => setCriando(true)}
        editando={editarTudo}
        aoEditar={exigencias.length > 0 ? () => setEditarTudo((v) => !v) : undefined}
      />
      {criando && <FormExigencia tipos={tipos} cursos={cursos} aoTerminar={() => setCriando(false)} />}
      <ul className="flex flex-col">
        {ativas.map(linha)}
        {ativas.length === 0 && !criando && <li className="py-2 text-sm text-suave">Nenhuma exigência ainda.</li>}
      </ul>
    </section>
  );
}

function LinhaExigencia({
  editarTudo,
  exigencia: e,
  tipos,
  cursos,
  nomeTipo,
  nomeCurso,
}: {
  editarTudo: boolean;
  exigencia: Exigencia;
  tipos: Tipo[];
  cursos: Curso[];
  nomeTipo: Map<string, string>;
  nomeCurso: Map<string, string>;
}) {
  const segurar = useSegurar<HTMLLIElement>();
  const acoes = editarTudo || segurar.segurado;
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  if (editando) {
    return (
      <li className="py-2">
        <FormExigencia exigencia={e} tipos={tipos} cursos={cursos} aoTerminar={() => setEditando(false)} />
      </li>
    );
  }
  const aceitos = e.tipos.map((t) => nomeTipo.get(t)).filter(Boolean).sort();
  const onde = e.todos_cursos ? "Todos os cursos" : e.cursos.map((c) => nomeCurso.get(c)).filter(Boolean).sort().join(", ");

  function excluir() {
    iniciar(async () => {
      const r = await excluirExigencia(e.id);
      setErro(r.erro);
      setConfirmando(false);
    });
  }

  if (confirmando) {
    return (
      <li className="flex flex-wrap items-center gap-2 border-b border-[#eef1f6] bg-perigo-claro/60 px-2 py-3">
        <span className="min-w-0 flex-1">
          Excluir a exigência <b>{e.nome}</b>? Ela deixa de aparecer como pendência nas fichas.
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
    <li
      {...segurar.props}
      className={`group flex select-none items-start justify-between gap-3 border-b border-[#eef1f6] px-1 py-3 [-webkit-touch-callout:none] ${segurar.segurado ? "rounded-lg bg-azul-claro/60" : ""}`}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="break-words font-semibold">{e.nome}</span>
        <span className="break-words text-sm text-suave">
          {onde || "nenhum curso"} · {aceitos.length > 1 ? "serve " : ""}
          {aceitos.join(", ")}
        </span>
        {erro && <span role="alert" className="text-sm font-semibold text-perigo">{erro}</span>}
      </div>
      <span className={`${classeAcoes(acoes)} ${ocupado ? "opacity-100" : ""}`}>
        <BotaoIcone rotulo="Editar" icone={ICONE.lapis} onClick={() => { segurar.soltar(); setEditando(true); }} />
        <BotaoIcone rotulo="Excluir" icone={ICONE.lixeira} onClick={() => { segurar.soltar(); setConfirmando(true); }} perigo />
      </span>
    </li>
  );
}

function FormExigencia({
  exigencia,
  tipos,
  cursos,
  aoTerminar,
}: {
  exigencia?: Exigencia;
  tipos: Tipo[];
  cursos: Curso[];
  aoTerminar: () => void;
}) {
  const [todos, setTodos] = useState(exigencia?.todos_cursos ?? false);
  const [estado, acao, salvando] = useActionState(async (prev: Resultado, fd: FormData) => {
    const r = await salvarExigencia(prev, fd);
    if (!r.erro) aoTerminar();
    return r;
  }, inicial);

  return (
    <form action={acao} className="flex flex-col gap-4 rounded-xl border border-[#cfd7e4] p-4">
      {exigencia && <input type="hidden" name="id" value={exigencia.id} />}
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#33405f]">
        Nome da exigência
        <input
          name="nome"
          defaultValue={exigencia?.nome}
          required
          maxLength={120}
          placeholder="Ex.: Comprovante do ensino fundamental"
          className={campo}
          autoFocus
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold text-[#33405f]">Vale para</legend>
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          <label className="flex items-center gap-2">
            <input type="radio" name="abrangencia" value="todos" checked={todos} onChange={() => setTodos(true)} className="h-4 w-4 accent-azul" />
            Todos os cursos
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="abrangencia" value="escolhidos" checked={!todos} onChange={() => setTodos(false)} className="h-4 w-4 accent-azul" />
            Só os cursos marcados
          </label>
        </span>
        {!todos && (
          <span className="grid gap-x-4 gap-y-1 rounded-lg bg-fundo p-3 sm:grid-cols-2">
            {cursos.map((c) => (
              <label key={c.id} className="flex items-center gap-2">
                <input type="checkbox" name="cursos" value={c.id} defaultChecked={exigencia?.cursos.includes(c.id)} className="h-4 w-4 accent-azul" />
                {c.nome}
              </label>
            ))}
          </span>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold text-[#33405f]">Documentos que cumprem (basta um)</legend>
        <span className="grid gap-x-4 gap-y-1 rounded-lg bg-fundo p-3 sm:grid-cols-2">
          {tipos.map((t) => (
            <label key={t.id} className="flex items-center gap-2">
              <input type="checkbox" name="tipos" value={t.id} defaultChecked={exigencia?.tipos.includes(t.id)} className="h-4 w-4 accent-azul" />
              {t.nome}
            </label>
          ))}
        </span>
      </fieldset>

      {estado.erro && <p role="alert" className="text-sm text-perigo">{estado.erro}</p>}
      <span className="flex flex-wrap gap-3">
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando…" : "Salvar exigência"}
        </button>
        <button type="button" onClick={aoTerminar} className={botaoSecundario}>
          Cancelar
        </button>
      </span>
    </form>
  );
}
