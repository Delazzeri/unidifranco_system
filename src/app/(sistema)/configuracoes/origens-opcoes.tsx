"use client";

import { useState } from "react";
import { ListaEditavel } from "./lista-editavel";

type Origem = { id: string; nome: string; ativo: boolean; pai_id: string | null };

// Opções dentro de cada tópico de "Como conheceu" (ex.: Rede social → Instagram; Placas → Fórum).
// Escolher a opção no cadastro é opcional; o tópico é obrigatório.
export function OrigensOpcoes({ origens }: { origens: Origem[] }) {
  const topicos = origens.filter((o) => !o.pai_id);
  const contagem = (id: string) => origens.filter((o) => o.pai_id === id).length;
  const ordenados = [...topicos].sort((a, b) => Number(contagem(b.id) > 0) - Number(contagem(a.id) > 0));
  const [topoId, setTopoId] = useState(ordenados[0]?.id ?? "");

  return (
    <ListaEditavel
      key={topoId}
      lista="origens"
      rotuloNovo="Nova opção"
      titulo="Opções de cada tópico"
      descricao="Aparecem no cadastro depois de escolher o tópico (ex.: Rede social → Instagram)."
      cursoId={topoId}
      vazio="Este tópico não tem opções. Use o + acima para adicionar a primeira."
      itens={origens.filter((o) => o.pai_id === topoId)}
      colunas
      topo={
        <div role="tablist" aria-label="Tópico" className="flex flex-wrap gap-1 border-b border-[#eef1f6]">
          {ordenados.map((t) => {
            const ativo = t.id === topoId;
            const n = contagem(t.id);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => setTopoId(t.id)}
                className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-[15px] font-semibold ${
                  ativo ? "border-marinho text-marinho" : "border-transparent text-suave hover:text-marinho"
                }`}
              >
                {t.nome}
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
