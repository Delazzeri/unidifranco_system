import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { lerMes, limitesDoMes, situacaoDespesa } from "@/lib/financeiro";
import { tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { EscolherMes } from "../mes";
import { ListaDespesas, type Despesa } from "./lista";

export const metadata: Metadata = { title: "Despesas" };

const SITUACAO = { todas: "Todas do mês", aberta: "A pagar", paga: "Pagas", vencida: "Vencidas (todos os meses)" } as const;
type Filtro = keyof typeof SITUACAO;

export default function Page(props: PageProps<"/financeiro/despesas">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className={tituloPagina}>Despesas</h1>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const hoje = hojeISO();
  const mes = lerMes(sp.mes, hoje);
  const filtro = (Object.keys(SITUACAO) as Filtro[]).find((f) => f === sp.situacao) ?? "todas";
  const polo = typeof sp.polo === "string" && /^([0-9a-f-]{36}|geral)$/i.test(sp.polo) ? sp.polo : "";
  const href = (p: { situacao?: Filtro; mes?: string; polo?: string }) => {
    const u = new URLSearchParams();
    const s = p.situacao ?? filtro;
    const m = p.mes ?? mes;
    const l = p.polo ?? polo;
    if (s !== "todas") u.set("situacao", s);
    if (m !== hoje.slice(0, 7)) u.set("mes", m);
    if (l) u.set("polo", l);
    return `/financeiro/despesas${u.size ? `?${u}` : ""}`;
  };

  const supabase = await createClient();
  const { de, ate } = limitesDoMes(mes);
  let consulta = supabase
    .from("despesas")
    .select("id, fixa_id, descricao, categoria_id, polo_id, valor, vencimento, pago_em, observacao, comprovante_path, categoria:categorias_despesa(nome), polo:polos(nome)");
  consulta = filtro === "vencida" ? consulta.is("pago_em", null).lt("vencimento", hoje) : consulta.gte("vencimento", de).lt("vencimento", ate);
  if (polo) consulta = polo === "geral" ? consulta.is("polo_id", null) : consulta.eq("polo_id", polo);
  const [{ data, error }, { data: categorias }, { data: polos }] = await Promise.all([
    consulta.order("vencimento").order("descricao"),
    supabase.from("categorias_despesa").select("id, nome").order("nome"),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);

  const despesas: Despesa[] = (data ?? [])
    .map((d) => ({
      id: d.id,
      fixa: d.fixa_id !== null,
      descricao: d.descricao,
      categoriaId: d.categoria_id,
      categoria: d.categoria?.nome ?? "—",
      poloId: d.polo_id,
      polo: d.polo?.nome ?? "Geral",
      valor: d.valor,
      vencimento: d.vencimento,
      pagoEm: d.pago_em,
      observacao: d.observacao,
      comprovante: d.comprovante_path,
      situacao: situacaoDespesa(d, hoje),
    }))
    .filter((d) => filtro === "todas" || filtro === "vencida" || (filtro === "paga" ? d.situacao === "paga" : d.situacao !== "paga"));

  return (
    <>
      <FiltrosCelular
        sempre
        grupos={[
          { rotulo: "Mostrar", atual: href({}), opcoes: (Object.keys(SITUACAO) as Filtro[]).map((f) => ({ rotulo: SITUACAO[f], href: href({ situacao: f }) })) },
          {
            rotulo: "Polo",
            atual: href({}),
            opcoes: [
              { rotulo: "Todos", href: href({ polo: "" }) },
              { rotulo: "Geral", href: href({ polo: "geral" }) },
              ...(polos ?? []).map((p) => ({ rotulo: p.nome, href: href({ polo: p.id }) })),
            ],
          },
        ]}
      />
      {filtro !== "vencida" && <EscolherMes mes={mes} href={(m) => href({ mes: m })} />}
      {error ? (
        <p className="rounded-2xl bg-white p-5 text-perigo">Não foi possível carregar as despesas. Atualize a página.</p>
      ) : (
        <ListaDespesas
          despesas={despesas}
          categorias={categorias ?? []}
          polos={polos ?? []}
          hoje={hoje}
          vencimentoInicial={mes === hoje.slice(0, 7) ? hoje : `${mes}-01`}
        />
      )}
    </>
  );
}
