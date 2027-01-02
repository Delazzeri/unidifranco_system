import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatarData, nomeDoCurso, numeroMatricula } from "@/lib/formatos";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoPaineis } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { Dica, Icone } from "@/components/dica";

export const metadata: Metadata = { title: "Galeria de formandos" };

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export default function Page(props: PageProps<"/alunos/galeria">) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={tituloPagina}>Galeria de formandos</h1>
          <p className="text-suave">Só aparecem fotos de alunos com o termo de uso de imagem anexado: estas podem ir para as redes.</p>
        </div>
      </div>
      <Suspense fallback={<EsqueletoPaineis />}>
        <Galeria searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function primeiro(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

async function Galeria({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const mes = primeiro(sp.mes);
  const curso = primeiro(sp.curso);
  const supabase = await createClient();
  const { data: arquivos } = await supabase
    .from("fotos_entrega")
    .select("id, aluno_id, tipo, enviado_em, aluno:alunos(nome, matricula_numero, matriculas(curso:cursos(nome), habilitacao:habilitacoes(nome)))")
    .in("tipo", ["foto", "termo"])
    .order("enviado_em", { ascending: false });

  const comTermo = new Set((arquivos ?? []).filter((a) => a.tipo === "termo").map((a) => a.aluno_id));
  const fotos = (arquivos ?? [])
    .filter((a) => a.tipo === "foto")
    .map((a) => ({
      ...a,
      mes: new Date(a.enviado_em).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7),
      cursos: [...new Set((a.aluno?.matriculas ?? []).map((m) => nomeDoCurso(m)))],
    }));
  const liberadas = fotos.filter((f) => comTermo.has(f.aluno_id));
  const semTermo = fotos.length - liberadas.length;
  // Quem tem foto mas não tem o termo: um item por aluno, com quantas fotos.
  const alunosSemTermo = [
    ...fotos
      .filter((f) => !comTermo.has(f.aluno_id))
      .reduce((m, f) => m.set(f.aluno_id, { id: f.aluno_id, nome: f.aluno?.nome ?? "", numero: f.aluno?.matricula_numero ?? 0, n: (m.get(f.aluno_id)?.n ?? 0) + 1 }), new Map<string, { id: string; nome: string; numero: number; n: number }>())
      .values(),
  ].sort((a, b) => a.numero - b.numero);

  const meses = [...new Set(liberadas.map((f) => f.mes))].sort().reverse();
  const cursos = [...new Set(liberadas.flatMap((f) => f.cursos))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const visiveis = liberadas.filter((f) => (!mes || f.mes === mes) && (!curso || f.cursos.includes(curso)));

  const link = (muda: { mes?: string; curso?: string }) => {
    const p = new URLSearchParams();
    const m = "mes" in muda ? muda.mes : mes;
    const c = "curso" in muda ? muda.curso : curso;
    if (m) p.set("mes", m);
    if (c) p.set("curso", c);
    const s = p.toString();
    return s ? `/alunos/galeria?${s}` : "/alunos/galeria";
  };
  const nomeMes = (m: string) => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(0, 4)}`;

  return (
    <>
      {liberadas.length > 0 && (
        <FiltrosCelular
          sempre
          grupos={[
            {
              rotulo: "Mês da entrega",
              atual: link({}),
              opcoes: [{ rotulo: "Todos os meses", href: link({ mes: undefined }) }, ...meses.map((m) => ({ rotulo: nomeMes(m), href: link({ mes: m }) }))],
            },
            {
              rotulo: "Curso",
              atual: link({}),
              opcoes: [{ rotulo: "Todos os cursos", href: link({ curso: undefined }) }, ...cursos.map((c) => ({ rotulo: c, href: link({ curso: c }) }))],
            },
          ]}
        />
      )}
      {semTermo > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-semibold text-alerta">
            {semTermo} foto{semTermo > 1 ? "s" : ""} sem termo de imagem não aparece{semTermo > 1 ? "m" : ""} aqui (não divulgar):
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {alunosSemTermo.map((a) => (
              <li key={a.id}>
                <Link href={`/alunos/${a.id}/editar?parte=situacao#entrega`} className="font-semibold text-marinho hover:underline">
                  {numeroMatricula(a.numero)} · {a.nome}
                </Link>
                {a.n > 1 && <span className="text-suave"> ({a.n} fotos)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {visiveis.length === 0 ? (
        <p className={`${painel} text-center text-suave`}>
          {liberadas.length === 0 ? "Ainda não há fotos de entrega com o termo de imagem anexado." : "Nenhuma foto neste filtro."}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visiveis.map((f) => (
            <li key={f.id} className="flex flex-col overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/alunos/galeria/arquivo/${f.id}?tamanho=480`}
                alt={`Foto da entrega do certificado de ${f.aluno?.nome ?? "aluno"}`}
                loading="lazy"
                className="aspect-square w-full bg-fundo object-cover"
              />
              <div className="flex items-start gap-1 p-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/alunos/${f.aluno_id}/editar?parte=situacao#entrega`} className="block truncate font-semibold text-marinho hover:underline">
                    {f.aluno?.nome}
                  </Link>
                  <p className="text-sm text-suave">Matrícula {numeroMatricula(f.aluno?.matricula_numero ?? 0)}</p>
                  <p className="truncate text-sm text-suave">
                    {f.cursos.join(", ")} · {formatarData(f.enviado_em)}
                  </p>
                </div>
                <Dica texto="Baixar foto">
                  <a
                    href={`/alunos/galeria/arquivo/${f.id}?baixar=1`}
                    download
                    aria-label={`Baixar a foto de ${f.aluno?.nome ?? "aluno"}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-azul hover:bg-azul-claro"
                  >
                    <Icone d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
                  </a>
                </Dica>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
