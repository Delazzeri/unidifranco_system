import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatarData, nomeDoCurso } from "@/lib/formatos";
import { ABERTAS } from "@/lib/leads";
import { painel, tituloPagina } from "@/components/estilos";
import { EsqueletoLista } from "@/components/esqueleto";
import { FiltrosCelular } from "@/components/filtros-celular";
import { AcoesExAluno } from "./acoes";

export const metadata: Metadata = { title: "Ex-alunos" };

// Sequência de estudo: Fundamental → Médio → Técnico / Graduação / Técnico por Competência → Pós.
const NIVEL: Record<string, number> = {
  fundamental: 1,
  medio: 2,
  "medio e fundamental": 2,
  tecnico: 3,
  graduacao: 3,
  "tecnico por competencia": 3,
  "pos graduacao": 4,
};
const PROXIMO: Record<number, { id: string; rotulo: string; curso: string | null }> = {
  1: { id: "medio", rotulo: "Médio", curso: "medio" },
  2: { id: "tecnico", rotulo: "Técnico ou Graduação", curso: null },
  3: { id: "pos", rotulo: "Pós Graduação", curso: "pos graduacao" },
};
const ESCONDE_DIAS = 90;

/** Começo dos últimos 90 dias (quem foi contatado depois disso fica escondido). */
function inicioDaJanela() {
  return new Date(Date.now() - ESCONDE_DIAS * 864e5).toISOString();
}

function chave(nome: string) {
  return nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export default function Page(props: PageProps<"/ex-alunos">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className={tituloPagina}>Ex-alunos</h1>
        <p className="text-suave">
          Quem concluiu um curso e ainda não começou o próximo. “Contatado” esconde por {ESCONDE_DIAS} dias; “Virou lead” leva para Leads.
        </p>
      </div>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Carregar searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

async function Carregar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const proximoFiltro = typeof sp.proximo === "string" ? sp.proximo : null;
  const supabase = await createClient();
  const desde = inicioDaJanela();
  const [{ data: alunos }, { data: cursos }, { data: contatos }, { data: interessados }] = await Promise.all([
    supabase
      .from("alunos")
      .select("id, nome, telefone, interesse_outro_curso, matriculas(status, data_conclusao, curso:cursos(nome), habilitacao:habilitacoes(nome))"),
    supabase.from("cursos").select("id, nome"),
    supabase.from("ex_alunos_contatos").select("aluno_id").gte("contatado_em", desde),
    supabase.from("interessados").select("ex_aluno_id").not("ex_aluno_id", "is", null).in("situacao", [...ABERTAS]),
  ]);
  const escondidos = new Set([...(contatos ?? []).map((c) => c.aluno_id), ...(interessados ?? []).map((i) => i.ex_aluno_id)]);
  const cursoPorChave = new Map((cursos ?? []).map((c) => [chave(c.nome), c.id]));

  const lista = (alunos ?? []).flatMap((a) => {
    if (escondidos.has(a.id)) return [];
    const ms = a.matriculas ?? [];
    if (ms.some((m) => m.status === "matriculado" || m.status === "em_curso")) return [];
    const concluidas = ms.filter((m) => (m.status === "concluido" || m.status === "certificado_retirado") && m.curso && NIVEL[chave(m.curso.nome)]);
    if (concluidas.length === 0) return [];
    const nivel = Math.max(...concluidas.map((m) => NIVEL[chave(m.curso!.nome)]));
    const proximo = PROXIMO[nivel];
    if (!proximo) return [];
    if (ms.some((m) => m.status !== "cancelado" && m.curso && (NIVEL[chave(m.curso.nome)] ?? 0) > nivel)) return [];
    const ultima = concluidas
      .filter((m) => NIVEL[chave(m.curso!.nome)] === nivel)
      .sort((x, y) => (y.data_conclusao ?? "").localeCompare(x.data_conclusao ?? ""))[0];
    const curso = nomeDoCurso(ultima);
    const fone = (a.telefone ?? "").replace(/\D/g, "");
    const texto = `Olá, ${primeiroNome(a.nome)}! Aqui é da UniDiFranco. Parabéns de novo por concluir o ${curso}! 🎓 Que tal dar o próximo passo com ${
      proximo.curso ? `o ${proximo.rotulo}` : "um Técnico ou uma Graduação"
    }? Posso te contar como funciona?`;
    return [
      {
        id: a.id,
        nome: a.nome,
        curso,
        conclusao: ultima.data_conclusao,
        interesse: a.interesse_outro_curso?.trim() || null,
        proximo,
        cursoProximoId: proximo.curso ? (cursoPorChave.get(proximo.curso) ?? null) : null,
        whatsapp: fone.length >= 10 ? `https://api.whatsapp.com/send?phone=55${fone}&text=${encodeURIComponent(texto)}` : null,
      },
    ];
  });
  // Quem disse no cadastro que tinha interesse em outro curso vem primeiro; depois quem concluiu mais recente.
  lista.sort((x, y) => Number(!!y.interesse) - Number(!!x.interesse) || (y.conclusao ?? "").localeCompare(x.conclusao ?? ""));
  const visiveis = lista.filter((l) => !proximoFiltro || l.proximo.id === proximoFiltro);
  const href = (id: string | null) => (id ? `/ex-alunos?proximo=${id}` : "/ex-alunos");

  return (
    <>
      {lista.length > 0 && (
        <FiltrosCelular
          sempre
          grupos={[
            {
              rotulo: "Próximo curso",
              atual: href(proximoFiltro),
              opcoes: [
                { rotulo: `Todos (${lista.length})`, href: href(null) },
                ...Object.values(PROXIMO).map((p) => ({ rotulo: `${p.rotulo} (${lista.filter((l) => l.proximo.id === p.id).length})`, href: href(p.id) })),
              ],
            },
          ]}
        />
      )}
      {visiveis.length === 0 ? (
        <p className={`${painel} text-suave`}>Ninguém para chamar agora.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-[#eef1f6] rounded-2xl bg-white">
          {visiveis.map((l) => (
            <li key={l.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
              <div className="min-w-0 flex-1">
                <Link href={`/alunos/${l.id}`} className="font-semibold text-marinho hover:underline">
                  {l.nome}
                </Link>
                <p className="text-sm text-suave">
                  Concluiu {l.curso}
                  {l.conclusao ? ` em ${formatarData(l.conclusao)}` : ""} · Próximo: <b className="text-tinta">{l.proximo.rotulo}</b>
                </p>
                {l.interesse && <p className="text-sm font-semibold text-sucesso">Interesse no cadastro: {l.interesse}</p>}
              </div>
              <AcoesExAluno alunoId={l.id} nome={l.nome} whatsapp={l.whatsapp} cursoId={l.cursoProximoId} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
