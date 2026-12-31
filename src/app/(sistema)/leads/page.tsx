import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { obterPerfil } from "@/lib/auth/sessao";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { carregarExigencias } from "@/lib/exigencias";
import { ABERTAS, ETAPAS, MENSAGENS, cobranca, conversaoDoMes, etapaAberta, type ChaveMensagem, type Etapa } from "@/lib/leads";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { TelaLeads } from "./tela";
import type { Lead } from "./tipos";

export const metadata: Metadata = { title: "Leads" };

const VER = [
  { id: "abertos", rotulo: "Em aberto" },
  ...ABERTAS.map((e) => ({ id: e as string, rotulo: ETAPAS[e].rotulo })),
  { id: "matriculou", rotulo: "Matricularam" },
  { id: "desistiu", rotulo: "Desistiram" },
  { id: "todos", rotulo: "Todos" },
];

export default function Page(props: PageProps<"/leads">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Leads</h1>
        <p className="text-suave">Quem perguntou e ainda não se matriculou. Ficam só aqui: não usam número de matrícula.</p>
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
  // No computador abre no quadro; no celular é sempre a lista.
  const quadro = !verLido && primeiro(sp.modo) !== "lista";
  const perfil = await obterPerfil();
  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [leads, cursos, origens, vendedores, polos, motivos, mensagens, fixos, exigencias] = await Promise.all([
    supabase
      .from("interessados")
      .select(
        "id, nome, telefone, curso_id, origem_id, origem_detalhe_id, origem_indicacao, indicado_por_id, vendedor_id, polo_id, observacao, retorno_em, situacao, motivo, motivo_id, aluno_id, criado_em, etapa_em, ultimo_contato_em, proposta_parcelas, proposta_valor_parcela, proposta_formas, curso:cursos(nome), origem:origens!interessados_origem_id_fkey(nome), detalhe:origens!interessados_origem_detalhe_fkey(nome), vendedor:vendedores(nome), polo:polos(nome), motivo_lista:motivos_desistencia(nome), autor:perfis!interessados_criado_por_fkey(nome)",
      )
      .order("criado_em", { ascending: false }),
    supabase.from("cursos").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("origens").select("id, nome, pai_id, pede_nome").eq("ativo", true).order("nome", ordem),
    supabase.from("vendedores").select("id, nome, usuario_id").eq("ativo", true).order("nome", ordem),
    supabase.from("polos").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("motivos_desistencia").select("id, nome, pede_texto").eq("ativo", true).order("pede_texto", ordem).order("nome", ordem),
    supabase.from("mensagens_leads").select("chave, texto"),
    supabase.from("tipos_documento").select("id").not("papel", "is", null),
    carregarExigencias(supabase),
  ]);
  if (leads.error) return <p className={`${painel} text-perigo`}>Não foi possível carregar os leads. Recarregue a página.</p>;

  const todos: Lead[] = leads.data.map((i) => ({
    id: i.id,
    nome: i.nome,
    telefone: i.telefone,
    cursoId: i.curso_id,
    curso: i.curso?.nome ?? null,
    origemId: i.origem_id,
    detalheId: i.origem_detalhe_id,
    indicacao: i.origem_indicacao,
    indicadoPorId: i.indicado_por_id,
    origem: [i.origem?.nome, i.detalhe?.nome, i.origem_indicacao].filter(Boolean).join(" · ") || null,
    vendedorId: i.vendedor_id,
    vendedor: i.vendedor?.nome ?? null,
    poloId: i.polo_id,
    polo: i.polo?.nome ?? null,
    observacao: i.observacao,
    retorno: i.retorno_em,
    situacao: i.situacao as Etapa, // o banco só aceita essas etapas
    motivo: [i.motivo_lista?.nome, i.motivo].filter(Boolean).join(": ") || null,
    motivoNome: i.motivo_lista?.nome ?? null,
    alunoId: i.aluno_id,
    criadoEm: i.criado_em,
    etapaEm: i.etapa_em,
    ultimoContato: i.ultimo_contato_em,
    parcelas: i.proposta_parcelas,
    valorParcela: i.proposta_valor_parcela,
    formas: i.proposta_formas,
    autor: i.autor?.nome?.split(" ")[0] ?? null,
  }));

  // Quem precisa de contato primeiro (o mais atrasado no topo); depois os mais novos.
  const hoje = hojeISO();
  const vence = (l: Lead) => {
    const c = cobranca(l);
    return c && (c.desde <= hoje || c.motivo === "marcado") ? c.desde : null;
  };
  const ordenados = [...todos].sort((a, b) => {
    const [x, y] = [vence(a), vence(b)];
    if (x && y) return x.localeCompare(y);
    if (x || y) return x ? -1 : 1;
    return etapaAberta(a.situacao) && etapaAberta(b.situacao) ? 0 : b.etapaEm.localeCompare(a.etapaEm);
  });

  const filtro = (id: string) => (l: Lead) => (id === "todos" ? true : id === "abertos" ? etapaAberta(l.situacao) : l.situacao === id);
  const contagem = Object.fromEntries(VER.map((v) => [v.id, todos.filter(filtro(v.id)).length]));
  const href = (id: string) => (id === "abertos" ? "/leads?modo=lista" : `/leads?ver=${id}`);
  const conversao = conversaoDoMes(todos, hoje.slice(0, 7));

  const porMotivo = new Map<string, number>();
  if (ver === "desistiu") for (const l of todos) if (l.situacao === "desistiu") porMotivo.set(l.motivoNome ?? "Sem motivo", (porMotivo.get(l.motivoNome ?? "Sem motivo") ?? 0) + 1);
  const motivosContados = [...porMotivo].sort((a, b) => b[1] - a[1]);
  const maior = motivosContados[0]?.[1] ?? 1;

  // Documentos da mensagem: os exigidos no curso. O contrato e a reserva de vaga são da escola, não se pedem ao aluno.
  const daEscola = new Set((fixos.data ?? []).map((t) => t.id));
  const documentos = exigencias
    .filter((e) => e.ativo && !(e.tipos.length > 0 && e.tipos.every((t) => daEscola.has(t))))
    .map((e) => ({ nome: e.nome, cursos: e.todos_cursos ? null : e.cursos }));
  const modelos = Object.fromEntries((mensagens.data ?? []).map((m) => [m.chave, m.texto])) as Partial<Record<ChaveMensagem, string>>;

  const aba = (ativa: boolean) => `rounded-full px-4 py-1.5 text-sm font-semibold ${ativa ? "bg-marinho text-white" : "bg-white text-tinta hover:bg-azul-claro"}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="text-[15px]">
          {conversao.porcento === null ? (
            <span className="text-suave">Nenhum lead novo neste mês ainda.</span>
          ) : (
            <>
              <b className="font-titulo text-xl text-marinho">{conversao.porcento}%</b> dos leads deste mês se matricularam{" "}
              <span className="text-suave">({conversao.matricularam} de {conversao.total})</span>
            </>
          )}
        </p>
        <nav aria-label="Modo de ver" className="hidden rounded-full bg-white p-1 md:flex">
          <Link href="/leads" aria-current={quadro ? "page" : undefined} className={`rounded-full px-4 py-1 text-sm font-semibold ${quadro ? "bg-marinho text-white" : "text-tinta hover:bg-azul-claro"}`}>
            Quadro
          </Link>
          <Link href="/leads?modo=lista" aria-current={quadro ? undefined : "page"} className={`rounded-full px-4 py-1 text-sm font-semibold ${quadro ? "text-tinta hover:bg-azul-claro" : "bg-marinho text-white"}`}>
            Lista
          </Link>
        </nav>
      </div>

      {!quadro && (
        <nav aria-label="Etapa" className="hidden flex-wrap gap-2 md:flex">
          {VER.map((v) => (
            <Link key={v.id} href={href(v.id)} aria-current={v.id === ver ? "page" : undefined} className={aba(v.id === ver)}>
              {v.rotulo} <span className={v.id === ver ? "text-white/70" : "text-suave"}>{contagem[v.id]}</span>
            </Link>
          ))}
        </nav>
      )}
      <div className="md:hidden">
        <FiltrosCelular sempre grupos={[{ rotulo: "Etapa", atual: href(ver), opcoes: VER.map((v) => ({ rotulo: `${v.rotulo} (${contagem[v.id]})`, href: href(v.id) })) }]} />
      </div>

      {motivosContados.length > 0 && (
        <section className={painel}>
          <h2 className="mb-3 font-bold">Por que desistiram</h2>
          <ul className="flex max-w-xl flex-col gap-2">
            {motivosContados.map(([nome, n]) => (
              <li key={nome} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-3 text-[15px] sm:grid-cols-[12rem_1fr_2rem]">
                <span className="truncate" title={nome}>{nome}</span>
                <span className="h-3 rounded-full bg-fundo">
                  <span className="block h-3 rounded-full bg-azul" style={{ width: `${(n / maior) * 100}%` }} />
                </span>
                <span className="text-right font-semibold">{n}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TelaLeads
        leads={ordenados}
        ver={ver}
        quadro={quadro}
        hoje={hoje}
        abrir={primeiro(sp.abrir) ?? null}
        opcoes={{
          cursos: cursos.data ?? [],
          origens: origens.data ?? [],
          vendedores: vendedores.data ?? [],
          polos: polos.data ?? [],
          motivos: motivos.data ?? [],
          modelos: MENSAGENS.flatMap((m) => (modelos[m.chave] ? [{ chave: m.chave, texto: modelos[m.chave]! }] : [])),
          documentos,
          atendente: perfil.nome,
          meuVendedorId: (vendedores.data ?? []).find((v) => v.usuario_id === perfil.id)?.id ?? null,
        }}
      />
    </>
  );
}
