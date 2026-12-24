"use client";

import { useEffect, useState } from "react";
import { UFS } from "@/lib/formatos";
import { campo, rotulo } from "./estilos";

type Municipio = { id: number; nome: string };

// Estado + cidade pela lista do IBGE (código salvo em cidade_ibge).
export function CampoCidade({ ufInicial = "RS", cidadeInicial = "" }: { ufInicial?: string; cidadeInicial?: string }) {
  const [uf, setUf] = useState(ufInicial);
  const [cidade, setCidade] = useState(cidadeInicial);
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((lista: Municipio[]) => {
        if (ativo) {
          setMunicipios(lista.map(({ id, nome }) => ({ id, nome })));
          setErro(false);
        }
      })
      .catch(() => ativo && setErro(true));
    return () => {
      ativo = false;
    };
  }, [uf]);

  const municipio = municipios.find((m) => m.nome.localeCompare(cidade.trim(), "pt-BR", { sensitivity: "base" }) === 0);

  return (
    <>
      <label className={rotulo}>
        Estado *
        <select
          name="uf"
          required
          value={uf}
          onChange={(e) => {
            setUf(e.target.value);
            setCidade("");
            setMunicipios([]);
          }}
          className={campo}
        >
          {UFS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </label>
      <label className={rotulo}>
        Cidade *
        <input
          name="cidade"
          required
          list={`cidades-${uf}`}
          value={municipio?.nome ?? cidade}
          onChange={(e) => setCidade(e.target.value)}
          placeholder={municipios.length ? "Digite para buscar" : "Carregando cidades…"}
          className={campo}
          autoComplete="off"
        />
        <datalist id={`cidades-${uf}`}>
          {municipios.map((m) => (
            <option key={m.id} value={m.nome} />
          ))}
        </datalist>
        <input type="hidden" name="cidade_ibge" value={municipio?.id ?? ""} />
        {erro && <span className="text-sm font-normal text-alerta">Lista do IBGE indisponível; digite a cidade.</span>}
      </label>
    </>
  );
}
