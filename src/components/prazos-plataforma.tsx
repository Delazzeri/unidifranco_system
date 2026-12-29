"use client";

import { useState } from "react";
import { CampoData } from "@/components/campo-data";
import { MESES_PLATAFORMA_PADRAO, prazosDaLiberacao } from "@/lib/prazos";

// Curso com acesso à plataforma: meses vêm com 6 e os prazos acompanham a liberação do login (+3 e +6 meses).
// Prazo mudado à mão deixa de acompanhar; apagado, volta a ser calculado.

type Iniciais = { meses?: string | null; liberacao?: string | null; min?: string | null; max?: string | null };

export function usePrazosPlataforma(ini: Iniciais) {
  const auto0 = prazosDaLiberacao(ini.liberacao);
  const [meses, setMeses] = useState(ini.meses || String(MESES_PLATAFORMA_PADRAO));
  const [liberacao, setLiberacao] = useState(ini.liberacao ?? "");
  const [min, setMin] = useState(ini.min || auto0.min);
  const [max, setMax] = useState(ini.max || auto0.max);
  const [minManual, setMinManual] = useState(!!ini.min && ini.min !== auto0.min);
  const [maxManual, setMaxManual] = useState(!!ini.max && ini.max !== auto0.max);

  function mudarLiberacao(iso: string) {
    setLiberacao(iso);
    const auto = prazosDaLiberacao(iso);
    if (!minManual) setMin(auto.min);
    if (!maxManual) setMax(auto.max);
  }
  function mudarMin(iso: string) {
    setMin(iso);
    setMinManual(iso !== "" && iso !== prazosDaLiberacao(liberacao).min);
  }
  function mudarMax(iso: string) {
    setMax(iso);
    setMaxManual(iso !== "" && iso !== prazosDaLiberacao(liberacao).max);
  }
  return { meses, setMeses, liberacao, mudarLiberacao, min, mudarMin, max, mudarMax };
}

export type PrazosPlataforma = ReturnType<typeof usePrazosPlataforma>;

export function CampoMeses({ p, rotulo, campo, texto, required }: { p: PrazosPlataforma; rotulo: string; campo: string; texto: string; required?: boolean }) {
  return (
    <label className={rotulo}>
      {texto}
      <input
        name="periodo_plataforma_meses"
        type="number"
        required={required}
        min={0}
        max={120}
        inputMode="numeric"
        value={p.meses}
        onChange={(e) => p.setMeses(e.target.value)}
        className={campo}
      />
    </label>
  );
}

export function CampoLiberacao({ p, rotulo, campo, max }: { p: PrazosPlataforma; rotulo: string; campo: string; max: string }) {
  return (
    <label className={rotulo}>
      Liberação do login
      <CampoData name="liberacao_login" max={max} valor={p.liberacao} aoMudar={p.mudarLiberacao} className={campo} />
    </label>
  );
}

export function CamposPrazos({ p, rotulo, campo, textos }: { p: PrazosPlataforma; rotulo: string; campo: string; textos: [string, string] }) {
  return (
    <>
      <label className={rotulo}>
        {textos[0]}
        <CampoData name="prazo_min_conclusao" valor={p.min} aoMudar={p.mudarMin} className={campo} />
      </label>
      <label className={rotulo}>
        {textos[1]}
        <CampoData name="prazo_max_conclusao" valor={p.max} aoMudar={p.mudarMax} className={campo} />
      </label>
    </>
  );
}

/** Cadastro: os quatro campos juntos. Remontar (key) recomeça dos valores iniciais, como no rascunho. */
export function GrupoPlataforma({ iniciais, rotulo, campo, max }: { iniciais: Iniciais; rotulo: string; campo: string; max: string }) {
  const p = usePrazosPlataforma(iniciais);
  return (
    <>
      <CampoMeses p={p} rotulo={rotulo} campo={campo} texto="Acesso à plataforma (meses) *" required />
      <CampoLiberacao p={p} rotulo={rotulo} campo={campo} max={max} />
      <CamposPrazos p={p} rotulo={rotulo} campo={campo} textos={["Prazo mínimo de conclusão", "Prazo máximo de conclusão"]} />
    </>
  );
}
