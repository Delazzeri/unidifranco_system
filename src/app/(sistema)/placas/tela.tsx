"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { botaoPrimario, botaoSecundario, campo, painel, rotulo } from "@/components/estilos";
import { buscarEndereco, enderecoDoPonto, porCidade, type Local, type Opcao, type Placa } from "@/lib/placas";
import { apagarPlaca, salvarPlaca } from "./actions";
import { Mapa, type Foco, type Ponto } from "./mapa";

type Rascunho = { id: string | null; nome: string; observacao: string; endereco: string; cidade: string; ponto: Ponto | null; /** Opção de Como conheceu; "" = sem vínculo; "nova" = criar. */ origemId: string };

const VAZIO: Rascunho = { id: null, nome: "", observacao: "", endereco: "", cidade: "", ponto: null, origemId: "" };

const emAlunos = (n: number) => `${n} ${n === 1 ? "aluno" : "alunos"}`;

export function TelaPlacas({ placas, opcoes }: { placas: Placa[]; opcoes: Opcao[] }) {
  const router = useRouter();
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [foco, setFoco] = useState<Foco | null>(null);
  const [lendoPonto, setLendoPonto] = useState(false);
  const pedido = useRef(0);
  const [excluindo, iniciar] = useTransition();
  const cidades = porCidade(placas);
  const alunos = useMemo(() => new Map(opcoes.map((o) => [o.id, o.alunos])), [opcoes]);
  const ligadas = new Set(placas.map((p) => p.origem_id));
  const foraDoMapa = opcoes.filter((o) => !ligadas.has(o.id));
  const total = opcoes.reduce((s, o) => s + (ligadas.has(o.id) ? o.alunos : 0), 0);

  function abrir(p: Placa) {
    if (rascunho) return;
    setSelecionada(p.id);
    setFoco({ pontos: [p] });
  }

  function editar(r: Rascunho) {
    pedido.current++;
    setLendoPonto(false);
    setSelecionada(null);
    setRascunho(r);
    if (r.ponto) setFoco({ pontos: [r.ponto] });
  }

  function fechar() {
    pedido.current++;
    setLendoPonto(false);
    setRascunho(null);
  }

  // Tocou no mapa ou arrastou o pino: guarda o ponto e procura o endereço dele.
  async function marcar(ponto: Ponto) {
    if (!rascunho) return setSelecionada(null);
    const n = ++pedido.current;
    setRascunho((r) => r && { ...r, ponto });
    setLendoPonto(true);
    try {
      const local = await enderecoDoPonto(ponto.latitude, ponto.longitude);
      if (n === pedido.current && local) setRascunho((r) => r && { ...r, endereco: local.endereco, cidade: local.cidade || r.cidade });
    } catch {
      if (n === pedido.current) avisar("Endereço não encontrado: escreva a cidade");
    } finally {
      if (n === pedido.current) setLendoPonto(false);
    }
  }

  function escolherLocal(l: Local) {
    pedido.current++;
    setLendoPonto(false);
    const ponto = { latitude: l.latitude, longitude: l.longitude };
    setRascunho((r) => r && { ...r, ponto, endereco: l.endereco, cidade: l.cidade || r.cidade });
    setFoco({ pontos: [ponto] });
  }

  function excluir(p: Placa) {
    if (!confirm(`Excluir a placa “${p.nome}” do mapa?`)) return;
    iniciar(async () => {
      const r = await apagarPlaca(p.id);
      if (r.erro) return avisar(r.erro);
      avisar("Placa excluída");
      setSelecionada(null);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {/* "isolate": os controles do mapa não passam por cima do menu nem das janelas. */}
      <div data-tour="mapa-placas" className={`relative isolate overflow-hidden rounded-2xl bg-white lg:h-[calc(100dvh-7rem)] ${rascunho ? "h-[38dvh]" : "h-[62dvh]"}`}>
        <Mapa
          placas={rascunho?.id ? placas.filter((p) => p.id !== rascunho.id) : placas}
          alunos={alunos}
          selecionada={selecionada}
          rascunho={rascunho?.ponto ?? null}
          foco={foco}
          marcando={rascunho !== null}
          aoTocar={marcar}
          aoEscolher={(id) => {
            const p = placas.find((x) => x.id === id);
            if (p) abrir(p);
          }}
        />
        <p aria-live="polite" className="pointer-events-none absolute top-3 left-3 z-[1100] flex items-baseline gap-1.5 rounded-xl bg-white px-4 py-2 shadow-md">
          <b className="font-titulo text-2xl leading-none text-marinho">{placas.length}</b>
          <span className="font-semibold text-suave">{placas.length === 1 ? "placa" : "placas"}</span>
          <b className="ml-3 font-titulo text-2xl leading-none text-marinho">{total}</b>
          <span className="font-semibold text-suave">{total === 1 ? "aluno" : "alunos"}</span>
        </p>
      </div>

      <div className="flex flex-col gap-4 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        {rascunho ? (
          <Formulario
            key={rascunho.id ?? "nova"}
            r={rascunho}
            mudar={(m) => setRascunho((r) => r && { ...r, ...m })}
            lendoPonto={lendoPonto}
            opcoes={opcoes.filter((o) => !ligadas.has(o.id) || o.id === placas.find((p) => p.id === rascunho.id)?.origem_id)}
            escolherLocal={escolherLocal}
            fechar={fechar}
          />
        ) : (
          <>
            <button type="button" data-tour="nova-placa" onClick={() => editar(VAZIO)} className={`${botaoPrimario} shrink-0`}>
              <span aria-hidden="true" className="text-xl leading-none">+</span> Nova placa
            </button>
            {placas.length === 0 && <p className={`${painel} text-suave`}>Nenhuma placa ainda. Toque em “Nova placa” e diga onde ela fica.</p>}
            {foraDoMapa.length > 0 && (
              <section className={`${painel} shrink-0`}>
                <h2 className="text-lg font-bold">Falta colocar no mapa</h2>
                <p className="text-sm text-suave">Placas que já estão em “Como conheceu”. Toque para dizer onde fica.</p>
                <ul className="mt-2 flex flex-col divide-y divide-[#eef1f6]">
                  {foraDoMapa.map((o) => (
                    <li key={o.id} className="py-1">
                      <button type="button" onClick={() => editar({ ...VAZIO, nome: o.nome, origemId: o.id })} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-fundo">
                        <span className="min-w-0 font-semibold break-words">{o.nome}</span>
                        <span className="shrink-0 text-sm text-suave">{emAlunos(o.alunos)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {cidades.map((c) => (
              <section key={c.cidade} className={`${painel} shrink-0`}>
                <button type="button" onClick={() => setFoco({ pontos: c.placas })} className="flex w-full items-center justify-between gap-3 text-left hover:text-azul">
                  <h2 className="text-lg font-bold">{c.cidade}</h2>
                  <span className="rounded-full bg-azul-claro px-3 py-0.5 font-bold text-azul">{c.placas.length}</span>
                </button>
                <ul className="mt-2 flex flex-col divide-y divide-[#eef1f6]">
                  {c.placas.map((p) => (
                    <li key={p.id} className="group flex items-center gap-1 py-1.5">
                      <button
                        type="button"
                        onClick={() => abrir(p)}
                        aria-pressed={p.id === selecionada}
                        className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-left hover:bg-fundo ${p.id === selecionada ? "bg-azul-claro" : ""}`}
                      >
                        <span className="block font-semibold break-words">{p.nome}</span>
                        <span className="block text-sm font-semibold text-azul">{p.origem_id ? emAlunos(alunos.get(p.origem_id) ?? 0) : "Sem vínculo com Como conheceu"}</span>
                        {p.endereco && <span className="block text-sm break-words text-suave">{p.endereco}</span>}
                        {p.id === selecionada && p.observacao && <span className="mt-1 block text-sm break-words whitespace-pre-line">{p.observacao}</span>}
                      </button>
                      <span className="acoes-hover flex shrink-0">
                        <Dica texto="Alterar">
                          <button
                            type="button"
                            aria-label={`Alterar ${p.nome}`}
                            className={botaoIconeLista}
                            onClick={() =>
                              editar({ id: p.id, nome: p.nome, observacao: p.observacao ?? "", endereco: p.endereco ?? "", cidade: p.cidade, ponto: { latitude: p.latitude, longitude: p.longitude }, origemId: p.origem_id ?? "" })
                            }
                          >
                            <Icone d={ICONES.lapis} />
                          </button>
                        </Dica>
                        <Dica texto="Excluir">
                          <button type="button" disabled={excluindo} aria-label={`Excluir ${p.nome}`} className={`${botaoIconeLista} hover:text-perigo`} onClick={() => excluir(p)}>
                            <Icone d={ICONES.lixeira} />
                          </button>
                        </Dica>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function Formulario({
  r,
  mudar,
  lendoPonto,
  opcoes,
  escolherLocal,
  fechar,
}: {
  r: Rascunho;
  mudar: (m: Partial<Rascunho>) => void;
  lendoPonto: boolean;
  opcoes: Opcao[];
  escolherLocal: (l: Local) => void;
  fechar: () => void;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Local[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  async function procurar() {
    if (busca.trim().length < 3 || buscando) return;
    setErro(null);
    setBuscando(true);
    try {
      setAchados(await buscarEndereco(busca));
    } catch {
      setAchados(null);
      setErro("A busca de endereço não respondeu. Tente de novo ou toque no mapa.");
    } finally {
      setBuscando(false);
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!r.ponto) return setErro("Busque o endereço ou toque no mapa onde fica a placa.");
    const fd = new FormData();
    if (r.id) fd.set("id", r.id);
    fd.set("nome", r.nome);
    fd.set("observacao", r.observacao);
    fd.set("endereco", r.endereco);
    fd.set("cidade", r.cidade);
    fd.set("origem_id", r.origemId);
    fd.set("latitude", String(r.ponto.latitude));
    fd.set("longitude", String(r.ponto.longitude));
    setErro(null);
    iniciar(async () => {
      const resposta = await salvarPlaca(fd);
      if (resposta.erro) return setErro(resposta.erro);
      avisar(r.id ? "Salvo" : "Placa no mapa");
      router.refresh();
      fechar();
    });
  }

  return (
    <div className={`${painel} flex flex-col gap-4`}>
      <h2 className="font-titulo text-lg font-semibold text-marinho">{r.id ? "Alterar placa" : "Nova placa"}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void procurar();
        }}
        className="flex flex-col gap-2"
      >
        <label className={rotulo} htmlFor="busca-placa">
          Onde fica
        </label>
        <div className="flex gap-2">
          <input
            id="busca-placa"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            maxLength={200}
            placeholder="Rua e cidade"
            autoComplete="off"
            autoFocus
            enterKeyHint="search"
            className={`${campo} min-w-0`}
          />
          <button type="submit" disabled={buscando || busca.trim().length < 3} className={`${botaoSecundario} shrink-0 px-4`}>
            {buscando ? "Buscando…" : "Buscar"}
          </button>
        </div>
        <p className="text-sm text-suave">Ou toque no mapa. Depois, arraste o pino vermelho para o lugar exato.</p>
        {achados?.length === 0 && <p className="font-semibold text-alerta">Não achei na região. Tente só a rua e a cidade, ou toque no mapa.</p>}
        {achados && achados.length > 0 && (
          <ul className="flex flex-col divide-y divide-[#eef1f6] rounded-xl border border-borda">
            {achados.map((l, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => {
                    escolherLocal(l);
                    setAchados(null);
                  }}
                  className="w-full px-3 py-2.5 text-left hover:bg-fundo"
                >
                  <span className="block font-semibold">{l.endereco}</span>
                  <span className="block text-sm text-suave">{l.cidade}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      <form onSubmit={salvar} className="flex flex-col gap-4">
        {r.ponto && (
          <>
            <label className={rotulo}>
              Nome da placa *
              <input value={r.nome} onChange={(e) => mudar({ nome: e.target.value })} required maxLength={120} placeholder="Ex.: Descida do shopping" autoComplete="off" className={campo} />
            </label>
            <label className={rotulo}>
              Placa em “Como conheceu”
              <select value={r.origemId} onChange={(e) => mudar({ origemId: e.target.value })} className={campo}>
                <option value="">Sem vínculo (não conta alunos)</option>
                <option value="nova">+ Criar com o nome acima</option>
                {opcoes.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nome} ({emAlunos(o.alunos)})
                  </option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Endereço
              <input value={r.endereco} onChange={(e) => mudar({ endereco: e.target.value })} maxLength={300} placeholder={lendoPonto ? "Procurando…" : ""} autoComplete="off" className={campo} />
            </label>
            <label className={rotulo}>
              Cidade *
              <input value={r.cidade} onChange={(e) => mudar({ cidade: e.target.value })} required maxLength={80} placeholder={lendoPonto ? "Procurando…" : ""} autoComplete="off" className={campo} />
            </label>
            <label className={rotulo}>
              Observação
              <textarea value={r.observacao} onChange={(e) => mudar({ observacao: e.target.value })} maxLength={1000} rows={2} className={`${campo} h-auto py-2`} />
            </label>
          </>
        )}
        {erro && (
          <p role="alert" className="font-semibold text-perigo">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={fechar} className={botaoSecundario}>
            Cancelar
          </button>
          <button type="submit" disabled={salvando || lendoPonto || !r.ponto} className={botaoPrimario}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </div>
  );
}
