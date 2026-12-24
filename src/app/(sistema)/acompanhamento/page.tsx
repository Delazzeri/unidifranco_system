import { nomeDoCurso } from "@/lib/formatos";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { TIPOS, calcularPendencias, type MatriculaAcomp, type TipoPendencia } from "@/lib/acompanhamento";
import { colunaFixa, painel, selo, subMenuAtivo, subMenuItem, tituloPagina } from "@/components/estilos";
import { BotaoAcao } from "./botao-acao";

export const metadata: Metadata = { title: "Acompanhamento" };

export default function Page(props: PageProps<"/acompanhamento">) {
  return (
    <Suspense fallback={<p className="text-suave">Carregando acompanhamento…</p>}>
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
  const [{ data: matriculas }, { data: pendencias }, { data: polos }] = await Promise.all([
    supabase
      .from("matriculas")
      .select(
        "id, aluno_id, status, data_inicio, liberacao_login, periodo_plataforma_meses, prazo_min_conclusao, prazo_max_conclusao, data_conclusao, certificado_solicitado_em, certificado_chegou_em, aluno:alunos(nome), curso:cursos(nome), habilitacao:habilitacoes(nome), polo:polos(id, nome)",
      )
      .not("status", "in", "(cancelado,trancado)"),
    supabase.from("pendencias").select("matricula_id, documento"),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);

  const faltando = new Map<string, string[]>();
  for (const p of pendencias ?? []) {
    if (p.matricula_id && p.documento) faltando.set(p.matricula_id, [...(faltando.get(p.matricula_id) ?? []), p.documento]);
  }

  const lista: MatriculaAcomp[] = (matriculas ?? []).map((m) => ({
    id: m.id,
    aluno_id: m.aluno_id,
    aluno_nome: m.aluno?.nome ?? "—",
    curso: m.curso ? nomeDoCurso(m) : "—",
    polo_id: m.polo?.id ?? null,
    polo: m.polo?.nome ?? null,
    status: m.status,
    data_inicio: m.data_inicio,
    liberacao_login: m.liberacao_login,
    periodo_plataforma_meses: m.periodo_plataforma_meses,
    prazo_min_conclusao: m.prazo_min_conclusao,
    prazo_max_conclusao: m.prazo_max_conclusao,
    data_conclusao: m.data_conclusao,
    certificado_solicitado_em: m.certificado_solicitado_em,
    certificado_chegou_em: m.certificado_chegou_em,
  }));

  const todos = calcularPendencias(lista, faltando, hojeISO());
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

  const alunosComPendencia = new Set(doPolo.map((i) => i.matricula.aluno_id)).size;
  const urgentes = doPolo.filter((i) => i.tipo === "prazo_vencido" || i.tipo === "prazo_perto").length;

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <nav aria-label="Tipos de pendência" className={`flex gap-1 overflow-x-auto rounded-2xl bg-white p-3 ${colunaFixa} lg:w-64 lg:shrink-0 lg:flex-col`}>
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
          <h1 className={tituloPagina}>Acompanhamento</h1>
          <p className="text-suave">
            O que precisa de ação, do mais urgente para o menos. Os botões usam a data de hoje; para outra data, edite pela ficha.
          </p>
        </div>

        <section className={`${painel} flex flex-col p-2`}>
          {itens.length === 0 ? (
            <p className="p-6 text-center text-suave">{todos.length === 0 ? "Nada pendente. Tudo em dia!" : "Nada neste filtro."}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[#eef1f6]">
              {itens.map((i) => (
                <li key={i.chave} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={`${selo} ${TIPOS[i.tipo].cor}`}>{TIPOS[i.tipo].rotulo}</span>
                      <Link href={`/alunos/${i.matricula.aluno_id}`} className="font-semibold text-marinho hover:underline">
                        {i.matricula.aluno_nome}
                      </Link>
                      <span className="text-sm text-suave">
                        {i.matricula.curso}
                        {i.matricula.polo ? ` · ${i.matricula.polo}` : ""}
                      </span>
                    </span>
                    <span className="text-[15px]">{i.detalhe}</span>
                  </div>
                  {i.acao ? (
                    <BotaoAcao matriculaId={i.matricula.id} acao={i.acao} aluno={i.matricula.aluno_nome} />
                  ) : (
                    <Link href={`/alunos/${i.matricula.aluno_id}`} className="text-sm font-semibold text-azul hover:underline">
                      Abrir ficha
                    </Link>
                  )}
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
