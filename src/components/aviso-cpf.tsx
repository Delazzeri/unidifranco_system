"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buscarAlunoPorCpf, type AlunoComCpf } from "@/app/(sistema)/alunos/novo/actions";
import { cpfValido, numeroMatricula, somenteDigitos } from "@/lib/formatos";

export type SituacaoCpf = "incompleto" | "invalido" | "verificando" | "duplicado" | "ok";

// Mostra, abaixo do campo, se o CPF é inválido ou já pertence a outro aluno.
// No cadastro (onMesclar), oferece mesclar: puxa os dados do aluno e acrescenta o novo curso.
export function AvisoCpf({
  cpf,
  ignorarId,
  onSituacao,
  onMesclar,
  mesclado,
}: {
  cpf: string;
  ignorarId?: string;
  onSituacao?: (s: SituacaoCpf) => void;
  onMesclar?: (alunoId: string) => void;
  mesclado?: boolean;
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
  if (situacao === "duplicado" && resultado?.aluno && mesclado) {
    return <p className="text-sm font-semibold text-sucesso">✓ Mesclado com o cadastro de {resultado.aluno.nome}.</p>;
  }
  if (situacao === "duplicado" && resultado?.aluno && onMesclar) {
    const aluno = resultado.aluno;
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-lg bg-alerta-claro p-3 text-sm">
        <p className="font-semibold text-alerta">
          Este CPF já está cadastrado: {aluno.nome} (matrícula {numeroMatricula(aluno.matricula_numero)}).
        </p>
        <p>
          Quer mesclar? Os dados do aluno são puxados para cá. Tudo o que já está na ficha continua salvo (cursos,
          pagamentos e documentos); você só acrescenta o novo curso e o valor.
        </p>
        <span className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onMesclar(aluno.id)}
            className="rounded-lg bg-marinho px-3 py-2 font-semibold text-white"
          >
            Sim, mesclar
          </button>
          <Link href={`/alunos/${aluno.id}`} className="rounded-lg px-3 py-2 font-semibold text-azul hover:underline">
            Abrir a ficha
          </Link>
        </span>
      </div>
    );
  }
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
