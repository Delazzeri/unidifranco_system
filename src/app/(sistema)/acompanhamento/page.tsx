import { EsqueletoLista } from "@/components/esqueleto";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { TIPOS, type TipoPendencia } from "@/lib/acompanhamento";
import { carregarAcompanhamento } from "@/lib/acompanhamento-dados";
import { colunaFixa, painel, selo, subMenuAtivo, subMenuItem, tituloPagina } from "@/components/estilos";
import { BotaoAcao } from "./botao-acao";
import { FiltrosCelular } from "@/components/filtros-celular";
import { BotaoExportar } from "@/components/botao-exportar";

export const metadata: Metadata = { title: "Acompanhamento" };

export default function Page(props: PageProps<"/acompanhamento">) {
  return (
    <Suspense fallback={<EsqueletoLista resumo={false} />}>
      <Acompanhamento searchParams={props.searchParams} />
    </Suspense>
  );
}

function primeiro(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

async function Acompanhamento({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const tipo = primeiro(sp.tipo) as TipoPendencia | undefined;
  const polo = primeiro(sp.polo);

  const supabase = await createClient();
  const [todos, { data: polos }] = await Promise.all([
    carregarAcompanhamento(supabase),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);

  const doPolo = polo ? todos.filter((i) => i.matricula.polo_id === polo) : todos;
  const itens = tipo && tipo in TIPOS ? doPolo.filter((i) => i.tipo === tipo) : doPolo;
  const contagem = (t: TipoPendencia) => doPolo.filter((i) => i.tipo === t).length;

  const link = (muda: { tipo?: string; polo?: string }) => {
    const p = new URLSearchParams();
    const t = "tipo" in muda ? muda.tipo : tipo;
    const pl = "polo" in muda ? muda.polo : polo;
    if (t) p.set("tipo", t);
    if (pl) p.set("polo", pl);
    const s = p.toString();
    return s ? `/acompanhamento?${s}` : "/acompanhamento";
  };

  // Uma linha por aluno (na ordem do mais urgente), com as pendências dele embaixo.
  const porAluno = new Map<string, typeof itens>();
  for (const i of itens) porAluno.set(i.matricula.aluno_id, [...(porAluno.get(i.matricula.aluno_id) ?? []), i]);
  const grupos = [...porAluno.entries()].map(([alunoId, lista]) => {
    const cursos = [...new Set(lista.map((i) => i.matricula.curso))];
    const polosDoAluno = [...new Set(lista.map((i) => i.matricula.polo).filter(Boolean))];
    return {
      alunoId,
      nome: lista[0].matricula.aluno_nome,
      itens: lista,
      variosCursos: cursos.length > 1,
      contexto: [cursos.join(", "), ...polosDoAluno].join(" · "),
    };
  });

  const alunosComPendencia = new Set(doPolo.map((i) => i.matricula.aluno_id)).size;
  const urgentes = doPolo.filter((i) => i.tipo === "prazo_vencido" || i.tipo === "prazo_perto").length;

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <FiltrosCelular
        grupos={[
          {
            rotulo: "Pendência",
            atual: link({}),
            opcoes: [
              { rotulo: `Tudo (${doPolo.length})`, href: link({ tipo: undefined }) },
              ...(Object.keys(TIPOS) as TipoPendencia[]).map((t) => ({ rotulo: `${TIPOS[t].rotulo} (${contagem(t)})`, href: link({ tipo: t }) })),
            ],
          },
          {
            rotulo: "Polo",
            atual: link({}),
            opcoes: [
              { rotulo: "Todos os polos", href: link({ polo: undefined }) },
              ...(polos ?? []).map((p) => ({ rotulo: p.nome, href: link({ polo: p.id }) })),
            ],
          },
        ]}
      />
      <nav aria-label="Tipos de pendência" className={`flex gap-1 overflow-x-auto max-lg:hidden rounded-2xl bg-white p-3 ${colunaFixa} lg:w-64 lg:shrink-0 lg:flex-col`}>
        <span className="hidden px-3 pb-1 text-xs font-bold tracking-wider text-suave lg:block">PENDÊNCIA</span>
        <Link href={link({ tipo: undefined })} className={`${subMenuItem} shrink-0 gap-3 ${!tipo ? subMenuAtivo : ""}`}>
          Tudo <span className="text-sm opacity-70">{doPolo.length}</span>
        </Link>
        {(Object.keys(TIPOS) as TipoPendencia[]).map((t) => (
          <Link key={t} href={link({ tipo: tipo === t ? undefined : t })} className={`${subMenuItem} shrink-0 gap-3 ${tipo === t ? subMenuAtivo : ""}`}>
            {TIPOS[t].rotulo} <span className="text-sm opacity-70">{contagem(t)}</span>
          </Link>
        ))}
        <span className="hidden px-3 pt-4 pb-1 text-xs font-bold tracking-wider text-suave lg:block">POLO</span>
        <Link href={link({ polo: undefined })} className={`${subMenuItem} shrink-0 ${!polo ? "font-semibold" : ""}`}>
          Todos os polos
        </Link>
        {(polos ?? []).map((p) => (
          <Link key={p.id} href={link({ polo: polo === p.id ? undefined : p.id })} className={`${subMenuItem} shrink-0 ${polo === p.id ? subMenuAtivo : ""}`}>
            {p.nome}
          </Link>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h1 className={tituloPagina}>Acompanhamento</h1>
            <BotaoExportar href={link({}).replace("/acompanhamento", "/acompanhamento/exportar")} />
          </div>
          <p className="text-suave">
            O que precisa de ação, do mais urgente para o menos. Os botões usam a data de hoje; para outra data, edite pela ficha.
          </p>
        </div>

        <section data-tour="lista-acompanhamento" className={`${painel} flex flex-col p-2`}>
          {itens.length === 0 ? (
            <p className="p-6 text-center text-suave">{todos.length === 0 ? "Nada pendente. Tudo em dia!" : "Nada neste filtro."}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[#eef1f6]">
              {grupos.map((g) => (
                <li key={g.alunoId} className="flex flex-col gap-2 px-3 py-3">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <Link href={`/alunos/${g.alunoId}`} className="font-semibold text-marinho hover:underline">
                      {g.nome}
                    </Link>
                    <span className="text-sm text-suave">{g.contexto}</span>
                  </span>
                  <ul className="flex flex-col gap-1.5">
                    {g.itens.map((i) => (
                      <li key={i.chave} className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={`${selo} ${TIPOS[i.tipo].cor}`}>{TIPOS[i.tipo].rotulo}</span>
                          <span className="text-[15px] text-[#33405f]">
                            {i.detalhe}
                            {g.variosCursos && <span className="text-suave"> · {i.matricula.curso}</span>}
                          </span>
                        </span>
                        {i.acao && <BotaoAcao matriculaId={i.matricula.id} acao={i.acao} aluno={i.matricula.aluno_nome} />}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className={`flex flex-col gap-3 rounded-2xl bg-azul p-5 text-white ${colunaFixa} lg:w-72 lg:shrink-0`}>
        <h2 className="font-titulo text-lg font-semibold">Resumo</h2>
        <div className="rounded-xl bg-white/15 p-3">
          <b className="block text-2xl">{doPolo.length}</b>
          <span className="text-sm text-[#d8e9f6]">pendências em {alunosComPendencia} aluno{alunosComPendencia === 1 ? "" : "s"}</span>
        </div>
        <Link href={link({ tipo: "prazo_vencido" })} className="rounded-xl bg-white/15 p-3 hover:bg-white/25">
          <b className="block text-2xl">{urgentes}</b>
          <span className="text-sm text-[#d8e9f6]">prazos vencidos ou em 30 dias</span>
        </Link>
        <Link href={link({ tipo: "entregar_certificado" })} className="rounded-xl bg-white/15 p-3 hover:bg-white/25">
          <b className="block text-2xl">{contagem("entregar_certificado")}</b>
          <span className="text-sm text-[#d8e9f6]">certificados para entregar</span>
        </Link>
      </aside>
    </div>
  );
}
