import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { STATUS_MATRICULA, formatarNome, nomeDoCurso, numeroMatricula, type StatusMatricula } from "@/lib/formatos";
import { LinhaIndicacao, type MatriculaIndicada } from "./linha";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { OrdenarLista } from "../alunos/ordenar";

export const metadata: Metadata = { title: "Indicações" };

const ORDENS = {
  mais: "Mais indicações",
  menos: "Menos indicações",
  az: "Nome: A a Z",
  za: "Nome: Z a A",
  recente: "Indicação mais recente",
} as const;
type Ordem = keyof typeof ORDENS;

export default function Page(props: PageProps<"/indicacoes">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Indicações</h1>
        <p className="text-suave">Quem trouxe alunos novos. Toque no número para ver as matrículas de quem foi indicado.</p>
      </div>
      <Suspense fallback={<EsqueletoPaineis n={2} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

type Indicado = {
  id: string;
  nome: string;
  criado_em: string;
  matricula_numero: number;
  matriculas: { status: StatusMatricula; curso: { nome: string } | null; habilitacao: { nome: string } | null }[];
};

// Uma linha por matrícula dos alunos indicados (aluno sem matrícula aparece uma vez, sem curso).
function matriculasDe(lista: Indicado[]): MatriculaIndicada[] {
  return lista.flatMap((a) => {
    const base = { alunoId: a.id, aluno: a.nome, numero: numeroMatricula(a.matricula_numero) };
    if (a.matriculas.length === 0) return [{ ...base, curso: "—", situacao: "Sem curso", classe: "bg-[#f1f2f5] text-suave" }];
    return a.matriculas.map((m) => ({
      ...base,
      curso: m.curso ? nomeDoCurso(m) : "—",
      situacao: STATUS_MATRICULA[m.status].rotulo,
      classe: STATUS_MATRICULA[m.status].classe,
    }));
  });
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const ordem = (Object.keys(ORDENS) as Ordem[]).find((o) => o === sp.ordem) ?? "mais";

  const supabase = await createClient();
  const { data: indicados } = await supabase
    .from("alunos")
    .select("id, nome, criado_em, matricula_numero, indicado_por_id, origem_indicacao, matriculas(status, curso:cursos(nome), habilitacao:habilitacoes(nome))")
    .or("indicado_por_id.not.is.null,origem_indicacao.not.is.null")
    .order("criado_em", { ascending: false });

  // Quem indicou: aluno escolhido na lista (com ficha) ou só o nome escrito no cadastro (agrupado sem acento e maiúsculas).
  const ligados = new Map<string, Indicado[]>();
  const soNome = new Map<string, { nome: string; alunos: Indicado[] }>();
  for (const a of indicados ?? []) {
    if (a.indicado_por_id) {
      ligados.set(a.indicado_por_id, [...(ligados.get(a.indicado_por_id) ?? []), a]);
    } else if (a.origem_indicacao) {
      const k = a.origem_indicacao.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      const g = soNome.get(k) ?? { nome: formatarNome(a.origem_indicacao), alunos: [] };
      g.alunos.push(a);
      soNome.set(k, g);
    }
  }
  const { data: quem } = ligados.size
    ? await supabase.from("alunos").select("id, nome, matricula_numero").in("id", [...ligados.keys()])
    : { data: [] };

  type Pessoa = { chave: string; nome: string; href?: string; detalhe?: string; indicados: Indicado[]; ultima: string };
  const ultima = (l: Indicado[]) => l.reduce((m, a) => (a.criado_em > m ? a.criado_em : m), "");
  const pessoas: Pessoa[] = [
    ...(quem ?? []).map((q) => {
      const l = ligados.get(q.id) ?? [];
      return { chave: q.id, nome: q.nome, href: `/alunos/${q.id}`, detalhe: numeroMatricula(q.matricula_numero), indicados: l, ultima: ultima(l) };
    }),
    ...[...soNome.entries()].map(([k, g]) => ({ chave: `nome-${k}`, nome: g.nome, indicados: g.alunos, ultima: ultima(g.alunos) })),
  ];
  const porNome = (a: Pessoa, b: Pessoa) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
  const comparar: Record<Ordem, (a: Pessoa, b: Pessoa) => number> = {
    mais: (a, b) => b.indicados.length - a.indicados.length || porNome(a, b),
    menos: (a, b) => a.indicados.length - b.indicados.length || porNome(a, b),
    az: porNome,
    za: (a, b) => porNome(b, a),
    recente: (a, b) => b.ultima.localeCompare(a.ultima) || porNome(a, b),
  };
  pessoas.sort(comparar[ordem]);
  const href = (o: Ordem) => (o === "mais" ? "/indicacoes" : `/indicacoes?ordem=${o}`);

  return (
    <>
      {pessoas.length > 0 && (
        <div className="-mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-sm text-suave">
            {pessoas.length} {pessoas.length === 1 ? "pessoa indicou" : "pessoas indicaram"}
          </span>
          <OrdenarLista atual={href(ordem)} opcoes={(Object.keys(ORDENS) as Ordem[]).map((o) => ({ rotulo: ORDENS[o], href: href(o) }))} />
        </div>
      )}
      <section className={painel}>
        {pessoas.length === 0 ? (
          <p className="text-suave">Nenhuma indicação ainda.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[#eef1f6]">
            {pessoas.map((p) => (
              <LinhaIndicacao
                key={p.chave}
                nome={p.nome}
                href={p.href}
                detalhe={p.detalhe}
                quantidade={p.indicados.length}
                matriculas={matriculasDe(p.indicados)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
