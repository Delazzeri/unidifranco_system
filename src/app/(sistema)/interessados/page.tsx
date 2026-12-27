import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { ListaInteressados, type Interessado } from "./lista";

export const metadata: Metadata = { title: "Interessados" };

const VER = [
  { id: "abertos", rotulo: "Em aberto" },
  { id: "matricularam", rotulo: "Matricularam" },
  { id: "desistiram", rotulo: "Desistiram" },
  { id: "todos", rotulo: "Todos" },
] as const;

export default function Page(props: PageProps<"/interessados">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Interessados</h1>
        <p className="text-suave">Quem perguntou e ainda não se matriculou. Ficam só aqui: não usam número de matrícula.</p>
        {/* No celular, Ex-alunos e Indicações não cabem na barra: atalhos aqui. */}
        <p className="mt-1 flex gap-4 text-sm font-semibold md:hidden">
          <Link href="/ex-alunos" className="text-azul hover:underline">Ex-alunos →</Link>
          <Link href="/indicacoes" className="text-azul hover:underline">Indicações →</Link>
        </p>
      </div>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function primeiro(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const verLido = primeiro(sp.ver);
  const ver = VER.some((v) => v.id === verLido) ? verLido! : "abertos";
  const abrir = primeiro(sp.abrir) ?? null;
  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [{ data }, cursos, origens, vendedores] = await Promise.all([
    supabase
      .from("interessados")
      .select(
        "id, nome, telefone, curso_id, origem_id, vendedor_id, observacao, retorno_em, situacao, motivo, aluno_id, criado_em, curso:cursos(nome), origem:origens(nome), vendedor:vendedores(nome), autor:perfis!interessados_criado_por_fkey(nome)",
      )
      .order("criado_em", { ascending: false }),
    supabase.from("cursos").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("origens").select("id, nome").is("pai_id", null).eq("ativo", true).order("nome", ordem),
    supabase.from("vendedores").select("id, nome").eq("ativo", true).order("nome", ordem),
  ]);

  const todos: Interessado[] = (data ?? []).map((i) => ({
    id: i.id,
    nome: i.nome,
    telefone: i.telefone,
    cursoId: i.curso_id,
    origemId: i.origem_id,
    vendedorId: i.vendedor_id,
    curso: i.curso?.nome ?? null,
    origem: i.origem?.nome ?? null,
    vendedor: i.vendedor?.nome ?? null,
    observacao: i.observacao,
    retorno: i.retorno_em,
    situacao: i.situacao,
    motivo: i.motivo,
    alunoId: i.aluno_id,
    criadoEm: i.criado_em,
    autor: i.autor?.nome?.split(" ")[0] ?? null,
  }));
  const aberto = (i: Interessado) => i.situacao === "novo" || i.situacao === "conversa";
  const filtro: Record<string, (i: Interessado) => boolean> = {
    abertos: aberto,
    matricularam: (i) => i.situacao === "matriculou",
    desistiram: (i) => i.situacao === "desistiu",
    todos: () => true,
  };
  // Em aberto: quem tem retorno marcado vem primeiro (atrasados no topo), depois os mais novos.
  const lista = todos.filter(filtro[ver]).sort((a, b) => {
    if (ver !== "abertos") return 0;
    if (a.retorno && b.retorno) return a.retorno.localeCompare(b.retorno);
    return Number(!!b.retorno) - Number(!!a.retorno);
  });
  const contagem = Object.fromEntries(VER.map((v) => [v.id, todos.filter(filtro[v.id]).length]));
  const href = (id: string) => (id === "abertos" ? "/interessados" : `/interessados?ver=${id}`);

  return (
    <>
      <nav aria-label="Situação" className="hidden flex-wrap gap-2 md:flex">
        {VER.map((v) => (
          <Link
            key={v.id}
            href={href(v.id)}
            aria-current={v.id === ver ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${v.id === ver ? "bg-marinho text-white" : "bg-white text-tinta hover:bg-azul-claro"}`}
          >
            {v.rotulo} <span className={v.id === ver ? "text-white/70" : "text-suave"}>{contagem[v.id]}</span>
          </Link>
        ))}
      </nav>
      <div className="md:hidden">
        <FiltrosCelular
          sempre
          grupos={[{ rotulo: "Situação", atual: href(ver), opcoes: VER.map((v) => ({ rotulo: `${v.rotulo} (${contagem[v.id]})`, href: href(v.id) })) }]}
        />
      </div>
      <ListaInteressados
        itens={lista}
        hoje={hojeISO()}
        abrir={abrir}
        vazio={ver === "abertos" ? "Ninguém em aberto. Use “Novo interessado” quando alguém perguntar de um curso." : "Ninguém aqui."}
        cursos={cursos.data ?? []}
        origens={origens.data ?? []}
        vendedores={vendedores.data ?? []}
      />
    </>
  );
}
