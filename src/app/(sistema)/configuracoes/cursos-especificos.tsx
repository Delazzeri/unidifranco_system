"use client";

import { useState } from "react";
import { ListaEditavel } from "./lista-editavel";

type Curso = { id: string; nome: string };
type Habilitacao = { id: string; curso_id: string; nome: string; ativo: boolean };

// Cursos específicos de cada curso (ex.: Graduação → Pedagogia), escolhidos no cadastro.
export function CursosEspecificos({ cursos, habilitacoes }: { cursos: Curso[]; habilitacoes: Habilitacao[] }) {
  const contagem = (id: string) => habilitacoes.filter((h) => h.curso_id === id && h.ativo).length;
  // Cursos com lista primeiro; os demais ficam depois (adicionar um item passa a pedir escolha).
  const ordenados = [...cursos].sort((a, b) => Number(contagem(b.id) > 0) - Number(contagem(a.id) > 0));
  const [cursoId, setCursoId] = useState(ordenados[0]?.id ?? "");

  return (
    <ListaEditavel
      key={cursoId}
      lista="habilitacoes"
      rotuloNovo="Novo curso específico"
      titulo="Cursos específicos"
      descricao="Aparecem no cadastro ao escolher o curso (ex.: Graduação → Pedagogia)."
      cursoId={cursoId}
      vazio="Este curso não pede curso específico. Use o + acima para adicionar o primeiro."
      itens={habilitacoes.filter((h) => h.curso_id === cursoId)}
      colunas
      topo={
        <div role="tablist" aria-label="Curso" className="flex flex-wrap gap-1 border-b border-[#eef1f6]">
          {ordenados.map((c) => {
            const ativo = c.id === cursoId;
            const n = contagem(c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => setCursoId(c.id)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-[15px] font-semibold ${
                  ativo ? "border-marinho text-marinho" : "border-transparent text-suave hover:text-marinho"
                }`}
              >
                {c.nome}
                {n > 0 && (
                  <span className={`rounded-full px-2 text-xs ${ativo ? "bg-marinho text-white" : "bg-fundo text-suave"}`}>{n}</span>
                )}
              </button>
            );
          })}
        </div>
      }
    />
  );
}
