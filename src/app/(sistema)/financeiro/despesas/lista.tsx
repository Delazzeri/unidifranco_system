"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { CampoData } from "@/components/campo-data";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo, selo } from "@/components/estilos";
import { formatarData, formatarMoeda } from "@/lib/formatos";
import { createClient } from "@/lib/supabase/client";
import { descartarComprovante, excluirDespesa, pagarDespesa, salvarDespesa } from "../actions";

type Opcao = { id: string; nome: string };
export type Despesa = {
  id: string;
  fixa: boolean;
  descricao: string;
  categoria: string;
  poloId: string | null;
  polo: string;
  valor: number;
  vencimento: string;
  pagoEm: string | null;
  observacao: string | null;
  comprovante: string | null;
  situacao: "paga" | "vencida" | "aberta";
};

const SELO = {
  paga: { rotulo: "Paga", classe: "bg-sucesso-claro text-sucesso" },
  vencida: { rotulo: "Vencida", classe: "bg-perigo-claro text-perigo" },
  aberta: { rotulo: "A pagar", classe: "bg-azul-claro text-[#005a8e]" },
};
const EXTENSAO: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function abrirComprovante(caminho: string) {
  // A aba abre antes da espera: depois dela o navegador bloquearia.
  const aba = window.open("", "_blank");
  const { data } = await createClient().storage.from("comprovantes").createSignedUrl(caminho, 300);
  if (data?.signedUrl && aba) {
    aba.opener = null;
    aba.location.href = data.signedUrl;
  } else {
    aba?.close();
    avisar("Não foi possível abrir o comprovante");
  }
}

export function ListaDespesas({
  despesas,
  categorias,
  polos,
  hoje,
  vencimentoInicial,
}: {
  despesas: Despesa[];
  categorias: Opcao[];
  polos: Opcao[];
  hoje: string;
  vencimentoInicial: string;
}) {
  const [editando, setEditando] = useState<Despesa | "nova" | null>(null);
  const [excluindo, setExcluindo] = useState<Despesa | null>(null);
  const [ocupado, iniciar] = useTransition();
  const total = despesas.reduce((s, d) => s + d.valor, 0);

  function pagar(d: Despesa) {
    iniciar(async () => {
      const r = await pagarDespesa(d.id, !d.pagoEm);
      avisar(r.erro ?? (d.pagoEm ? "Pagamento desfeito" : "Marcada como paga hoje"));
    });
  }

  return (
    <>
      <div>
        <button type="button" data-tour="nova-despesa" onClick={() => setEditando("nova")} className={botaoPrimario}>
          <span aria-hidden="true" className="text-xl leading-none">+</span> Nova despesa
        </button>
      </div>
      {despesas.length === 0 ? (
        <p className={`${painel} text-suave`}>Nenhuma despesa aqui.</p>
      ) : (
        <section className={`${painel} flex flex-col gap-2`}>
          <span className="text-right text-suave">
            {despesas.length} {despesas.length === 1 ? "despesa" : "despesas"} · <b className="text-tinta tabular-nums">{formatarMoeda(total)}</b>
          </span>
          <ul className="flex flex-col divide-y divide-[#eef1f6]">
            {despesas.map((d) => (
              <li key={d.id} className="group flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                <div className="min-w-0 flex-1 basis-52">
                  <span className="block truncate font-semibold">{d.descricao}</span>
                  <span className="text-sm text-suave">
                    {d.categoria} · {d.polo} · {d.pagoEm ? `paga em ${formatarData(d.pagoEm)}` : `vence ${formatarData(d.vencimento)}`}
                    {d.fixa && " · todo mês"}
                  </span>
                </div>
                <span className={`${selo} ${SELO[d.situacao].classe}`}>{SELO[d.situacao].rotulo}</span>
                <b className="min-w-24 text-right tabular-nums">{formatarMoeda(d.valor)}</b>
                <div className="ml-auto flex">
                  <span className="acoes-hover flex">
                    <Dica texto="Alterar">
                      <button type="button" onClick={() => setEditando(d)} aria-label={`Alterar ${d.descricao}`} className={botaoIconeLista}>
                        <Icone d={ICONES.lapis} />
                      </button>
                    </Dica>
                    <Dica texto="Excluir">
                      <button type="button" onClick={() => setExcluindo(d)} aria-label={`Excluir ${d.descricao}`} className={`${botaoIconeLista} hover:text-perigo`}>
                        <Icone d={ICONES.lixeira} />
                      </button>
                    </Dica>
                  </span>
                  {d.comprovante && (
                    <Dica texto="Ver comprovante">
                      <button type="button" onClick={() => void abrirComprovante(d.comprovante!)} aria-label={`Ver comprovante de ${d.descricao}`} className={botaoIconeLista}>
                        <Icone d={ICONES.olho} />
                      </button>
                    </Dica>
                  )}
                  <Dica texto={d.pagoEm ? "Desfazer pagamento" : "Marcar como paga hoje"}>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => pagar(d)}
                      aria-label={`${d.pagoEm ? "Desfazer pagamento de" : "Marcar como paga"} ${d.descricao}`}
                      className={botaoIconeLista}
                    >
                      <Icone d={d.pagoEm ? ICONES.reabrir : ICONES.certo} />
                    </button>
                  </Dica>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {editando && (
        <Formulario
          item={editando === "nova" ? null : editando}
          categorias={categorias}
          polos={polos}
          hoje={hoje}
          vencimentoInicial={vencimentoInicial}
          fechar={() => setEditando(null)}
        />
      )}
      {excluindo && <Excluir item={excluindo} fechar={() => setExcluindo(null)} />}
    </>
  );
}

const janela = "m-auto w-[min(100%-2rem,36rem)] rounded-2xl p-0 backdrop:bg-marinho/30";

function Excluir({ item, fechar }: { item: Despesa; fechar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [ocupado, iniciar] = useTransition();
  useEffect(() => {
    dialogo.current?.showModal();
  }, []);
  function excluir(proximas: boolean) {
    iniciar(async () => {
      const r = await excluirDespesa(item.id, proximas);
      if (r.erro) return avisar(r.erro);
      avisar("Despesa excluída");
      dialogo.current?.close();
    });
  }
  return (
    <dialog ref={dialogo} onClose={fechar} aria-labelledby="titulo-excluir" className={janela}>
      <div className="flex flex-col gap-4 p-5">
        <h2 id="titulo-excluir" className="font-titulo text-lg font-semibold text-marinho">Excluir “{item.descricao}”?</h2>
        <p>
          Vencimento {formatarData(item.vencimento)}, {formatarMoeda(item.valor)}.
          {item.fixa && " Esta despesa se repete todo mês. As que já foram pagas ficam guardadas."}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => dialogo.current?.close()} className={botaoSecundario}>Cancelar</button>
          <button type="button" disabled={ocupado} onClick={() => excluir(false)} className={`${botaoSecundario} text-perigo`}>
            {item.fixa ? "Só esta" : "Excluir"}
          </button>
          {item.fixa && (
            <button type="button" disabled={ocupado} onClick={() => excluir(true)} className={`${botaoSecundario} text-perigo`}>
              Esta e as próximas
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

function Formulario({
  item,
  categorias,
  polos,
  hoje,
  vencimentoInicial,
  fechar,
}: {
  item: Despesa | null;
  categorias: Opcao[];
  polos: Opcao[];
  hoje: string;
  vencimentoInicial: string;
  fechar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const novo = useRef<string | null>(null);
  const salvou = useRef(false);
  const [arquivo, setArquivo] = useState(item?.comprovante ?? null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  function aoFechar() {
    // Comprovante enviado e não salvo: apaga para não ficar perdido.
    if (!salvou.current && novo.current) void descartarComprovante(novo.current);
    fechar();
  }

  async function enviar(f: File) {
    const ext = EXTENSAO[f.type];
    if (!ext) return setErro("O comprovante precisa ser PDF ou imagem.");
    if (f.size > 5 * 1024 * 1024) return setErro("O comprovante pode ter até 5 MB.");
    setErro(null);
    setEnviando(true);
    const caminho = `${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from("comprovantes").upload(caminho, f, { contentType: f.type });
    setEnviando(false);
    if (error) return setErro("Não foi possível enviar o comprovante.");
    if (novo.current) void descartarComprovante(novo.current);
    novo.current = caminho;
    setArquivo(caminho);
  }

  return (
    <dialog ref={dialogo} onClose={aoFechar} aria-labelledby="titulo-despesa" className={janela}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setErro(null);
          iniciar(async () => {
            const r = await salvarDespesa(fd);
            if (r.erro) return setErro(r.erro);
            salvou.current = true;
            if (novo.current && novo.current !== fd.get("comprovante_path")) void descartarComprovante(novo.current);
            avisar(item ? "Salvo" : "Despesa adicionada");
            dialogo.current?.close();
          });
        }}
        className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5"
      >
        <h2 id="titulo-despesa" className="font-titulo text-lg font-semibold text-marinho">{item ? "Alterar despesa" : "Nova despesa"}</h2>
        {item && <input type="hidden" name="id" value={item.id} />}
        <input type="hidden" name="comprovante_path" value={arquivo ?? ""} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={`${rotulo} sm:col-span-2`}>
            Descrição *
            <input name="descricao" required minLength={2} maxLength={150} defaultValue={item?.descricao} placeholder="Ex.: Aluguel de janeiro" className={campo} autoComplete="off" autoFocus />
          </label>
          <label className={rotulo}>
            Categoria *
            <input name="categoria" list="categorias-despesa" required minLength={2} maxLength={60} defaultValue={item?.categoria} placeholder="Ex.: Luz" className={campo} autoComplete="off" />
            <datalist id="categorias-despesa">
              {categorias.map((c) => <option key={c.id} value={c.nome} />)}
            </datalist>
          </label>
          <label className={rotulo}>
            Polo
            <select name="polo_id" defaultValue={item?.poloId ?? ""} className={campo}>
              <option value="">Geral</option>
              {polos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
          <label className={rotulo}>
            Valor (R$) *
            <input name="valor" required inputMode="decimal" defaultValue={item ? item.valor.toFixed(2).replace(".", ",") : ""} placeholder="0,00" className={campo} autoComplete="off" />
          </label>
          <div className={rotulo}>
            Vencimento *
            <CampoData name="vencimento" required defaultValue={item?.vencimento ?? vencimentoInicial} className={campo} />
          </div>
          <div className={rotulo}>
            Paga em
            <CampoData name="pago_em" defaultValue={item?.pagoEm} max={hoje} className={campo} />
          </div>
          <div className={rotulo}>
            Comprovante
            <input
              ref={entrada}
              type="file"
              hidden
              accept={Object.keys(EXTENSAO).join(",")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void enviar(f);
                e.target.value = "";
              }}
            />
            <span className="flex gap-2">
              <button type="button" disabled={enviando} onClick={() => entrada.current?.click()} className={`${botaoSecundario} flex-1`}>
                {enviando ? "Enviando…" : arquivo ? "Trocar" : "Anexar"}
              </button>
              {arquivo && (
                <button type="button" onClick={() => setArquivo(null)} className="px-2 font-semibold text-suave hover:text-perigo">Remover</button>
              )}
            </span>
          </div>
          <label className={`${rotulo} sm:col-span-2`}>
            Observação
            <textarea name="observacao" maxLength={500} rows={2} defaultValue={item?.observacao ?? ""} className={`${campo} h-auto py-2`} />
          </label>
          {!item && (
            <label className="flex items-center gap-3 text-[15px] font-semibold text-[#33405f] sm:col-span-2">
              <input type="checkbox" name="repetir" className="h-5 w-5 accent-marinho" />
              Repetir todo mês, no mesmo dia
            </label>
          )}
          {item?.fixa && (
            <label className="flex items-center gap-3 text-[15px] font-semibold text-[#33405f] sm:col-span-2">
              <input type="checkbox" name="proximas" className="h-5 w-5 accent-marinho" />
              Mudar também os próximos meses
            </label>
          )}
        </div>
        {erro && <p role="alert" className="font-semibold text-perigo">{erro}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => dialogo.current?.close()} className={botaoSecundario}>Cancelar</button>
          <button type="submit" disabled={salvando || enviando} className={botaoPrimario}>{salvando ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </dialog>
  );
}
