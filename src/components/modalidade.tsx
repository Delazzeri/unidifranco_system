"use client";

import { useState } from "react";
import { CampoData } from "@/components/campo-data";
import { PROVAS } from "@/lib/formatos";

export type InstituicaoModalidade = { id: string; nome: string; tem_plataforma: boolean; tem_prova_unica: boolean };
export type Modo = "plataforma" | "prova_unica";

export const MODOS: Record<Modo, string> = { plataforma: "Acesso à plataforma", prova_unica: "Somente prova única" };

/** Modalidades que a instituição oferece (instituição desconhecida = só plataforma, como era antes). */
export function modosDa(inst: InstituicaoModalidade | undefined): Modo[] {
  if (!inst) return [];
  const modos: Modo[] = [];
  if (inst.tem_plataforma) modos.push("plataforma");
  if (inst.tem_prova_unica) modos.push("prova_unica");
  return modos;
}

// Instituição escolhida e modalidade da matrícula: com uma só modalidade ela vem direto; com as duas, escolhe-se uma.
export function useModalidade(instituicoes: InstituicaoModalidade[], inicial: { instituicaoId: string; modo: Modo | "" }) {
  const [instituicaoId, setInstituicaoId] = useState(inicial.instituicaoId);
  const [escolha, setEscolha] = useState<Modo | "">(inicial.modo);
  const modos = modosDa(instituicoes.find((i) => i.id === instituicaoId));
  const modo: Modo | "" = modos.length === 1 ? modos[0] : modos.includes(escolha as Modo) ? (escolha as Modo) : "";
  return {
    instituicaoId,
    mudarInstituicao: (id: string) => {
      setInstituicaoId(id);
      setEscolha("");
    },
    modos,
    modo,
    setModo: setEscolha,
    /** Restaura de um rascunho, sem limpar a modalidade escolhida. */
    restaurar: (id: string, m: Modo | "") => {
      setInstituicaoId(id);
      setEscolha(m);
    },
    provaUnica: modo === "prova_unica",
  };
}

/** Campo "modo" do formulário: escolha quando a instituição tem as duas modalidades; senão vai escondido. */
export function EscolhaModalidade({
  modos,
  modo,
  aoMudar,
  rotulo,
}: {
  modos: Modo[];
  modo: Modo | "";
  aoMudar: (m: Modo) => void;
  rotulo: string;
}) {
  if (modos.length === 0) return null;
  if (modos.length === 1) {
    return (
      <div className={rotulo}>
        <span>Modalidade</span>
        <input type="hidden" name="modo" value={modos[0]} />
        <span className="flex h-11 items-center rounded-lg bg-[#f1f2f5] px-3 text-[15px] font-normal text-tinta">{MODOS[modos[0]]}</span>
      </div>
    );
  }
  return (
    <fieldset className={rotulo}>
      <legend className="mb-1">Modalidade *</legend>
      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1">
        {modos.map((m) => (
          <label key={m} className="flex items-center gap-2 font-normal">
            <input type="radio" name="modo" value={m} required checked={modo === m} onChange={() => aoMudar(m)} className="h-4 w-4 accent-azul" />
            {MODOS[m]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Data da prova (prova única) e, ao lado, o formato marcado em "Provas", só para leitura. */
export function DataProva({
  provas,
  defaultValue,
  rotulo,
  campo,
  chave,
}: {
  provas: string;
  defaultValue?: string | null;
  rotulo: string;
  campo: string;
  chave?: string | number;
}) {
  const formato = PROVAS[provas as keyof typeof PROVAS];
  return (
    <>
      <label className={rotulo}>
        Data da prova
        <CampoData key={chave} name="data_prova" defaultValue={defaultValue ?? undefined} className={campo} />
      </label>
      <label className={rotulo}>
        Formato da prova
        <input
          readOnly
          tabIndex={-1}
          value={formato ?? "Escolha em Provas"}
          aria-readonly="true"
          className={`${campo} cursor-not-allowed bg-[#f1f2f5]! ${formato ? "text-tinta" : "text-suave"}`}
        />
      </label>
    </>
  );
}
