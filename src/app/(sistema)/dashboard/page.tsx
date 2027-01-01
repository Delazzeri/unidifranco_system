import { EsqueletoPaineis } from "@/components/esqueleto";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { FORMA_PAGAMENTO, STATUS_MATRICULA, hojeISO, type StatusMatricula } from "@/lib/formatos";
import { painel, tituloPagina, tituloPainel } from "@/components/estilos";
import { Barras, Colunas, type Linha } from "./graficos";
import { dinheiroCurto } from "./dinheiro";

export const metadata: Metadata = { title: "Dashboard" };

// Fase 5: só números agregados, calculados no banco por `painel_dashboard`.
export default function Page(props: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<EsqueletoPaineis />}>
      <Dashboard searchParams={props.searchParams} />
    </Suspense>
  );
}

type Dados = {
  totais: { matriculas: number; alunos: number; faturamento: number; ticket_medio: number; cancelados: number; repasse: number; repasse_sem_valor: number };
  por_situacao: Record<string, number>;
  por_mes: { mes: string; matriculas: number; faturamento: number }[];
  por_curso: { nome: string; n: number }[];
  por_especifico: { nome: string; n: number }[];
  por_vendedor: { nome: string; n: number; total: number }[];
  por_polo: { nome: string; n: number; total: number }[];
  por_forma: { forma: string; n: number; total: number }[];
  como_conheceu: { nome: string; n: number }[];
  origem_detalhe?: { nome: string; n: number }[];
  por_cidade: { nome: string; n: number }[];
  por_bairro?: { nome: string; n: number }[];
  por_idade: { nome: string; n: number }[];
  por_genero: { nome: string; n: number }[];
};

const PERIODOS = {
  "12m": "Últimos 12 meses",
  ano: "Este ano",
  "ano-passado": "Ano passado",
  tudo: "Tudo",
} as const;
type Periodo = keyof typeof PERIODOS;

function intervalo(p: Periodo): { de?: string; ate?: string } {
  const hoje = hojeISO();
  const [a, m] = hoje.split("-").map(Number);
  if (p === "ano") return { de: `${a}-01-01`, ate: `${a}-12-31` };
  if (p === "ano-passado") return { de: `${a - 1}-01-01`, ate: `${a - 1}-12-31` };
  if (p === "tudo") return {};
  const inicio = new Date(Date.UTC(a, m - 12, 1)).toISOString().slice(0, 10);
  return { de: inicio, ate: hoje };
}

function primeiro(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

const real = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const p = primeiro(sp.periodo);
  const periodo: Periodo = p && p in PERIODOS ? (p as Periodo) : "tudo";
  const polo = primeiro(sp.polo);

  const supabase = await createClient();
  const { de, ate } = intervalo(periodo);
  const [{ data, error }, { data: polos }] = await Promise.all([
    supabase.rpc("painel_dashboard", { de, ate, polo: polo && /^[0-9a-f-]{36}$/i.test(polo) ? polo : undefined }),
    supabase.from("polos").select("id, nome").eq("ativo", true).order("nome"),
  ]);
  if (error || !data) return <p className="text-perigo">Não foi possível carregar os números.</p>;
  const d = data as unknown as Dados;

  const link = (muda: { periodo?: Periodo; polo?: string | null }) => {
    const q = new URLSearchParams();
    const per = muda.periodo ?? periodo;
    const pl = "polo" in muda ? muda.polo : polo;
    if (per !== "tudo") q.set("periodo", per);
    if (pl) q.set("polo", pl);
    const s = q.toString();
    return s ? `/dashboard?${s}` : "/dashboard";
  };

  const contagem = (l: { nome: string; n: number }[]): Linha[] => l.map((x) => ({ nome: x.nome, valor: x.n, rotulo: x.n.toLocaleString("pt-BR") }));
  const valores = (l: { nome: string; n: number; total: number }[]): Linha[] =>
    l.map((x) => ({ nome: x.nome, valor: Number(x.total), rotulo: dinheiroCurto(Number(x.total)), extra: plural(x.n, "matrícula", "matrículas") }));

  const situacoes: Linha[] = (Object.keys(STATUS_MATRICULA) as StatusMatricula[]).map((s) => ({
    nome: STATUS_MATRICULA[s].rotulo,
    valor: d.por_situacao[s] ?? 0,
    rotulo: String(d.por_situacao[s] ?? 0),
  }));
  const formas: Linha[] = d.por_forma.map((f) => ({
    nome: FORMA_PAGAMENTO[f.forma as keyof typeof FORMA_PAGAMENTO] ?? f.forma,
    valor: Number(f.total),
    rotulo: dinheiroCurto(Number(f.total)),
    extra: plural(f.n, "pagamento", "pagamentos"),
  }));

  const pilula = (ativo: boolean) =>
    `shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${ativo ? "bg-marinho text-white" : "text-suave hover:bg-fundo hover:text-marinho"}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className={tituloPagina}>Dashboard</h1>
          <p className="text-suave">Números somados pela data de início do contrato. Matrículas canceladas ficam fora dos totais.</p>
        </div>
        {/* Filtros numa linha só, acima de tudo */}
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Período" className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1">
            {(Object.keys(PERIODOS) as Periodo[]).map((k) => (
              <Link key={k} href={link({ periodo: k })} aria-current={k === periodo ? "true" : undefined} className={pilula(k === periodo)}>
                {PERIODOS[k]}
              </Link>
            ))}
          </nav>
          {(polos ?? []).length > 0 && (
            <nav aria-label="Polo" className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1">
              <Link href={link({ polo: null })} aria-current={!polo ? "true" : undefined} className={pilula(!polo)}>
                Todos os polos
              </Link>
              {(polos ?? []).map((pl) => (
                <Link key={pl.id} href={link({ polo: pl.id })} aria-current={polo === pl.id ? "true" : undefined} className={pilula(polo === pl.id)}>
                  {pl.nome}
                </Link>
              ))}
            </nav>
          )}
          <RelatorioDoMes />
        </div>
      </div>

      <section aria-label="Totais" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Matrículas" valor={d.totais.matriculas.toLocaleString("pt-BR")} nota={d.totais.cancelados ? `+ ${plural(d.totais.cancelados, "cancelada", "canceladas")}` : undefined} />
        <Numero rotulo="Alunos" valor={d.totais.alunos.toLocaleString("pt-BR")} />
        <Numero
          rotulo="Faturamento"
          valor={real(Number(d.totais.faturamento))}
          desconto={Number(d.totais.repasse) > 0 ? `− ${real(Number(d.totais.repasse))} de repasse` : undefined}
          nota={d.totais.repasse_sem_valor > 0 ? `${plural(d.totais.repasse_sem_valor, "matrícula", "matrículas")} sem valor de repasse` : undefined}
        />
        <Numero
          rotulo="Ticket médio"
          valor={real(Number(d.totais.ticket_medio))}
          nota="por matrícula com valor"
          explicacao={explicarTicket(d.totais)}
        />
      </section>

      <Grupo titulo="Alunos e matrículas">
        <Cartao titulo="Matrículas por mês">
          <Colunas titulo="Matrículas por mês" meses={d.por_mes.map((m) => ({ mes: m.mes, valor: m.matriculas }))} />
        </Cartao>
        <Cartao titulo="Por situação" nota="Situação atual, canceladas incluídas">
          <Barras linhas={situacoes} />
        </Cartao>
        <Cartao titulo="Por curso">
          <Barras linhas={contagem(d.por_curso)} />
        </Cartao>
        <Cartao titulo="Curso específico" nota="Graduação, pós e técnicos">
          <Barras linhas={contagem(d.por_especifico)} limite={10} vazio="Nenhum curso específico escolhido no período." />
        </Cartao>
      </Grupo>

      <Grupo titulo="Vendas e faturamento">
        <Cartao titulo="Faturamento por mês">
          <Colunas titulo="Faturamento por mês" dinheiro meses={d.por_mes.map((m) => ({ mes: m.mes, valor: Number(m.faturamento) }))} />
        </Cartao>
        <Cartao titulo="Formas de pagamento" nota="Passe o mouse para ver a quantidade">
          <Barras linhas={formas} />
        </Cartao>
        <Cartao titulo="Por vendedor" nota="Valor vendido; passe o mouse para ver as matrículas">
          <Barras linhas={valores(d.por_vendedor)} />
        </Cartao>
        <Cartao titulo="Por polo" nota="Valor vendido; passe o mouse para ver as matrículas">
          <Barras linhas={valores(d.por_polo)} />
        </Cartao>
      </Grupo>

      <Grupo titulo="Perfil e origem dos alunos">
        <Cartao titulo="Como conheceu a escola">
          <Barras linhas={contagem(d.como_conheceu)} />
        </Cartao>
        <Cartao titulo="Como conheceu: qual rede, placa...">
          <Barras linhas={contagem(d.origem_detalhe ?? [])} vazio="Nenhuma opção informada no período." />
        </Cartao>
        <Cartao titulo="Cidades">
          <Barras linhas={contagem(d.por_cidade)} />
        </Cartao>
        <Cartao titulo="Bairros" nota="Onde moram os alunos; ajuda a escolher onde anunciar">
          <Barras linhas={contagem(d.por_bairro ?? [])} vazio="Nenhum bairro informado no período." />
        </Cartao>
        <Cartao titulo="Faixa de idade" nota="Idade hoje">
          <Barras linhas={contagem(d.por_idade)} />
        </Cartao>
        <Cartao titulo="Gênero">
          <Barras linhas={contagem(d.por_genero)} />
        </Cartao>
      </Grupo>
    </div>
  );
}

// O ticket é a média só das matrículas com valor preenchido (avg ignora as sem valor). Quantas são sai da própria conta:
// faturamento ÷ média (a média vem arredondada em centavos, o que não muda o inteiro).
function explicarTicket(t: Dados["totais"]) {
  const fat = Number(t.faturamento);
  const media = Number(t.ticket_medio);
  const comValor = media > 0 ? Math.round(fat / media) : 0;
  const semValor = Math.max(0, t.matriculas - comValor);
  const de = `Faturamento dividido pelas ${comValor} ${comValor === 1 ? "matrícula" : "matrículas"} com valor preenchido.`;
  return semValor > 0
    ? `${de} ${semValor} ${semValor === 1 ? "matrícula está" : "matrículas estão"} sem valor e ${semValor === 1 ? "fica" : "ficam"} fora da conta.`
    : de;
}

function Numero({ rotulo, valor, desconto, nota, explicacao }: { rotulo: string; valor: string; desconto?: string; nota?: string; explicacao?: string }) {
  if (explicacao) {
    // Explicação ao passar o mouse; no celular, ao tocar no cartão.
    return (
      <div tabIndex={0} className={`${painel} group relative flex flex-col gap-1 outline-none focus-visible:ring-2 focus-visible:ring-azul/40`}>
        <span className="flex items-center gap-1 text-sm font-semibold text-suave">
          {rotulo}
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01" />
          </svg>
        </span>
        <span className="font-titulo text-2xl font-semibold text-marinho tabular-nums sm:text-3xl">{valor}</span>
        {nota && <span className="text-sm text-suave">{nota}</span>}
        <span className="sr-only">{explicacao}</span>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 bottom-full z-30 mb-1.5 hidden rounded-md bg-tinta px-3 py-2 text-sm font-semibold text-white shadow group-hover:block group-focus:block"
        >
          {explicacao}
        </span>
      </div>
    );
  }
  return (
    <div className={`${painel} flex flex-col gap-1`}>
      <span className="text-sm font-semibold text-suave">{rotulo}</span>
      <span className="font-titulo text-2xl font-semibold text-marinho tabular-nums sm:text-3xl">{valor}</span>
      {desconto && <span className="text-sm font-semibold text-perigo tabular-nums">{desconto}</span>}
      {nota && <span className="text-sm text-suave">{nota}</span>}
    </div>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xs font-bold tracking-wider text-suave uppercase">{titulo}</h2>
      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}

function Cartao({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <div className={`${painel} flex flex-col gap-4`}>
      <div>
        <h3 className={tituloPainel}>{titulo}</h3>
        {nota && <p className="text-sm text-suave">{nota}</p>}
      </div>
      {children}
    </div>
  );
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// Relatório em PDF de um mês (só números). O do mês que acabou também é gerado sozinho no dia 1º, às 9h,
// e guardado na pasta RELATÓRIOS do Drive.
function RelatorioDoMes() {
  const [a, m] = hojeISO().split("-").map(Number);
  const meses = Array.from({ length: 13 }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - i, 1));
    const valor = d.toISOString().slice(0, 7);
    return { valor, rotulo: `${NOMES_MES[d.getUTCMonth()]} de ${d.getUTCFullYear()}${i === 0 ? " (até hoje)" : ""}` };
  });
  return (
    <form action="/dashboard/relatorio" target="_blank" className="flex items-center gap-1 rounded-xl bg-white p-1 sm:ml-auto">
      <label className="sr-only" htmlFor="relatorio-mes">Mês do relatório</label>
      <select id="relatorio-mes" name="mes" defaultValue={meses[1].valor} className="h-9 rounded-lg bg-transparent px-2 text-sm font-semibold text-tinta outline-none focus:ring-2 focus:ring-azul/25">
        {meses.map((x) => (
          <option key={x.valor} value={x.valor}>
            {x.rotulo}
          </option>
        ))}
      </select>
      <button type="submit" title="Relatório do mês em PDF" className="flex h-9 items-center gap-1.5 rounded-lg bg-marinho px-3 text-sm font-semibold text-white hover:bg-azul">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M12 18v-6M9 15l3 3 3-3" />
        </svg>
        Relatório PDF
      </button>
    </form>
  );
}
