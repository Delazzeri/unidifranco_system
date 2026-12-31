"use client";

import { useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel, tituloPainel } from "@/components/estilos";
import { formatarMoeda, lerMoeda } from "@/lib/formatos";
import { valorLiquido } from "@/lib/financeiro";
import { excluirCategoria, salvarCategoria, salvarTaxas } from "../actions";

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

export function Categorias({ categorias }: { categorias: Categoria[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div>
        <h2 className={tituloPainel}>Categorias de despesa</h2>
        <p className="text-suave">Marque “traz alunos” no que é gasto para conquistar aluno, como marketing. Vai servir para calcular quanto custa cada aluno novo.</p>
      </div>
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
      {editando === "nova" ? (
        <Editor pronto={() => setEditando(null)} cancelar={() => setEditando(null)} />
      ) : (
        <button type="button" onClick={() => setEditando("nova")} className={`${botaoSecundario} self-start`}>+ Nova categoria</button>
      )}
    </section>
  );
}

function Editor({ inicial, pronto, cancelar }: { inicial?: Categoria; pronto: () => void; cancelar: () => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        iniciar(async () => {
          const r = await salvarCategoria(inicial?.id ?? null, String(fd.get("nome") ?? ""), fd.get("aquisicao") === "on");
          if (r.erro) return setErro(r.erro);
          avisar("Salvo");
          pronto();
        });
      }}
      className="flex flex-wrap items-center gap-3"
    >
      <input name="nome" required minLength={2} maxLength={60} defaultValue={inicial?.nome} aria-label="Nome da categoria" autoFocus autoComplete="off" className={`${campo} flex-1 basis-40`} />
      <label className="flex items-center gap-2 font-semibold text-[#33405f]">
        <input type="checkbox" name="aquisicao" defaultChecked={inicial?.aquisicao} className="h-5 w-5 accent-marinho" /> Traz alunos
      </label>
      <button type="submit" disabled={salvando} className={botaoPrimario}>Salvar</button>
      <button type="button" onClick={cancelar} className={botaoSecundario}>Cancelar</button>
      {erro && <p role="alert" className="w-full font-semibold text-perigo">{erro}</p>}
    </form>
  );
}
