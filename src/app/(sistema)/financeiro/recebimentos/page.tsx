import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { contemPalavras } from "@/lib/busca";
import { SITUACOES, lerMes, limitesDoMes, type Situacao } from "@/lib/financeiro";
import { botaoSecundario, campo, tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { EscolherMes } from "../mes";
import { ListaRecebimentos, type Parcela } from "./lista";

export const metadata: Metadata = { title: "Recebimentos" };

const FILTROS: Situacao[] = ["aberta", "atrasada", "conferir", "paga", "sem_data"];
// Estas olham um mês por vez; as outras mostram tudo.
const POR_MES = new Set<Situacao>(["aberta", "paga"]);

export default function Page(props: PageProps<"/financeiro/recebimentos">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Recebimentos</h1>
        <p className="text-suave">Pix, dinheiro e cartão entram como recebidos no cadastro. Os boletos ficam aqui até você marcar que foram pagos.</p>
      </div>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const hoje = hojeISO();
  const situacao = FILTROS.find((f) => f === sp.situacao) ?? "aberta";
  const mes = lerMes(sp.mes, hoje);
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const porMes = POR_MES.has(situacao) && !q;
  const href = (p: { situacao?: Situacao; mes?: string }) => {
    const u = new URLSearchParams({ situacao: p.situacao ?? situacao });
    const m = p.mes ?? mes;
    if (m !== hoje.slice(0, 7)) u.set("mes", m);
    if (q) u.set("q", q);
    return `/financeiro/recebimentos?${u}`;
  };

  const supabase = await createClient();
  const { de, ate } = limitesDoMes(mes);
  const parcelas: Parcela[] = [];
  let falhou = false;
  // O banco devolve no máximo 1000 linhas por vez.
  for (let i = 0; ; i += 1000) {
    let consulta = supabase
      .from("parcelas_lista")
      .select("id, aluno_id, nome, matricula_numero, numero, total, forma, valor, valor_liquido, taxa, vencimento, pago_em, situacao, telefone, asaas_id, asaas_link")
      .eq("situacao", situacao);
    if (porMes) {
      const coluna = situacao === "paga" ? "pago_em" : "vencimento";
      consulta = consulta.gte(coluna, de).lt(coluna, ate);
    }
    // A conferir: por aluno, para comparar com o Asaas de uma vez só.
    const { data, error } = await consulta
      .order(situacao === "conferir" || situacao === "sem_data" ? "nome" : situacao === "paga" ? "pago_em" : "vencimento", { ascending: situacao !== "paga" })
      .order("aluno_id")
      .order("vencimento")
      .order("id")
      .range(i, i + 999);
    if (error) falhou = true;
    for (const p of data ?? []) {
      if (!p.id || !p.aluno_id || !p.nome || p.valor === null || !p.forma) continue;
      if (q && !contemPalavras(p.nome, q)) continue;
      parcelas.push({
        id: p.id,
        alunoId: p.aluno_id,
        nome: p.nome,
        matricula: p.matricula_numero ?? 0,
        numero: p.numero ?? 1,
        total: p.total ?? 1,
        forma: p.forma,
        valor: p.valor,
        liquido: p.valor_liquido ?? p.valor,
        taxa: p.taxa,
        vencimento: p.vencimento,
        pagoEm: p.pago_em,
        telefone: p.telefone,
        noAsaas: p.asaas_id !== null,
        link: p.asaas_link,
      });
    }
    if (!data || data.length < 1000) break;
  }

  return (
    <>
      <FiltrosCelular sempre grupos={[{ rotulo: "Mostrar", atual: href({}), opcoes: FILTROS.map((f) => ({ rotulo: SITUACOES[f].rotulo, href: href({ situacao: f }) })) }]} />
      <div className="flex flex-wrap items-center gap-3">
        {porMes && <EscolherMes mes={mes} href={(m) => href({ mes: m })} />}
        <form className="flex min-w-0 flex-1 gap-2 sm:max-w-md">
          <input type="hidden" name="situacao" value={situacao} />
          <input name="q" key={q} defaultValue={q} placeholder="Nome do aluno" aria-label="Buscar aluno" className={campo} />
          <button className={botaoSecundario}>Buscar</button>
        </form>
      </div>
      {falhou ? (
        <p className="rounded-2xl bg-white p-5 text-perigo">Não foi possível carregar os recebimentos. Atualize a página.</p>
      ) : (
        <ListaRecebimentos key={`${situacao}-${mes}-${q}`} parcelas={parcelas} situacao={situacao} hoje={hoje} />
      )}
    </>
  );
}
