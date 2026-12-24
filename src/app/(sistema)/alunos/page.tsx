import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  STATUS_MATRICULA,
  diasAte,
  formatarData,
  numeroMatricula,
  somenteDigitos,
  type StatusMatricula,
} from "@/lib/formatos";
import {
  botaoPrimario,
  campo,
  painel,
  selo,
  subMenuAtivo,
  subMenuItem,
  tituloPagina,
  colunaFixa,
} from "@/components/estilos";

export const metadata: Metadata = { title: "Alunos" };

type Filtros = { q?: string; situacao?: string; polo?: string; pendentes?: string };

const ATIVOS: StatusMatricula[] = ["matriculado", "em_curso"];

export default function Page(props: PageProps<"/alunos">) {
  return (
    <Suspense fallback={<p className="text-suave">Carregando alunos…</p>}>
      <ListaAlunos searchParams={props.searchParams} />
    </Suspense>
  );
}

function primeiro(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

function link(filtros: Filtros, muda: Filtros): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...filtros, ...muda })) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `/alunos?${s}` : "/alunos";
}

async function ListaAlunos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filtros: Filtros = {
    q: primeiro(sp.q)?.trim() || undefined,
    situacao: primeiro(sp.situacao),
    polo: primeiro(sp.polo),
    pendentes: primeiro(sp.pendentes),
  };

  const supabase = await createClient();
  const [{ data: alunos }, { data: pendencias }, { data: polos }] = await Promise.all([
    supabase
      .from("alunos")
      .select(
        "id, nome, cpf, matricula_numero, matriculas(id, status, prazo_max_conclusao, certificado_chegou_em, curso:cursos(nome), polo:polos(id, nome))",
      )
      .order("matricula_numero", { ascending: false }),
    supabase.from("pendencias").select("aluno_id, documento"),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);

  const pendentesPorAluno = new Map<string, string[]>();
  for (const p of pendencias ?? []) {
    if (!p.aluno_id || !p.documento) continue;
    const atuais = pendentesPorAluno.get(p.aluno_id) ?? [];
    if (!atuais.includes(p.documento)) pendentesPorAluno.set(p.aluno_id, [...atuais, p.documento]);
  }

  const lista = (alunos ?? []).map((a) => {
    const ativas = a.matriculas.filter((m) => ATIVOS.includes(m.status));
    const prazos = ativas.map((m) => m.prazo_max_conclusao).filter((d): d is string => !!d).sort();
    return {
      ...a,
      pendentes: pendentesPorAluno.get(a.id) ?? [],
      prazo: prazos[0] ?? null,
      statuses: [...new Set(a.matriculas.map((m) => m.status))],
      paraRetirar: a.matriculas.some((m) => m.status === "concluido" && m.certificado_chegou_em),
    };
  });

  // Contadores (sobre todos os alunos, antes dos filtros)
  const contagemStatus = Object.fromEntries(
    Object.keys(STATUS_MATRICULA).map((s) => [s, lista.filter((a) => a.statuses.includes(s as StatusMatricula)).length]),
  ) as Record<StatusMatricula, number>;
  const comPrazoPerto = lista.filter((a) => a.prazo && diasAte(a.prazo) <= 30);
  const comPendencia = lista.filter((a) => a.pendentes.length > 0);
  const paraRetirar = lista.filter((a) => a.paraRetirar);

  const termo = filtros.q?.toLocaleLowerCase("pt-BR");
  const digitos = filtros.q ? somenteDigitos(filtros.q) : "";
  const filtrada = lista.filter((a) => {
    if (filtros.situacao && !a.statuses.includes(filtros.situacao as StatusMatricula)) return false;
    if (filtros.polo && !a.matriculas.some((m) => m.polo?.id === filtros.polo)) return false;
    if (filtros.pendentes && a.pendentes.length === 0) return false;
    if (termo) {
      const porNome = a.nome.toLocaleLowerCase("pt-BR").includes(termo);
      const porNumero = digitos !== "" && (a.cpf.includes(digitos) || String(a.matricula_numero) === String(Number(digitos)));
      if (!porNome && !porNumero) return false;
    }
    return true;
  });

  const atencao = [
    ...comPrazoPerto
      .sort((x, y) => (x.prazo! < y.prazo! ? -1 : 1))
      .map((a) => ({
        id: a.id,
        nome: a.nome,
        texto: diasAte(a.prazo!) < 0 ? `Prazo máximo venceu em ${formatarData(a.prazo)}` : `Prazo máximo em ${formatarData(a.prazo)}`,
      })),
    ...paraRetirar.map((a) => ({ id: a.id, nome: a.nome, texto: "Certificado chegou, avisar o aluno" })),
    ...comPendencia.map((a) => ({
      id: a.id,
      nome: a.nome,
      texto: `Falta: ${a.pendentes.slice(0, 2).join(", ")}${a.pendentes.length > 2 ? "…" : ""}`,
    })),
  ].slice(0, 6);

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Menu secundário: situação e polo */}
      <nav aria-label="Filtros de alunos" className={`flex gap-1 overflow-x-auto rounded-2xl bg-white p-3 ${colunaFixa} lg:w-56 lg:shrink-0 lg:flex-col`}>
        <span className="hidden px-3 pb-1 text-xs font-bold tracking-wider text-suave lg:block">SITUAÇÃO</span>
        <Link href={link({ q: filtros.q }, {})} className={`${subMenuItem} shrink-0 gap-3 ${!filtros.situacao && !filtros.polo && !filtros.pendentes ? subMenuAtivo : ""}`}>
          Todos <span className="text-sm opacity-70">{lista.length}</span>
        </Link>
        {(Object.keys(STATUS_MATRICULA) as StatusMatricula[]).map((s) => (
          <Link
            key={s}
            href={link(filtros, { situacao: filtros.situacao === s ? undefined : s })}
            className={`${subMenuItem} shrink-0 gap-3 ${filtros.situacao === s ? subMenuAtivo : ""}`}
          >
            {STATUS_MATRICULA[s].rotulo} <span className="text-sm opacity-70">{contagemStatus[s]}</span>
          </Link>
        ))}
        <span className="hidden px-3 pt-4 pb-1 text-xs font-bold tracking-wider text-suave lg:block">POLO</span>
        {(polos ?? []).map((p) => (
          <Link
            key={p.id}
            href={link(filtros, { polo: filtros.polo === p.id ? undefined : p.id })}
            className={`${subMenuItem} shrink-0 gap-3 ${filtros.polo === p.id ? subMenuAtivo : ""}`}
          >
            {p.nome}
            <span className="text-sm opacity-70">
              {lista.filter((a) => a.matriculas.some((m) => m.polo?.id === p.id)).length}
            </span>
          </Link>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {primeiro(sp.excluido) && (
          <p role="status" className="rounded-xl bg-sucesso-claro p-3 font-semibold text-sucesso">
            Aluno excluído.
            {primeiro(sp.pasta) === "erro" && " A pasta no Drive não pôde ir para a lixeira; apague-a manualmente."}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={tituloPagina}>Alunos</h1>
          <Link href="/alunos/novo" className={botaoPrimario}>
            + Novo aluno
          </Link>
        </div>

        <section className={`${painel} flex flex-wrap gap-x-7 gap-y-3`} aria-label="Resumo">
          <Contador valor={contagemStatus.em_curso} cor="bg-azul-claro text-azul" texto="alunos" destaque="em curso" href={link({}, { situacao: "em_curso" })} />
          <Contador valor={comPendencia.length} cor="bg-alerta-claro text-alerta" texto="com documentos" destaque="pendentes" href={link({}, { pendentes: "1" })} />
          <Contador valor={comPrazoPerto.length} cor="bg-perigo-claro text-perigo" texto="prazo máximo" destaque="em 30 dias" />
          <Contador valor={paraRetirar.length} cor="bg-sucesso-claro text-sucesso" texto="certificados" destaque="para retirar" />
        </section>

        <form action="/alunos" className="flex gap-2">
          {filtros.situacao && <input type="hidden" name="situacao" value={filtros.situacao} />}
          {filtros.polo && <input type="hidden" name="polo" value={filtros.polo} />}
          <label className="flex-1">
            <span className="sr-only">Buscar aluno</span>
            <input
              type="search"
              name="q"
              defaultValue={filtros.q}
              placeholder="Buscar por nome, CPF ou matrícula"
              className={`${campo} rounded-full bg-white px-4`}
            />
          </label>
          <button type="submit" className="rounded-full bg-marinho px-5 font-semibold text-white hover:bg-azul">
            Buscar
          </button>
        </form>

        <section className={`${painel} overflow-x-auto p-2`}>
          {filtrada.length === 0 ? (
            <p className="p-6 text-center text-suave">
              {lista.length === 0 ? (
                <>
                  Nenhum aluno cadastrado ainda.{" "}
                  <Link href="/alunos/novo" className="font-semibold text-azul hover:underline">
                    Cadastrar o primeiro
                  </Link>
                </>
              ) : (
                "Nenhum aluno encontrado com esses filtros."
              )}
            </p>
          ) : (
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-[15px]">
              <thead>
                <tr className="text-left text-sm text-suave">
                  <th scope="col" className="w-[8%] border-b-2 border-borda px-3 py-2.5 font-semibold">Matr.</th>
                  <th scope="col" className="w-[30%] border-b-2 border-borda px-3 py-2.5 font-semibold">Aluno</th>
                  <th scope="col" className="w-[20%] border-b-2 border-borda px-3 py-2.5 font-semibold">Curso</th>
                  <th scope="col" className="w-[14%] border-b-2 border-borda px-3 py-2.5 font-semibold">Polo</th>
                  <th scope="col" className="w-[16%] border-b-2 border-borda px-3 py-2.5 font-semibold">Situação</th>
                  <th scope="col" className="w-[12%] border-b-2 border-borda px-3 py-2.5 font-semibold">Prazo máx.</th>
                </tr>
              </thead>
              <tbody>
                {filtrada.map((a) => (
                  <tr key={a.id} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#eef1f6] px-3 py-3 text-suave">{numeroMatricula(a.matricula_numero)}</td>
                    <td className="border-b border-[#eef1f6] px-3 py-3">
                      <Link href={`/alunos/${a.id}`} className="font-semibold text-marinho hover:underline">
                        {a.nome}
                      </Link>
                      {a.pendentes.length > 0 && (
                        <span className="block text-sm text-alerta">
                          {a.pendentes.length} documento{a.pendentes.length > 1 ? "s" : ""} pendente{a.pendentes.length > 1 ? "s" : ""}
                        </span>
                      )}
                    </td>
                    <td className="border-b border-[#eef1f6] px-3 py-3">{[...new Set(a.matriculas.map((m) => m.curso?.nome))].join(", ")}</td>
                    <td className="border-b border-[#eef1f6] px-3 py-3">{[...new Set(a.matriculas.map((m) => m.polo?.nome).filter(Boolean))].join(", ") || "—"}</td>
                    <td className="border-b border-[#eef1f6] px-3 py-3">
                      <span className="flex flex-wrap gap-1">
                        {a.statuses.map((s) => (
                          <span key={s} className={`${selo} ${STATUS_MATRICULA[s].classe}`}>
                            {STATUS_MATRICULA[s].rotulo}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className={`border-b border-[#eef1f6] px-3 py-3 ${a.prazo && diasAte(a.prazo) <= 30 ? "font-semibold text-perigo" : ""}`}>
                      {formatarData(a.prazo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {/* Painel de destaque */}
      <aside className={`flex flex-col gap-3 rounded-2xl bg-azul p-5 text-white ${colunaFixa} lg:w-72 lg:shrink-0`}>
        <h2 className="font-titulo text-lg font-semibold">Atenção</h2>
        {atencao.length === 0 ? (
          <p className="text-[#d8e9f6]">Nada urgente por enquanto.</p>
        ) : (
          atencao.map((item, i) => (
            <Link key={`${item.id}-${i}`} href={`/alunos/${item.id}`} className="rounded-xl bg-white/15 p-3 hover:bg-white/25">
              <b className="block">{item.nome}</b>
              <span className="text-sm text-[#d8e9f6]">{item.texto}</span>
            </Link>
          ))
        )}
        <Link href="/acompanhamento" className="font-semibold text-white underline-offset-4 hover:underline">
          Ver todo o acompanhamento →
        </Link>
      </aside>
    </div>
  );
}

function Contador({
  valor,
  cor,
  texto,
  destaque,
  href,
}: {
  valor: number;
  cor: string;
  texto: string;
  destaque: string;
  href?: string;
}) {
  const conteudo = (
    <>
      <span className={`flex h-11 w-11 items-center justify-center rounded-full text-lg font-bold ${cor}`}>{valor}</span>
      <span className="text-sm leading-tight">
        {texto}
        <br />
        <b>{destaque}</b>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="flex items-center gap-3 rounded-xl hover:bg-fundo">
      {conteudo}
    </Link>
  ) : (
    <div className="flex items-center gap-3">{conteudo}</div>
  );
}
