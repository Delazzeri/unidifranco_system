"use client";

import Link from "next/link";
import { useState } from "react";
import { selo } from "@/components/estilos";

export type MatriculaIndicada = {
  alunoId: string;
  aluno: string;
  numero: string;
  curso: string;
  situacao: string;
  classe: string;
};

// Uma pessoa que indicou: nome em destaque e, do outro lado, quantos alunos citam ela.
// Tocar no número abre as matrículas desses alunos.
export function LinhaIndicacao({
  nome,
  href,
  detalhe,
  quantidade,
  matriculas,
}: {
  nome: string;
  href?: string;
  detalhe?: string;
  quantidade: number;
  matriculas: MatriculaIndicada[];
}) {
  const [aberta, setAberta] = useState(false);
  const titulo = (
    <>
      {nome}
      {detalhe && <span className="ml-2 text-sm font-normal text-suave">{detalhe}</span>}
    </>
  );

  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        {href ? (
          <Link href={href} className="min-w-0 font-titulo text-lg font-semibold text-marinho hover:underline">
            {titulo}
          </Link>
        ) : (
          <span className="min-w-0 font-titulo text-lg font-semibold text-marinho">{titulo}</span>
        )}
        <button
          type="button"
          onClick={() => setAberta((v) => !v)}
          aria-expanded={aberta}
          aria-label={`${quantidade} ${quantidade === 1 ? "aluno indicado" : "alunos indicados"}: ${aberta ? "esconder" : "ver"} as matrículas`}
          className={`flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-2 text-lg font-bold transition ${
            aberta ? "bg-marinho text-white" : "bg-azul-claro text-azul hover:bg-marinho hover:text-white"
          }`}
        >
          {quantidade}
        </button>
      </div>
      {aberta && (
        <ul className="mt-2 flex flex-col gap-1.5 rounded-xl bg-fundo p-3">
          {matriculas.map((m, i) => (
            <li key={`${m.alunoId}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="w-10 text-sm text-suave">{m.numero}</span>
              <Link href={`/alunos/${m.alunoId}`} className="font-semibold text-azul hover:underline">
                {m.aluno}
              </Link>
              <span className="text-sm">{m.curso}</span>
              <span className={`${selo} ${m.classe}`}>{m.situacao}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
