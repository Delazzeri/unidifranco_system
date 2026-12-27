"use client";

import { useState } from "react";

export type Origem = { id: string; nome: string; pai_id: string | null; pede_nome: boolean; ativo?: boolean };

// Como conheceu em dois níveis: o tópico é obrigatório (Rede social, Placas, Indicação...); a opção dentro dele
// é opcional (Instagram, Descida shopping...). Tópico que pede nome (Indicação) abre o campo de quem indicou.
// Devolve os campos soltos (labels) para ficarem na grade do formulário.
export function CampoComoConheceu({
  origens,
  inicial,
  classeRotulo,
  classeCampo,
}: {
  origens: Origem[];
  inicial?: { origemId?: string | null; detalheId?: string | null; indicacao?: string | null };
  classeRotulo: string;
  classeCampo: string;
}) {
  const visiveis = origens.filter((o) => o.ativo !== false || o.id === inicial?.origemId || o.id === inicial?.detalheId);
  const topicos = visiveis.filter((o) => !o.pai_id);
  const [topo, setTopo] = useState(inicial?.origemId ?? "");
  const atual = topicos.find((t) => t.id === topo);
  const opcoes = visiveis.filter((o) => o.pai_id === topo);

  return (
    <>
      <label className={classeRotulo}>
        Como conheceu a escola *
        <select name="origem_id" required value={topo} onChange={(e) => setTopo(e.target.value)} className={classeCampo}>
          <option value="" disabled>
            {topicos.length ? "Escolha" : "Cadastre em Configurações"}
          </option>
          {topicos.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </label>
      {opcoes.length > 0 && (
        <label className={classeRotulo}>
          {atual?.nome ?? "Qual"}: qual?
          <select
            key={topo}
            name="origem_detalhe_id"
            defaultValue={topo === inicial?.origemId ? (inicial?.detalheId ?? "") : ""}
            className={classeCampo}
          >
            <option value="">Não informado</option>
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
      )}
      {atual?.pede_nome && (
        <label className={classeRotulo}>
          Nome de quem indicou
          <input
            key={topo}
            name="origem_indicacao"
            maxLength={120}
            defaultValue={topo === inicial?.origemId ? (inicial?.indicacao ?? "") : ""}
            className={classeCampo}
          />
        </label>
      )}
    </>
  );
}
