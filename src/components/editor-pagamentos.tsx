"use client";

import { useState } from "react";
import { CampoData } from "@/components/campo-data";
import { FORMA_PAGAMENTO, PARCELAVEL, formatarMoeda, lerMoeda } from "@/lib/formatos";
import { campo, rotulo, tituloPainel } from "@/components/estilos";
import { Dica, ICONES, Icone } from "@/components/dica";

export type LinhaPagamento = {
  forma: string;
  valor: string;
  parcelas: number;
  vencimento: string;
  cobranca: string;
};

const NOVA: LinhaPagamento = { forma: "", valor: "", parcelas: 1, vencimento: "", cobranca: "" };

function valorTexto(n: number) {
  return n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Uma linha por forma de pagamento. Com uma só, o valor é o total dos cursos;
// com várias (combinado), cada uma tem seu valor e a soma é conferida.
export function EditorPagamentos({
  total,
  iniciais,
  observacao,
}: {
  total: number;
  iniciais?: LinhaPagamento[];
  observacao?: string;
}) {
  const [linhas, setLinhas] = useState<LinhaPagamento[]>(iniciais?.length ? iniciais : [NOVA]);
  const combinado = linhas.length > 1;

  function mudar(i: number, parte: Partial<LinhaPagamento>) {
    setLinhas((ls) => ls.map((l, j) => (j === i ? { ...l, ...parte } : l)));
  }

  // Distribuição automática: a linha que não está sendo digitada (a última, ou a penúltima quando
  // se digita a última) fica com o que falta para fechar o total.
  function ajustar(ls: LinhaPagamento[], editada: number): LinhaPagamento[] {
    if (ls.length < 2 || total <= 0) return ls;
    const alvo = editada === ls.length - 1 ? ls.length - 2 : ls.length - 1;
    const outros = ls.reduce((s, l, j) => (j === alvo ? s : s + (lerMoeda(l.valor) ?? 0)), 0);
    const resto = Math.max(0, Math.round((total - outros) * 100) / 100);
    return ls.map((l, j) => (j === alvo ? { ...l, valor: valorTexto(resto) } : l));
  }

  function mudarValor(i: number, valor: string) {
    setLinhas((ls) => ajustar(ls.map((l, j) => (j === i ? { ...l, valor } : l)), i));
  }

  function combinar() {
    setLinhas((ls) => {
      // A nova forma já entra com o que falta; a primeira, se vazia, começa com o total.
      const base = ls.length === 1 && !ls[0].valor ? [{ ...ls[0], valor: valorTexto(total) }] : ls;
      const usado = base.reduce((s, l) => s + (lerMoeda(l.valor) ?? 0), 0);
      const falta = Math.round((total - usado) * 100) / 100;
      return [...base, { ...NOVA, valor: falta > 0 ? valorTexto(falta) : "" }];
    });
  }

  function tirar(i: number) {
    setLinhas((ls) => {
      const resto = ls.filter((_, j) => j !== i);
      return resto.length > 1 ? ajustar(resto, -1) : resto;
    });
  }

  const soma = linhas.reduce((s, l) => s + (lerMoeda(l.valor) ?? 0), 0);
  const diferenca = Math.round((total - soma) * 100) / 100;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className={tituloPainel}>Forma de pagamento</h2>
        {combinado && total > 0 && (
          <p className={`font-semibold ${diferenca === 0 ? "text-sucesso" : "text-alerta"}`}>
            {diferenca === 0
              ? "Soma confere com o total"
              : diferenca > 0
                ? `Faltam ${formatarMoeda(diferenca)}`
                : `A soma passa do total em ${formatarMoeda(-diferenca)}`}
          </p>
        )}
      </div>

      {linhas.map((l, i) => {
        const valorLinha = combinado ? (lerMoeda(l.valor) ?? 0) : total;
        const parcelavel = PARCELAVEL.has(l.forma);
        return (
          <div key={i} className="group flex flex-col gap-3 rounded-xl border border-[#dbe3ee] p-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className={`${rotulo} min-w-44 flex-1`}>
                {combinado ? `Forma ${i + 1} *` : "Forma *"}
                <select
                  name="pag_forma"
                  required
                  value={l.forma}
                  onChange={(e) => mudar(i, { forma: e.target.value, parcelas: 1 })}
                  className={campo}
                >
                  <option value="" disabled>
                    Escolha
                  </option>
                  {Object.entries(FORMA_PAGAMENTO).map(([v, r]) => (
                    <option key={v} value={v}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              {combinado ? (
                <label className={`${rotulo} w-40`}>
                  Valor (R$) *
                  <input
                    name="pag_valor"
                    required
                    inputMode="decimal"
                    placeholder="0,00"
                    pattern="[0-9.]*(,[0-9]{1,2})?"
                    title="Ex.: 1.200,00"
                    value={l.valor}
                    onChange={(e) => mudarValor(i, e.target.value)}
                    className={`${campo} text-right`}
                  />
                </label>
              ) : (
                <input type="hidden" name="pag_valor" value={valorTexto(total)} />
              )}

              {parcelavel ? (
                <label className={`${rotulo} w-44`}>
                  Parcelas
                  <select
                    name="pag_parcelas"
                    value={l.parcelas}
                    onChange={(e) => mudar(i, { parcelas: Number(e.target.value) })}
                    className={campo}
                  >
                    {Array.from({ length: 12 }, (_, k) => k + 1).map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? "À vista" : `${n}x`}
                        {valorLinha > 0 ? ` de ${formatarMoeda(Math.round((valorLinha / n) * 100) / 100)}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <input type="hidden" name="pag_parcelas" value="1" />
              )}

              {combinado && (
                <span className="acoes-hover flex">
                  <Dica texto="Remover esta forma">
                    <button
                      type="button"
                      onClick={() => tirar(i)}
                      aria-label={`Remover forma ${i + 1}`}
                      className="flex h-12 w-12 items-center justify-center rounded-xl text-perigo hover:bg-perigo-claro focus-visible:outline-2 focus-visible:outline-perigo"
                    >
                      <Icone d={ICONES.lixeira} />
                    </button>
                  </Dica>
                </span>
              )}
            </div>

            {l.forma === "boleto" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={rotulo}>
                  1º vencimento
                  <CampoData
                    name="pag_vencimento"
                    valor={l.vencimento}
                    aoMudar={(v) => mudar(i, { vencimento: v })}
                    className={campo}
                  />
                </label>
                <label className={rotulo}>
                  Cobrança (plataforma ou responsável)
                  <input
                    name="pag_cobranca"
                    maxLength={200}
                    value={l.cobranca}
                    onChange={(e) => mudar(i, { cobranca: e.target.value })}
                    className={campo}
                  />
                </label>
              </div>
            ) : (
              <>
                <input type="hidden" name="pag_vencimento" value="" />
                <input type="hidden" name="pag_cobranca" value="" />
              </>
            )}
          </div>
        );
      })}

      {linhas.length < 10 && (
        <button
          type="button"
          onClick={combinar}
          className="self-start rounded-xl border border-dashed border-azul px-4 py-2.5 font-semibold text-azul hover:bg-azul-claro"
        >
          + Combinar com outra forma
        </button>
      )}

      <label className={rotulo}>
        Outro / observações do pagamento
        <textarea
          name="pagamento_observacao"
          maxLength={500}
          rows={2}
          defaultValue={observacao ?? ""}
          placeholder="Ex.: entrada de R$ 200 no ato, restante combinado com o aluno"
          className={`${campo} h-auto py-2`}
        />
      </label>
    </div>
  );
}
