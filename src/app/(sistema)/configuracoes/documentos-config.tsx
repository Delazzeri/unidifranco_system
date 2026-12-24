"use client";

import { useActionState, useState } from "react";
import {
  adicionarTipoDocumento,
  alternarExigencia,
  renomearTipoDocumento,
  salvarExigencia,
  type Resultado,
} from "./listas-actions";
import { campo, botaoPrimario, botaoSecundario, painel, tituloPainel } from "@/components/estilos";
import type { Exigencia } from "@/lib/exigencias";

type Tipo = { id: string; nome: string };
type Curso = { id: string; nome: string };

const inicial: Resultado = { erro: null };

// Documentos que podem ser anexados na ficha (lista livre).
export function DocumentosConfig({ tipos }: { tipos: Tipo[] }) {
  const [estado, acao, salvando] = useActionState(adicionarTipoDocumento, inicial);

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>Documentos do aluno</h2>
        <p className="text-suave">Tudo o que pode ser anexado na ficha. Quais são exigidos fica no quadro ao lado.</p>
      </div>
      <ul className="flex flex-col divide-y divide-[#eef1f6]">
        {tipos.map((t) => (
          <LinhaTipo key={t.id} tipo={t} />
        ))}
      </ul>
      <form action={acao} className="flex flex-wrap gap-2">
        <label className="min-w-48 flex-1">
          <span className="sr-only">Nome do novo documento</span>
          <input name="nome" required maxLength={120} placeholder="Novo documento" className={campo} />
        </label>
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          Adicionar
        </button>
      </form>
      {estado.erro && <p role="alert" className="text-sm text-perigo">{estado.erro}</p>}
    </section>
  );
}

function LinhaTipo({ tipo }: { tipo: Tipo }) {
  const [editando, setEditando] = useState(false);
  const [estado, acao, salvando] = useActionState(async (prev: Resultado, fd: FormData) => {
    const r = await renomearTipoDocumento(prev, fd);
    if (!r.erro) setEditando(false);
    return r;
  }, inicial);

  if (editando) {
    return (
      <li className="py-2">
        <form action={acao} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={tipo.id} />
          <label className="min-w-48 flex-1">
            <span className="sr-only">Novo nome</span>
            <input name="nome" defaultValue={tipo.nome} required maxLength={120} className={campo} autoFocus />
          </label>
          <button type="submit" disabled={salvando} className="font-semibold text-azul hover:underline">
            Salvar
          </button>
          <button type="button" onClick={() => setEditando(false)} className="text-suave hover:underline">
            Cancelar
          </button>
        </form>
        {estado.erro && <p role="alert" className="mt-1 text-sm text-perigo">{estado.erro}</p>}
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-2 py-2">
      <span>{tipo.nome}</span>
      <button type="button" onClick={() => setEditando(true)} className="text-sm font-semibold text-azul hover:underline">
        Renomear
      </button>
    </li>
  );
}

// Exigências: o que cada curso pede. Uma exigência é cumprida por qualquer um dos documentos aceitos.
export function ExigenciasConfig({ exigencias, tipos, cursos }: { exigencias: Exigencia[]; tipos: Tipo[]; cursos: Curso[] }) {
  const [criando, setCriando] = useState(false);
  const nomeTipo = new Map(tipos.map((t) => [t.id, t.nome]));
  const nomeCurso = new Map(cursos.map((c) => [c.id, c.nome]));

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>Documentos exigidos</h2>
        <p className="text-suave">
          O que cada curso pede. Se mais de um documento serve (ex.: CPF, RG ou CNH), marque todos: basta o aluno
          entregar um. Enquanto faltar, a exigência aparece como <b className="text-alerta">pendente</b> na ficha e no
          acompanhamento.
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {exigencias.map((e) => (
          <LinhaExigencia key={e.id} exigencia={e} tipos={tipos} cursos={cursos} nomeTipo={nomeTipo} nomeCurso={nomeCurso} />
        ))}
        {exigencias.length === 0 && <li className="text-suave">Nenhuma exigência ainda.</li>}
      </ul>
      {criando ? (
        <FormExigencia tipos={tipos} cursos={cursos} aoTerminar={() => setCriando(false)} />
      ) : (
        <button type="button" onClick={() => setCriando(true)} className={`${botaoSecundario} self-start`}>
          + Nova exigência
        </button>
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
  if (editando) {
    return (
      <li>
        <FormExigencia exigencia={e} tipos={tipos} cursos={cursos} aoTerminar={() => setEditando(false)} />
      </li>
    );
  }
  const aceitos = e.tipos.map((t) => nomeTipo.get(t)).filter(Boolean).sort();
  const onde = e.todos_cursos ? "Todos os cursos" : e.cursos.map((c) => nomeCurso.get(c)).filter(Boolean).sort().join(", ");

  return (
    <li className={`flex flex-wrap items-start justify-between gap-3 rounded-xl p-3 ${e.ativo ? "bg-fundo" : "bg-fundo/50"}`}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className={e.ativo ? "font-bold" : "font-bold text-suave line-through"}>{e.nome}</span>
        <span className="text-sm">
          <span className="text-suave">Para:</span> {onde || "nenhum curso"}
        </span>
        <span className="text-sm">
          <span className="text-suave">{aceitos.length > 1 ? "Serve um destes:" : "Documento:"}</span> {aceitos.join(" · ")}
        </span>
      </div>
      <span className="flex items-center gap-4 text-sm">
        <button type="button" onClick={() => setEditando(true)} className="font-semibold text-azul hover:underline">
          Editar
        </button>
        <form action={alternarExigencia}>
          <input type="hidden" name="id" value={e.id} />
          <input type="hidden" name="ativo" value={String(!e.ativo)} />
          <button type="submit" className="font-semibold text-suave hover:text-marinho hover:underline">
            {e.ativo ? "Desativar" : "Reativar"}
          </button>
        </form>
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
