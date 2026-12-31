"use client";

import { useState } from "react";
import { dinheiroCurto } from "./dinheiro";

export type Linha = { nome: string; valor: number; rotulo: string; extra?: string };

// Ranking em barras horizontais: nome, barra (uma cor só) e valor na ponta.
// Passou de `limite`, o resto vira "Outros" (nunca uma cor nova).
export function Barras({ linhas, limite = 8, vazio = "Sem dados no período." }: { linhas: Linha[]; limite?: number; vazio?: string }) {
  const [destaque, setDestaque] = useState<string | null>(null);
  if (linhas.length === 0 || linhas.every((l) => l.valor === 0)) return <p className="py-6 text-center text-suave">{vazio}</p>;

  let lista = linhas;
  if (linhas.length > limite) {
    const resto = linhas.slice(limite - 1);
    const soma = resto.reduce((s, l) => s + l.valor, 0);
    lista = [...linhas.slice(0, limite - 1), { nome: `Outros (${resto.length})`, valor: soma, rotulo: formatarComo(linhas[0], soma) }];
  }
  const max = Math.max(...lista.map((l) => l.valor), 1);

  return (
    <ul className="flex flex-col gap-2.5">
      {lista.map((l) => (
        <li
          key={l.nome}
          onMouseEnter={() => setDestaque(l.nome)}
          onMouseLeave={() => setDestaque(null)}
          className={`relative grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 rounded-lg px-1 py-0.5 sm:grid-cols-[minmax(0,12rem)_1fr] ${destaque === l.nome ? "bg-fundo" : ""}`}
        >
          <span className="truncate text-sm" title={l.nome}>
            {l.nome}
          </span>
          {/* A barra mede em relação à trilha; o valor fica na ponta, sobre a folga à direita */}
          <span className="flex min-w-0 items-center pr-20">
            <span
              className="h-3 shrink-0 rounded-r bg-azul transition-[width]"
              style={{ width: `${(l.valor / max) * 100}%`, minWidth: l.valor > 0 ? 3 : 0 }}
            />
            <span className="-mr-20 ml-2 text-sm font-semibold whitespace-nowrap tabular-nums text-tinta">
              {l.rotulo}
            </span>
          </span>
          {/* Quantidade em balão dentro da caixa (não estica a linha nem cria rolagem lateral) */}
          {l.extra && destaque === l.nome && (
            <span role="tooltip" className="pointer-events-none absolute right-1 bottom-full z-10 mb-1 rounded-md bg-tinta px-2 py-1 text-xs font-semibold whitespace-nowrap text-white shadow">
              {l.extra}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

// "Outros" usa o mesmo formato das demais linhas (dinheiro ou contagem).
function formatarComo(modelo: Linha, valor: number) {
  return modelo.rotulo.startsWith("R$") ? dinheiroCurto(valor) : String(valor);
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function nomeMes(aaaamm: string, ano = true) {
  const [a, m] = aaaamm.split("-");
  return ano ? `${MESES[Number(m) - 1]}/${a.slice(2)}` : MESES[Number(m) - 1];
}

// Colunas por mês, um valor por coluna (sem segundo eixo). Passe o mouse para ver o valor;
// o maior e o último mês ficam rotulados. Tabela com todos os números logo abaixo.
export function Colunas({
  meses,
  dinheiro = false,
  titulo,
}: {
  meses: { mes: string; valor: number }[];
  dinheiro?: boolean;
  titulo: string;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const fmt = (v: number) => (dinheiro ? dinheiroCurto(v) : v.toLocaleString("pt-BR"));
  if (meses.every((m) => m.valor === 0)) return <p className="py-6 text-center text-suave">Sem dados no período.</p>;

  const max = Math.max(...meses.map((m) => m.valor), 1);
  const maior = meses.findIndex((m) => m.valor === max);
  const ultimo = meses.length - 1;
  // Nomes dos meses: no máximo 12 no computador e 6 no celular (24 meses em "Tudo" alargavam a tela do celular).
  const saltar = meses.length > 12 ? Math.ceil(meses.length / 12) : 1;
  const saltarCel = meses.length > 6 ? Math.ceil(meses.length / 6) : 1;
  const mostra = (i: number, s: number) => i % s === 0 || (i === ultimo && ultimo % s >= s / 2);

  return (
    <div>
      <div className="relative flex h-44 items-end gap-[2px] border-b border-borda px-4 pt-6" onMouseLeave={() => setAtivo(null)}>
        {/* grade discreta: metade */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#eef1f6]" style={{ bottom: "50%" }} />
        {meses.map((m, i) => {
          const rotular = ativo === null ? i === maior || i === ultimo : i === ativo;
          return (
            <button
              key={m.mes}
              type="button"
              onMouseEnter={() => setAtivo(i)}
              onFocus={() => setAtivo(i)}
              onBlur={() => setAtivo(null)}
              aria-label={`${nomeMes(m.mes)}: ${fmt(m.valor)}`}
              className="group relative flex h-full min-w-0 flex-1 cursor-default items-end justify-center outline-none"
            >
              {ativo === i && <span aria-hidden="true" className="absolute inset-0 rounded-md bg-fundo" />}
              <span
                className={`relative w-full max-w-6 rounded-t ${ativo === null || ativo === i ? "bg-azul" : "bg-azul/45"}`}
                style={{ height: `${(m.valor / max) * 100}%`, minHeight: m.valor > 0 ? 3 : 0 }}
              >
                {rotular && m.valor > 0 && (
                  <span className={`absolute bottom-full mb-1 rounded bg-white/90 left-1/2 -translate-x-1/2 px-1 text-xs font-semibold whitespace-nowrap tabular-nums text-tinta`}>
                    {fmt(m.valor)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex h-4 gap-[2px] px-4">
        {meses.map((m, i) => (
          // O nome não ocupa largura (fica por cima da coluna, centrado); nas pontas encosta na borda.
          <span key={m.mes} className="relative min-w-0 flex-1">
            <span
              className={`absolute top-0 text-[11px] whitespace-nowrap text-suave ${i === 0 ? "left-0" : i === ultimo ? "right-0" : "left-1/2 -translate-x-1/2"} ${mostra(i, saltarCel) ? "" : "hidden"} ${mostra(i, saltar) ? "sm:inline" : "sm:hidden"}`}
            >
              {nomeMes(m.mes, meses.length > 12 || i === 0 || m.mes.endsWith("-01"))}
            </span>
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-suave hover:text-marinho">Ver tabela</summary>
        <table className="mt-2 w-full tabular-nums">
          <caption className="sr-only">{titulo}</caption>
          <tbody>
            {meses.map((m) => (
              <tr key={m.mes} className="border-t border-[#eef1f6]">
                <td className="py-1">{nomeMes(m.mes)}</td>
                <td className="py-1 text-right font-semibold">{dinheiro ? m.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : m.valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
