"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buscarAlunoPorCpf, type AlunoComCpf } from "@/app/(sistema)/alunos/novo/actions";
import { cpfValido, numeroMatricula, somenteDigitos } from "@/lib/formatos";

export type SituacaoCpf = "incompleto" | "invalido" | "verificando" | "duplicado" | "ok";

// Mostra, abaixo do campo, se o CPF é inválido ou já pertence a outro aluno.
export function AvisoCpf({
  cpf,
  ignorarId,
  onSituacao,
}: {
  cpf: string;
  ignorarId?: string;
  onSituacao?: (s: SituacaoCpf) => void;
}) {
  const d = somenteDigitos(cpf);
  const [resultado, setResultado] = useState<{ cpf: string; aluno: AlunoComCpf } | null>(null);
  const valido = d.length === 11 && cpfValido(d);

  useEffect(() => {
    if (!valido) return;
    let ativo = true;
    buscarAlunoPorCpf(d, ignorarId)
      .then((aluno) => ativo && setResultado({ cpf: d, aluno }))
      .catch(() => ativo && setResultado({ cpf: d, aluno: null }));
    return () => {
      ativo = false;
    };
  }, [d, valido, ignorarId]);

  const situacao: SituacaoCpf =
    d.length < 11
      ? "incompleto"
      : !valido
        ? "invalido"
        : resultado?.cpf !== d
          ? "verificando"
          : resultado.aluno
            ? "duplicado"
            : "ok";

  useEffect(() => {
    onSituacao?.(situacao);
  }, [situacao, onSituacao]);

  if (situacao === "invalido") {
    return <p className="text-sm font-semibold text-perigo">CPF inválido. Confira os números.</p>;
  }
  if (situacao === "verificando") return <p className="text-sm text-suave">Conferindo CPF…</p>;
  if (situacao === "duplicado" && resultado?.aluno) {
    return (
      <p role="alert" className="rounded-lg bg-perigo-claro p-2.5 text-sm font-semibold text-perigo">
        Já existe aluno com este CPF: {resultado.aluno.nome} (matrícula {numeroMatricula(resultado.aluno.matricula_numero)}).{" "}
        <Link href={`/alunos/${resultado.aluno.id}`} className="underline">
          Abrir a ficha
        </Link>
      </p>
    );
  }
  if (situacao === "ok") return <p className="text-sm text-suave">✓ CPF válido, nenhum aluno com ele.</p>;
  return null;
}
