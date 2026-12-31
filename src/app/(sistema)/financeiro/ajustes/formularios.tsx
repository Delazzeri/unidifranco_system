"use client";

import { useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, tituloPainel } from "@/components/estilos";
import { formatarMoeda, lerMoeda } from "@/lib/formatos";
import { valorLiquido } from "@/lib/financeiro";
import { excluirCategoria, lancarDespesa, salvarCategoria, salvarTaxas } from "../actions";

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

type Categoria = { id: string; nome: string; aquisicao: boolean };

export function Categorias({ categorias, polos }: { categorias: Categoria[]; polos: { id: string; nome: string }[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div>
        <h2 className={tituloPainel}>Categorias de despesa</h2>
        <p className="text-suave">Marque “traz alunos” no que é gasto para conquistar aluno, como placas. Entra no custo por aluno, em Métricas.</p>
      </div>
      {editando === "nova" ? (
        <NovaDespesa categorias={categorias} polos={polos} fechar={() => setEditando(null)} />
      ) : (
        <button type="button" onClick={() => setEditando("nova")} className={`${botaoPrimario} self-start`}>+ Nova despesa</button>
      )}
      <ul className="flex flex-col divide-y divide-[#eef1f6]">
        {categorias.map((c) =>
          editando === c.id ? (
            <li key={c.id} className="py-2">
              <Editor inicial={c} pronto={() => setEditando(null)} cancelar={() => setEditando(null)} />
            </li>
          ) : (
            <li key={c.id} className="group flex items-center gap-2 py-1.5">
              <span className="min-w-0 flex-1 truncate">
                {c.nome}
                {c.aquisicao && <span className="text-sm text-suave"> · traz alunos</span>}
              </span>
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
                      if (!confirm(`Excluir a categoria “${c.nome}”?`)) return;
                      iniciar(async () => {
                        const r = await excluirCategoria(c.id);
                        avisar(r.erro ?? "Categoria excluída");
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
      </ul>
    </section>
  );
}

function NovaDespesa({ categorias, polos, fechar }: { categorias: Categoria[]; polos: { id: string; nome: string }[]; fechar: () => void }) {
  const [escolhida, setEscolhida] = useState("");
  const [aquisicao, setAquisicao] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const categoria = categorias.find((c) => c.id === escolhida);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setErro(null);
        iniciar(async () => {
          const r = await lancarDespesa(fd);
          if (r.erro) return setErro(r.erro);
          avisar("Despesa adicionada");
          fechar();
        });
      }}
      className="grid gap-3 rounded-xl border border-[#eef1f6] p-4 sm:grid-cols-2"
    >
      <label className={`${rotulo} sm:col-span-2`}>
        Despesa
        <select
          name="categoria_id"
          required
          autoFocus
          value={escolhida}
          onChange={(e) => {
            setEscolhida(e.target.value);
            setAquisicao(categorias.find((c) => c.id === e.target.value)?.aquisicao ?? false);
          }}
          className={campo}
        >
          <option value="" disabled>Escolha</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          <option value="nova">Outra (escrever o nome)</option>
        </select>
      </label>
      {escolhida === "nova" && (
        <label className={`${rotulo} sm:col-span-2`}>
          Nome
          <input name="nome" required minLength={2} maxLength={60} autoComplete="off" className={campo} />
        </label>
      )}
      <label className={rotulo}>
        Valor (R$)
        <input name="valor" required inputMode="decimal" placeholder="0,00" autoComplete="off" className={campo} />
      </label>
      <label className={rotulo}>
        Polo
        <select name="polo_id" defaultValue="" className={campo}>
          <option value="">Geral</option>
          {polos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 font-semibold text-[#33405f] sm:col-span-2">
        <input type="checkbox" name="aquisicao" checked={aquisicao} onChange={(e) => setAquisicao(e.target.checked)} className="h-5 w-5 accent-marinho" /> Traz alunos
      </label>
      {categoria && categoria.aquisicao !== aquisicao && (
        <p className="text-sm text-suave sm:col-span-2">Essa mudança vale para todas as despesas de “{categoria.nome}”, também as antigas.</p>
      )}
      <p className="text-sm text-suave sm:col-span-2">Entra em Despesas como paga hoje.</p>
      {erro && <p role="alert" className="font-semibold text-perigo sm:col-span-2">{erro}</p>}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={fechar} className={botaoSecundario}>Cancelar</button>
        <button type="submit" disabled={salvando} className={botaoPrimario}>{salvando ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}

function Editor({ inicial, pronto, cancelar }: { inicial: Categoria; pronto: () => void; cancelar: () => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        iniciar(async () => {
          const r = await salvarCategoria(inicial.id, String(fd.get("nome") ?? ""), fd.get("aquisicao") === "on");
          if (r.erro) return setErro(r.erro);
          avisar("Salvo");
          pronto();
        });
      }}
      className="flex flex-wrap items-center gap-3"
    >
      <input name="nome" required minLength={2} maxLength={60} defaultValue={inicial.nome} aria-label="Nome da categoria" autoFocus autoComplete="off" className={`${campo} flex-1 basis-40`} />
      <label className="flex items-center gap-2 font-semibold text-[#33405f]">
        <input type="checkbox" name="aquisicao" defaultChecked={inicial.aquisicao} className="h-5 w-5 accent-marinho" /> Traz alunos
      </label>
      <button type="submit" disabled={salvando} className={botaoPrimario}>Salvar</button>
      <button type="button" onClick={cancelar} className={botaoSecundario}>Cancelar</button>
      {erro && <p role="alert" className="w-full font-semibold text-perigo">{erro}</p>}
    </form>
  );
}
