import { EsqueletoLista } from "@/components/esqueleto";
import { nomeDoCurso } from "@/lib/formatos";
import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { FiltrosCelular } from "@/components/filtros-celular";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { STATUS_MATRICULA, numeroMatricula, type StatusMatricula } from "@/lib/formatos";
import { ORDENS, carregarAlunos, filtrarAlunos, lerFiltros, prazoPerto, prazoSoInformativo, primeiro, textoInstituicoes, textoPrazo, type AlunoDaLista, type Filtros, type Ordem } from "./lista";
import { OrdenarLista } from "./ordenar";
import { BotaoExportar } from "@/components/botao-exportar";
import {
  botaoPrimario,
  painel,
  selo,
  subMenuAtivo,
  subMenuItem,
  tituloPagina,
  colunaFixa,
} from "@/components/estilos";

export const metadata: Metadata = { title: "Alunos" };

export default function Page(props: PageProps<"/alunos">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <ListaAlunos searchParams={props.searchParams} />
    </Suspense>
  );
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
  const filtros = lerFiltros((k) => primeiro(sp[k]));

  const supabase = await createClient();
  const [lista, { data: polos }] = await Promise.all([
    carregarAlunos(supabase),
    supabase.from("polos").select("id, nome").order("nome"),
  ]);

  // Contadores (sobre todos os alunos, antes dos filtros)
  const contagemStatus = Object.fromEntries(
    Object.keys(STATUS_MATRICULA).map((s) => [s, lista.filter((a) => a.statuses.includes(s as StatusMatricula)).length]),
  ) as Record<StatusMatricula, number>;
  const comPrazoPerto = lista.filter(prazoPerto);
  const comPendencia = lista.filter((a) => a.pendentes.length > 0);
  const semDataProva = lista.filter((a) => a.semDataProva);

  const filtrada = filtrarAlunos(lista, filtros);
  const exportar = link(filtros, {}).replace("/alunos", "/alunos/exportar");

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Celular: caixas de seleção. Computador: menu secundário. */}
      <FiltrosCelular
        grupos={[
          {
            rotulo: "Situação",
            atual: link(filtros, {}),
            opcoes: [
              { rotulo: `Todas (${lista.length})`, href: link(filtros, { situacao: undefined }) },
              ...(Object.keys(STATUS_MATRICULA) as StatusMatricula[]).map((s) => ({
                rotulo: `${STATUS_MATRICULA[s].rotulo} (${contagemStatus[s]})`,
                href: link(filtros, { situacao: s }),
              })),
            ],
          },
          {
            rotulo: "Polo",
            atual: link(filtros, {}),
            opcoes: [
              { rotulo: "Todos os polos", href: link(filtros, { polo: undefined }) },
              ...(polos ?? []).map((p) => ({ rotulo: p.nome, href: link(filtros, { polo: p.id }) })),
            ],
          },
        ]}
      />
      <nav aria-label="Filtros de alunos" className={`flex gap-1 overflow-x-auto max-lg:hidden rounded-2xl bg-white p-3 ${colunaFixa} lg:w-56 lg:shrink-0 lg:flex-col`}>
        <span className="hidden px-3 pb-1 text-xs font-bold tracking-wider text-suave lg:block">SITUAÇÃO</span>
        <Link href={link({ q: filtros.q, ordem: filtros.ordem }, {})} className={`${subMenuItem} shrink-0 gap-3 ${!filtros.situacao && !filtros.polo && !filtros.pendentes ? subMenuAtivo : ""}`}>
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
          <span className="flex items-center gap-1">
            <BotaoExportar href={exportar} />
            <Link href="/alunos/novo" className={botaoPrimario}>
              + Novo aluno
            </Link>
          </span>
        </div>

        <section className={`${painel} grid grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-7`} aria-label="Resumo">
          <Contador valor={contagemStatus.em_curso} cor="bg-azul-claro text-azul" texto="alunos" destaque="em curso" href={link({}, { situacao: "em_curso" })} />
          <Contador valor={comPendencia.length} cor="bg-alerta-claro text-alerta" texto="com documentos" destaque="pendentes" href={link({}, { pendentes: "1" })} />
          <Contador valor={semDataProva.length} cor="bg-[#eceefb] text-marinho" texto={semDataProva.length === 1 ? "aluno sem" : "alunos sem"} destaque="data de prova" href="/acompanhamento?tipo=data_prova" />
          <Contador valor={comPrazoPerto.length} cor="bg-perigo-claro text-perigo" texto="prazo máximo" destaque="em 30 dias" />
          <Contador valor={contagemStatus.concluido} cor="bg-[#f0eaf8] text-[#5b2a8c]" texto="certificados" destaque="para retirar" href={link({}, { situacao: "concluido" })} />
          <Contador valor={contagemStatus.certificado_retirado} cor="bg-sucesso-claro text-sucesso" texto={contagemStatus.certificado_retirado === 1 ? "aluno" : "alunos"} destaque={contagemStatus.certificado_retirado === 1 ? "concluído" : "concluídos"} href={link({}, { situacao: "certificado_retirado" })} />
        </section>

        {/* Busca no estilo do Google: lupa, campo e botão dentro da mesma caixa */}
        <Form
          action="/alunos"
          className="flex h-14 items-center gap-2 rounded-2xl border border-borda bg-white pr-1.5 pl-4 shadow-[0_2px_10px_rgb(0_23_128/0.06)] focus-within:border-azul focus-within:ring-2 focus-within:ring-azul/25"
        >
          {filtros.situacao && <input type="hidden" name="situacao" value={filtros.situacao} />}
          {filtros.polo && <input type="hidden" name="polo" value={filtros.polo} />}
          {filtros.ordem && <input type="hidden" name="ordem" value={filtros.ordem} />}
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-suave" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Buscar aluno</span>
            <input
              type="search"
              name="q"
              defaultValue={filtros.q}
              placeholder="Buscar por nome, CPF ou matrícula"
              className="h-12 w-full bg-transparent text-base text-tinta outline-none placeholder:text-suave"
            />
          </label>
          <button type="submit" className={`${botaoPrimario} shrink-0 rounded-xl`}>
            Buscar
          </button>
        </Form>

        {lista.length > 0 && (
          <div className="-mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-sm text-suave">
              {filtrada.length} {filtrada.length === 1 ? "aluno" : "alunos"}
            </span>
            <OrdenarLista
              atual={link(filtros, {})}
              opcoes={(Object.keys(ORDENS) as Ordem[]).map((o) => ({
                rotulo: ORDENS[o],
                href: link(filtros, { ordem: o === "matricula-desc" ? undefined : o }),
              }))}
            />
          </div>
        )}

        <section className={`${painel} p-2 md:overflow-x-auto`}>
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
            <>
            {/* Celular: um cartão por aluno, sem rolar para o lado */}
            <ul className="flex flex-col divide-y divide-[#eef1f6] md:hidden">
              {filtrada.map((a) => (
                <li key={a.id}>
                  <CartaoAluno a={a} />
                </li>
              ))}
            </ul>
            <table className="w-full min-w-[640px] max-md:hidden border-separate border-spacing-0 text-[15px]">
              <thead>
                <tr className="text-left text-sm text-suave">
                  <th scope="col" className="w-[7%] border-b-2 border-borda px-3 py-2.5 font-semibold">Matr.</th>
                  <th scope="col" className="w-[25%] border-b-2 border-borda px-3 py-2.5 font-semibold">Aluno</th>
                  <th scope="col" className="w-[14%] border-b-2 border-borda px-3 py-2.5 font-semibold">Instituição</th>
                  <th scope="col" className="w-[17%] border-b-2 border-borda px-3 py-2.5 font-semibold">Curso</th>
                  <th scope="col" className="w-[12%] border-b-2 border-borda px-3 py-2.5 font-semibold">Polo</th>
                  <th scope="col" className="w-[14%] border-b-2 border-borda px-3 py-2.5 font-semibold">Situação</th>
                  <th scope="col" className="w-[11%] border-b-2 border-borda px-3 py-2.5 font-semibold">Prazo máx.</th>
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
                    <td className="border-b border-[#eef1f6] px-3 py-3">{textoInstituicoes(a) || "—"}</td>
                    <td className="border-b border-[#eef1f6] px-3 py-3">{[...new Set(a.matriculas.map((m) => nomeDoCurso(m)))].join(", ")}</td>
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
                    <td className={`border-b border-[#eef1f6] px-3 py-3 ${prazoPerto(a) ? "font-semibold text-perigo" : prazoSoInformativo(a) ? "text-suave" : ""}`}>
                      {textoPrazo(a) ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </section>
      </div>

    </div>
  );
}

function CartaoAluno({ a }: { a: AlunoDaLista }) {
  const cursos = [...new Set(a.matriculas.map((m) => nomeDoCurso(m)))].join(", ");
  const polos = [...new Set(a.matriculas.map((m) => m.polo?.nome).filter(Boolean))].join(", ");
  const instituicoes = textoInstituicoes(a);
  return (
    <Link href={`/alunos/${a.id}`} className="flex flex-col gap-1.5 rounded-xl px-3 py-3 active:bg-fundo">
      <span className="flex items-start justify-between gap-3">
        <span className="font-semibold leading-snug text-marinho">{a.nome}</span>
        <span className="shrink-0 text-sm text-suave">{numeroMatricula(a.matricula_numero)}</span>
      </span>
      <span className="text-[15px] text-[#33405f]">
        {cursos}
        {instituicoes && <span className="text-suave"> · {instituicoes}</span>}
        {polos && <span className="text-suave"> · {polos}</span>}
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        {a.statuses.map((s) => (
          <span key={s} className={`${selo} ${STATUS_MATRICULA[s].classe}`}>
            {STATUS_MATRICULA[s].rotulo}
          </span>
        ))}
        {textoPrazo(a) && (
          <span className={`text-sm ${prazoPerto(a) ? "font-semibold text-perigo" : "text-suave"}`}>{a.prazo || prazoSoInformativo(a) ? `Prazo ${textoPrazo(a)}` : textoPrazo(a)}</span>
        )}
      </span>
      {a.pendentes.length > 0 && (
        <span className="text-sm text-alerta">
          {a.pendentes.length} documento{a.pendentes.length > 1 ? "s" : ""} pendente{a.pendentes.length > 1 ? "s" : ""}
        </span>
      )}
    </Link>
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
      <span className={`flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-2 text-lg font-bold ${cor}`}>{valor}</span>
      <span className="text-sm leading-tight">
        {texto}
        <br />
        <b>{destaque}</b>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="-m-1.5 flex items-center gap-3 rounded-2xl p-1.5 pr-4 hover:bg-fundo">
      {conteudo}
    </Link>
  ) : (
    <div className="-m-1.5 flex items-center gap-3 p-1.5 pr-4">{conteudo}</div>
  );
}
