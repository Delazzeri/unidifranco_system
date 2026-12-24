"use client";

import { useActionState, useState, type ReactNode } from "react";
import {
  adicionarItem,
  alternarAtivo,
  renomearItem,
  type Lista,
  type Resultado,
} from "./listas-actions";
import { campo, botaoPrimario, painel, tituloPainel } from "@/components/estilos";

type Item = { id: string; nome: string; ativo: boolean };

const inicial: Resultado = { erro: null };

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
  const [estado, acao, salvando] = useActionState(adicionarItem, inicial);

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>{titulo}</h2>
        <p className="text-suave">{descricao}</p>
      </div>
      {topo}
      <ul
        className={`max-h-[28rem] overflow-y-auto ${
          colunas
            ? "grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3 [&>li]:border-b [&>li]:border-[#eef1f6]"
            : "flex flex-col divide-y divide-[#eef1f6]"
        }`}
      >
        {itens.map((item) => (
          <LinhaItem key={item.id} lista={lista} item={item} />
        ))}
        {itens.length === 0 && <li className="py-2 text-suave">{vazio}</li>}
      </ul>
      <form action={acao} className="flex flex-wrap gap-2">
        <input type="hidden" name="lista" value={lista} />
        {cursoId && <input type="hidden" name="curso_id" value={cursoId} />}
        <label className="min-w-48 flex-1">
          <span className="sr-only">Novo item em {titulo}</span>
          <input name="nome" required maxLength={80} placeholder="Adicionar novo" className={campo} />
        </label>
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando…" : "Adicionar"}
        </button>
      </form>
      {estado.erro && (
        <p role="alert" className="text-sm text-perigo">
          {estado.erro}
        </p>
      )}
    </section>
  );
}

function LinhaItem({ lista, item }: { lista: Lista; item: Item }) {
  const [editando, setEditando] = useState(false);
  const [estado, acao, salvando] = useActionState(
    async (prev: Resultado, formData: FormData) => {
      const r = await renomearItem(prev, formData);
      if (!r.erro) setEditando(false);
      return r;
    },
    inicial,
  );

  if (editando) {
    return (
      <li className="py-2">
        <form action={acao} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="lista" value={lista} />
          <input type="hidden" name="id" value={item.id} />
          <label className="min-w-48 flex-1">
            <span className="sr-only">Novo nome</span>
            <input name="nome" defaultValue={item.nome} required maxLength={80} className={campo} autoFocus />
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
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <span className={item.ativo ? "font-semibold" : "text-suave line-through"}>{item.nome}</span>
      <span className="flex items-center gap-4 text-sm">
        <button type="button" onClick={() => setEditando(true)} className="font-semibold text-azul hover:underline">
          Renomear
        </button>
        <form action={alternarAtivo}>
          <input type="hidden" name="lista" value={lista} />
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="ativo" value={String(!item.ativo)} />
          <button type="submit" className="font-semibold text-suave hover:text-marinho hover:underline">
            {item.ativo ? "Desativar" : "Reativar"}
          </button>
        </form>
      </span>
    </li>
  );
}
