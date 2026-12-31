"use client";

import { useState } from "react";
import { campo, rotulo } from "@/components/estilos";
import { FORMA_PAGAMENTO, lerMoeda } from "@/lib/formatos";
import { FORMAS_PROPOSTA, descreverProposta } from "@/lib/leads";
import type { Lead } from "./tipos";

/** Parcelas, valor da parcela e formas de pagamento oferecidas ao lead. */
export function CamposProposta({ lead }: { lead: Lead | null }) {
  const [parcelas, setParcelas] = useState(lead?.parcelas ?? 1);
  const [valor, setValor] = useState(lead?.valorParcela ? lead.valorParcela.toFixed(2).replace(".", ",") : "");
  const n = lerMoeda(valor);
  return (
    <>
      <label className={rotulo}>
        Parcelas
        <select name="proposta_parcelas" value={parcelas} onChange={(e) => setParcelas(Number(e.target.value))} className={campo}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i === 0 ? "À vista" : `${i + 1}x`}
            </option>
          ))}
        </select>
      </label>
      <label className={rotulo}>
        {parcelas === 1 ? "Valor" : "Valor de cada parcela"}
        <input name="proposta_valor" inputMode="decimal" placeholder="Ex.: 150,00" value={valor} onChange={(e) => setValor(e.target.value)} className={campo} autoComplete="off" />
        {n && parcelas > 1 ? (
          <span className="text-xs font-normal text-suave">Total: {descreverProposta(1, Math.round(n * parcelas * 100) / 100)?.replace(" à vista", "")}</span>
        ) : null}
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-semibold text-[#33405f]">Formas de pagamento oferecidas</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {FORMAS_PROPOSTA.map((f) => (
            <label key={f} className="flex items-center gap-2 text-[15px]">
              <input type="checkbox" name="proposta_forma" value={f} defaultChecked={lead?.formas.includes(f)} className="h-4 w-4 accent-azul" />
              {FORMA_PAGAMENTO[f as keyof typeof FORMA_PAGAMENTO]}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
