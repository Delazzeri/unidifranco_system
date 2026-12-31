"use client";

import { useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { CampoData } from "@/components/campo-data";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, tituloPainel } from "@/components/estilos";
import { formatarMoeda, lerMoeda } from "@/lib/formatos";
import { valorLiquido } from "@/lib/financeiro";
import { excluirCustoFixo, salvarCustoFixo, salvarTaxas } from "../actions";

type Taxa = { forma: string; parcelas: number; taxa: number | null };

export function Taxas({ taxas }: { taxas: Taxa[] }) {
  const chave = (t: Taxa) => `${t.forma}_${t.parcelas}`;
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(taxas.map((t) => [chave(t), t.taxa === null ? "" : String(t.taxa).replace(".", ",")])),
  );
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const ordenadas = [...taxas].sort((a, b) => Number(b.forma === "debito") - Number(a.forma === "debito") || a.parcelas - b.parcelas);

  return (
    <form
      data-tour="taxas-cartao"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setErro(null);
        iniciar(async () => {
          const r = await salvarTaxas(fd);
          if (r.erro) return setErro(r.erro);
          avisar("Salvo");
        });
      }}
      className={`${painel} flex flex-col gap-3`}
    >
      <div>
        <h2 className={tituloPainel}>Porcentagem do cartão</h2>
        <p className="text-suave">Quanto o banco desconta em cada venda para adiantar o valor. A última coluna mostra o que sobra de uma venda de R$ 1.000.</p>
      </div>
      <table className="w-full tabular-nums">
        <tbody className="divide-y divide-[#eef1f6]">
          {ordenadas.map((t) => {
            const nome = t.forma === "debito" ? "Débito" : t.parcelas === 1 ? "Crédito à vista" : `Crédito ${t.parcelas}x`;
            const v = valores[chave(t)] ?? "";
            const n = v ? lerMoeda(v) : null;
            return (
              <tr key={chave(t)}>
                <td className="py-1.5">{nome}</td>
                <td className="w-28 px-2 py-1.5 sm:w-32">
                  <span className="flex items-center gap-1.5">
                    <input
                      name={chave(t)}
                      value={v}
                      onChange={(e) => setValores((a) => ({ ...a, [chave(t)]: e.target.value }))}
                      inputMode="decimal"
                      aria-label={`Porcentagem: ${nome}`}
                      autoComplete="off"
                      className={`${campo} text-right`}
                    />
                    %
                  </span>
                </td>
                <td className="py-1.5 text-right text-suave">{n !== null && n < 100 ? formatarMoeda(valorLiquido(1000, n)) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-sm text-suave">Mudar uma porcentagem vale para as próximas vendas. As antigas só mudam se ainda estavam sem porcentagem.</p>
      {erro && <p role="alert" className="font-semibold text-perigo">{erro}</p>}
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-end`}>{salvando ? "Salvando…" : "Salvar"}</button>
    </form>
  );
}

export type CustoFixo = { id: string; nome: string; poloId: string | null; polo: string; valor: number; proximo: string | null };
type Polo = { id: string; nome: string };

export function CustosFixos({ custos, polos }: { custos: CustoFixo[]; polos: Polo[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();
  const fechar = () => setEditando(null);

  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div>
        <h2 className={tituloPainel}>Custos fixos</h2>
        <p className="text-suave">Contas com o mesmo valor todo mês. As que variam, como luz e água, são lançadas em Despesas.</p>
      </div>
      {editando === "novo" ? (
        <FormularioCusto polos={polos} fechar={fechar} />
      ) : (
        <button type="button" onClick={() => setEditando("novo")} className={`${botaoPrimario} self-start`}>+ Novo custo fixo</button>
      )}
      {custos.length > 0 && (
        <ul className="flex flex-col divide-y divide-[#eef1f6]">
          {custos.map((c) =>
            editando === c.id ? (
              <li key={c.id} className="py-2">
                <FormularioCusto inicial={c} polos={polos} fechar={fechar} />
              </li>
            ) : (
              <li key={c.id} className="group flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{c.nome}</span>
                  <span className="text-sm text-suave">{c.polo}</span>
                </div>
                <b className="tabular-nums">{formatarMoeda(c.valor)}</b>
                <span className="acoes-hover flex">
                  <Dica texto="Alterar">
                    <button type="button" onClick={() => setEditando(c.id)} aria-label={`Alterar ${c.nome}`} className={botaoIconeLista}>
                      <Icone d={ICONES.lapis} />
                    </button>
                  </Dica>
                  <Dica texto="Excluir">
                    <button
                      type="button"
                      disabled={ocupado}
                      aria-label={`Excluir ${c.nome}`}
                      onClick={() => {
                        if (!confirm(`Excluir “${c.nome}”? Ele para de repetir e as próximas contas saem de Despesas. As pagas e as vencidas ficam.`)) return;
                        iniciar(async () => {
                          const r = await excluirCustoFixo(c.id);
                          avisar(r.erro ?? "Custo excluído");
                        });
                      }}
                      className={`${botaoIconeLista} hover:text-perigo`}
                    >
                      <Icone d={ICONES.lixeira} />
                    </button>
                  </Dica>
                </span>
              </li>
            ),
          )}
          <li className="flex justify-between gap-3 pt-3 font-semibold">
            <span>Total por mês</span>
            <span className="tabular-nums">{formatarMoeda(custos.reduce((s, c) => s + c.valor, 0))}</span>
          </li>
        </ul>
      )}
    </section>
  );
}

function FormularioCusto({ inicial, polos, fechar }: { inicial?: CustoFixo; polos: Polo[]; fechar: () => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setErro(null);
        iniciar(async () => {
          const r = await salvarCustoFixo(inicial?.id ?? null, fd);
          if (r.erro) return setErro(r.erro);
          avisar(inicial ? "Salvo" : "Custo adicionado");
          fechar();
        });
      }}
      className="grid gap-3 rounded-xl border border-[#eef1f6] p-4 sm:grid-cols-2"
    >
      <label className={`${rotulo} sm:col-span-2`}>
        Custo
        <input name="nome" required minLength={2} maxLength={60} defaultValue={inicial?.nome} autoFocus autoComplete="off" placeholder="Ex.: Aluguel" className={campo} />
      </label>
      <label className={rotulo}>
        Polo
        <select name="polo_id" defaultValue={inicial?.poloId ?? ""} className={campo}>
          <option value="">Geral</option>
          {polos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label className={rotulo}>
        Valor (R$)
        <input name="valor" required inputMode="decimal" defaultValue={inicial?.valor.toFixed(2).replace(".", ",")} placeholder="0,00" autoComplete="off" className={campo} />
      </label>
      <div className={rotulo}>
        {inicial ? "Próximo vencimento" : "Vencimento"}
        <CampoData name="vencimento" required defaultValue={inicial?.proximo} className={campo} />
      </div>
      <p className="text-sm text-suave sm:col-span-2">
        {inicial
          ? "As contas ainda não pagas mudam junto, a partir desse vencimento. As de antes dele saem de Despesas."
          : "Aparece em Despesas todo mês, a pagar, nesse mesmo dia."}
      </p>
      {erro && <p role="alert" className="font-semibold text-perigo sm:col-span-2">{erro}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={fechar} className={botaoSecundario}>Cancelar</button>
        <button type="submit" disabled={salvando} className={botaoPrimario}>{salvando ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}
