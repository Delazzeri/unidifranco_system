"use client";

import { useActionState, useState, useTransition } from "react";
import { alternarExigencia, salvarExigencia, type Resultado } from "./listas-actions";
import { campo, botaoPrimario, botaoSecundario, painel } from "@/components/estilos";
import type { Exigencia } from "@/lib/exigencias";
import { ListaEditavel } from "./lista-editavel";
import { BotaoIcone, CabecalhoCard, ICONE, acoesNoHover } from "./pecas";

type Tipo = { id: string; nome: string };
type Curso = { id: string; nome: string };

const inicial: Resultado = { erro: null };

// Documentos que podem ser anexados na ficha (lista livre; não se desativa, só renomeia).
export function DocumentosConfig({ tipos }: { tipos: Tipo[] }) {
  return (
    <ListaEditavel
      lista="tipos_documento"
      titulo="Documentos do aluno"
      descricao="Tudo o que pode ser anexado na ficha. Quais são exigidos fica no quadro ao lado."
      rotuloNovo="Novo documento"
      itens={tipos.map((t) => ({ ...t, ativo: true }))}
      podeDesativar={false}
    />
  );
}

// Exigências: o que cada curso pede. Uma exigência é cumprida por qualquer um dos documentos aceitos.
export function ExigenciasConfig({ exigencias, tipos, cursos }: { exigencias: Exigencia[]; tipos: Tipo[]; cursos: Curso[] }) {
  const [criando, setCriando] = useState(false);
  const nomeTipo = new Map(tipos.map((t) => [t.id, t.nome]));
  const nomeCurso = new Map(cursos.map((c) => [c.id, c.nome]));
  const ativas = exigencias.filter((e) => e.ativo);
  const inativas = exigencias.filter((e) => !e.ativo);
  const linha = (e: Exigencia) => (
    <LinhaExigencia key={e.id} exigencia={e} tipos={tipos} cursos={cursos} nomeTipo={nomeTipo} nomeCurso={nomeCurso} />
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
      />
      {criando && <FormExigencia tipos={tipos} cursos={cursos} aoTerminar={() => setCriando(false)} />}
      <ul className="flex flex-col">
        {ativas.map(linha)}
        {ativas.length === 0 && !criando && <li className="py-2 text-sm text-suave">Nenhuma exigência ainda.</li>}
      </ul>
      {inativas.length > 0 && (
        <details className="border-t border-[#eef1f6] pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-suave hover:text-marinho">Desativadas ({inativas.length})</summary>
          <ul className="mt-1 flex flex-col">{inativas.map(linha)}</ul>
        </details>
      )}
    </section>
  );
}

function LinhaExigencia({
  exigencia: e,
  tipos,
  cursos,
  nomeTipo,
  nomeCurso,
}: {
  exigencia: Exigencia;
  tipos: Tipo[];
  cursos: Curso[];
  nomeTipo: Map<string, string>;
  nomeCurso: Map<string, string>;
}) {
  const [editando, setEditando] = useState(false);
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

  function alternar() {
    const dados = new FormData();
    dados.set("id", e.id);
    dados.set("ativo", String(!e.ativo));
    iniciar(() => alternarExigencia(dados));
  }

  return (
    <li className="group flex items-start justify-between gap-3 border-b border-[#eef1f6] py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={e.ativo ? "font-semibold" : "font-semibold text-suave line-through"}>{e.nome}</span>
        <span className="text-sm text-suave">
          {onde || "nenhum curso"} · {aceitos.length > 1 ? "serve " : ""}
          {aceitos.join(", ")}
        </span>
      </div>
      <span className={`${acoesNoHover} ${ocupado ? "opacity-100" : ""}`}>
        {e.ativo ? (
          <>
            <BotaoIcone rotulo="Editar" icone={ICONE.lapis} onClick={() => setEditando(true)} />
            <BotaoIcone rotulo="Desativar" icone={ICONE.desativar} onClick={alternar} perigo />
          </>
        ) : (
          <BotaoIcone rotulo="Reativar" icone={ICONE.reativar} onClick={alternar} />
        )}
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
