"use client";

import { useActionState, useRef } from "react";
import { excluirAluno, type EstadoExclusao } from "./actions";
import { propsSemSalvar } from "@/components/campo-senha";
import { botaoSecundario, campo, rotulo } from "@/components/estilos";

export function ExcluirAluno({ alunoId, nome }: { alunoId: string; nome: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [estado, acao, excluindo] = useActionState(excluirAluno, { erro: null } as EstadoExclusao);

  return (
    <>
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className="w-full rounded-2xl bg-perigo px-5 py-4 font-titulo text-lg font-semibold text-white hover:bg-[#962020]"
      >
        Excluir aluno
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby="titulo-excluir"
        className="m-auto w-[min(92vw,440px)] rounded-2xl p-0 backdrop:bg-tinta/50"
      >
        <form action={acao} className="flex flex-col gap-4 p-6">
          <input type="hidden" name="aluno_id" value={alunoId} />
          <h2 id="titulo-excluir" className="font-titulo text-xl font-semibold text-perigo">
            Excluir {nome}?
          </h2>
          <p>
            Apaga o aluno, as matrículas, os documentos, as fotos e o histórico dele. A pasta no
            Drive vai para a lixeira. <b>Não dá para desfazer.</b>
          </p>
          <p className="text-sm text-suave">
            Fica anotado no registro de atividades quem excluiu e quando. Para um aluno real que
            desistiu, prefira mudar a situação para “Cancelado”.
          </p>
          <label className={rotulo}>
            Senha de exclusão
            <input name="senha" required {...propsSemSalvar(true)} className={campo} />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="confirmo" required className="h-4 w-4 accent-perigo" />
            Entendo que a exclusão é definitiva
          </label>
          {estado.erro && (
            <p role="alert" className="rounded-lg bg-perigo-claro p-2.5 font-semibold text-perigo">
              {estado.erro}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => dialogo.current?.close()} className={botaoSecundario}>
              Cancelar
            </button>
            <button
              type="submit"
              disabled={excluindo}
              className="inline-flex h-11 items-center rounded-lg bg-perigo px-5 font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {excluindo ? "Excluindo…" : "Excluir definitivamente"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
