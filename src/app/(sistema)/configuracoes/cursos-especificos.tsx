"use client";

import { useState } from "react";
import { ListaEditavel } from "./lista-editavel";
import { campo } from "@/components/estilos";

type Curso = { id: string; nome: string };
type Habilitacao = { id: string; curso_id: string; nome: string; ativo: boolean };

// Cursos específicos de cada curso (ex.: Graduação → Pedagogia), escolhidos no cadastro.
export function CursosEspecificos({ cursos, habilitacoes }: { cursos: Curso[]; habilitacoes: Habilitacao[] }) {
  const comLista = cursos.filter((c) => habilitacoes.some((h) => h.curso_id === c.id));
  const [cursoId, setCursoId] = useState((comLista[0] ?? cursos[0])?.id ?? "");
  const itens = habilitacoes.filter((h) => h.curso_id === cursoId);

  return (
    <ListaEditavel
      key={cursoId}
      lista="habilitacoes"
      titulo="Cursos específicos"
      descricao="Aparecem no cadastro ao escolher o curso (ex.: Graduação → Pedagogia). Curso sem lista não pede escolha."
      cursoId={cursoId}
      vazio="Este curso não pede curso específico. Adicione um para passar a pedir."
      itens={itens}
      colunas
      topo={
        <label className="flex max-w-md flex-col gap-1.5 text-sm font-semibold text-[#33405f]">
          Curso
          <select value={cursoId} onChange={(e) => setCursoId(e.target.value)} className={campo}>
            {cursos.map((c) => {
              const n = habilitacoes.filter((h) => h.curso_id === c.id && h.ativo).length;
              return (
                <option key={c.id} value={c.id}>
                  {c.nome} {n ? `(${n})` : ""}
                </option>
              );
            })}
          </select>
        </label>
      }
    />
  );
}
