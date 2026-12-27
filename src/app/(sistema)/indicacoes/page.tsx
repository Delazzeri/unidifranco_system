import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO, numeroMatricula } from "@/lib/formatos";
import { painel, tituloPagina, tituloPainel } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";

export const metadata: Metadata = { title: "Indicações" };

const PERIODOS = [
  { id: "tudo", rotulo: "Desde o início" },
  { id: "ano", rotulo: "Este ano" },
  { id: "12m", rotulo: "Últimos 12 meses" },
] as const;

export default function Page(props: PageProps<"/indicacoes">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Indicações</h1>
        <p className="text-suave">Quem mais trouxe alunos novos. Conta quando, no cadastro, o nome de quem indicou é escolhido na lista de alunos.</p>
      </div>
      <Suspense fallback={<EsqueletoPaineis n={2} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

type Indicado = { id: string; nome: string; criado_em: string };

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const periodo = PERIODOS.find((p) => p.id === sp.periodo)?.id ?? "tudo";
  const hoje = hojeISO();
  const inicio = periodo === "ano" ? `${hoje.slice(0, 4)}-01-01` : periodo === "12m" ? `${Number(hoje.slice(0, 4)) - 1}${hoje.slice(4)}` : null;

  const supabase = await createClient();
  let consulta = supabase
    .from("alunos")
    .select("id, nome, criado_em, indicado_por_id, origem_indicacao")
    .or("indicado_por_id.not.is.null,origem_indicacao.not.is.null")
    .order("criado_em", { ascending: false });
  if (inicio) consulta = consulta.gte("criado_em", `${inicio}T03:00:00Z`);
  const { data: indicados } = await consulta;

  const ligados = new Map<string, Indicado[]>();
  const soNome = new Map<string, { nome: string; alunos: Indicado[] }>();
  for (const a of indicados ?? []) {
    if (a.indicado_por_id) {
      ligados.set(a.indicado_por_id, [...(ligados.get(a.indicado_por_id) ?? []), a]);
    } else if (a.origem_indicacao) {
      const k = a.origem_indicacao.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const g = soNome.get(k) ?? { nome: a.origem_indicacao, alunos: [] };
      g.alunos.push(a);
      soNome.set(k, g);
    }
  }
  const { data: quem } = ligados.size
    ? await supabase.from("alunos").select("id, nome, matricula_numero").in("id", [...ligados.keys()])
    : { data: [] };
  const ranking = (quem ?? [])
    .map((q) => ({ ...q, indicados: ligados.get(q.id) ?? [] }))
    .sort((a, b) => b.indicados.length - a.indicados.length || a.nome.localeCompare(b.nome, "pt-BR"));
  const textos = [...soNome.values()].sort((a, b) => b.alunos.length - a.alunos.length || a.nome.localeCompare(b.nome, "pt-BR"));
  const href = (id: string) => (id === "tudo" ? "/indicacoes" : `/indicacoes?periodo=${id}`);

  const nomes = (lista: Indicado[]) => (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
      {lista.map((i) => (
        <Link key={i.id} href={`/alunos/${i.id}`} className="text-azul hover:underline">
          {i.nome}
        </Link>
      ))}
    </span>
  );

  return (
    <>
      <FiltrosCelular
        sempre
        grupos={[{ rotulo: "Alunos cadastrados", atual: href(periodo), opcoes: PERIODOS.map((p) => ({ rotulo: p.rotulo, href: href(p.id) })) }]}
      />
      <section className={painel}>
        <h2 className={tituloPainel}>Quem mais indicou</h2>
        {ranking.length === 0 ? (
          <p className="mt-2 text-suave">Nenhuma indicação ligada a um aluno neste período.</p>
        ) : (
          <ol className="mt-3 flex flex-col divide-y divide-[#eef1f6]">
            {ranking.map((r, n) => (
              <li key={r.id} id={r.id} className="flex gap-3 py-3">
                <span className="w-6 shrink-0 text-right font-titulo text-lg font-semibold text-suave">{n + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/alunos/${r.id}`} className="font-semibold text-marinho hover:underline">
                      {r.nome} <span className="text-sm font-normal text-suave">{numeroMatricula(r.matricula_numero)}</span>
                    </Link>
                    <span className="font-semibold">
                      {r.indicados.length} {r.indicados.length === 1 ? "aluno" : "alunos"}
                    </span>
                  </p>
                  {nomes(r.indicados)}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
      {textos.length > 0 && (
        <section className={painel}>
          <h2 className={tituloPainel}>Só com o nome escrito</h2>
          <p className="text-sm text-suave">
            Cadastros em que quem indicou não foi escolhido na lista. Para contar acima, abra a ficha do aluno, “Alterar”, e escolha o nome na lista.
          </p>
          <ul className="mt-3 flex flex-col divide-y divide-[#eef1f6]">
            {textos.map((t) => (
              <li key={t.nome} className="flex flex-col gap-1 py-2.5">
                <p className="flex justify-between gap-2">
                  <span className="font-semibold">{t.nome}</span>
                  <span className="text-suave">{t.alunos.length}</span>
                </p>
                {nomes(t.alunos)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
