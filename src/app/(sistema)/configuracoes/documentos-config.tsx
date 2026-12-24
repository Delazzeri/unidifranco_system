"use client";

import { useActionState } from "react";
import { adicionarTipoDocumento, alternarObrigatorio, type Resultado } from "./listas-actions";
import { campo, botaoPrimario, painel, tituloPainel } from "@/components/estilos";

type Tipo = { id: string; nome: string; obrigatorio: boolean };

export function DocumentosConfig({ tipos }: { tipos: Tipo[] }) {
  const [estado, acao, salvando] = useActionState(adicionarTipoDocumento, { erro: null } as Resultado);

  return (
    <section className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>Documentos do aluno</h2>
        <p className="text-suave">
          Marque os obrigatórios: eles aparecem como pendência na ficha até serem anexados.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-[#eef1f6]">
        {tipos.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
            <span>{t.nome}</span>
            <form action={alternarObrigatorio}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="obrigatorio" value={String(!t.obrigatorio)} />
              <button
                type="submit"
                aria-pressed={t.obrigatorio}
                className={`rounded-md px-2.5 py-1 text-sm font-semibold ${
                  t.obrigatorio ? "bg-alerta-claro text-alerta" : "bg-fundo text-suave hover:text-marinho"
                }`}
              >
                {t.obrigatorio ? "Obrigatório" : "Opcional"}
              </button>
            </form>
          </li>
        ))}
      </ul>
      <form action={acao} className="flex flex-wrap items-center gap-2">
        <label className="min-w-48 flex-1">
          <span className="sr-only">Novo tipo de documento</span>
          <input name="nome" required maxLength={120} placeholder="Novo tipo de documento" className={campo} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="obrigatorio" className="h-4 w-4 accent-azul" />
          Obrigatório
        </label>
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          Adicionar
        </button>
      </form>
      {estado.erro && <p role="alert" className="text-sm text-perigo">{estado.erro}</p>}
    </section>
  );
}
