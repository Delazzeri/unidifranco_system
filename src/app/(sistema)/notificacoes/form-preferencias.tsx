"use client";

import { useAvisoAoSalvar } from "@/components/avisos-tela";
import { useActionState } from "react";
import { LISTA_TIPOS_AVISO, TIPOS_AVISO, type TipoAviso } from "@/lib/notificacoes";
import { botaoPrimario, painel } from "@/components/estilos";
import { salvarPreferencias, type Resultado } from "./actions";

const inicial: Resultado = { erro: null };

export function FormPreferencias({ ativos }: { ativos: TipoAviso[] }) {
  const [r, acao, salvando] = useActionState(salvarPreferencias, inicial);
  useAvisoAoSalvar(r, r.ok, r.ok ?? "");
  const marcados = new Set(ativos);

  return (
    <form data-tour="preferencias" action={acao} className="flex flex-col gap-4">
      <ul className={`${painel} flex flex-col divide-y divide-[#eef1f6] p-2`}>
        {LISTA_TIPOS_AVISO.map((t) => (
          <li key={t}>
            <label className="flex cursor-pointer items-center gap-4 rounded-xl px-3 py-3 hover:bg-fundo">
              <span className="min-w-0 flex-1">
                <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold ${TIPOS_AVISO[t].cor}`}>{TIPOS_AVISO[t].rotulo}</span>
                <span className="mt-1 block text-[15px] text-suave">{TIPOS_AVISO[t].descricao}</span>
              </span>
              {/* Chave liga/desliga (checkbox estilizado) */}
              <span className="relative inline-flex shrink-0">
                <input type="checkbox" name="tipo" value={t} defaultChecked={marcados.has(t)} className="peer sr-only" />
                <span className="h-6 w-11 rounded-full bg-[#cfd7e4] transition-colors peer-checked:bg-azul peer-focus-visible:ring-2 peer-focus-visible:ring-azul/40" />
                <span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={salvando} className={botaoPrimario}>
          {salvando ? "Salvando…" : "Salvar preferências"}
        </button>
        {r.erro && <p role="alert" className="text-sm font-semibold text-perigo">{r.erro}</p>}

      </div>
    </form>
  );
}
