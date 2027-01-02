import { EsqueletoLista } from "@/components/esqueleto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { obterPerfil } from "@/lib/auth/sessao";
import { aniversariosNaoFeitos, carregarAvisos } from "@/lib/notificacoes-dados";
import { tipoAvisoValido } from "@/lib/notificacoes";
import { horarioDoAviso, maisRecente, montarHorarios, type Evento } from "@/lib/registros-ordem";
import { tituloPagina } from "@/components/estilos";
import { TabelaRegistros, type Linha } from "./tabela";

export const metadata: Metadata = { title: "Registros" };

// Todas as notificações (abertas e feitas), da mais nova para a mais antiga.
// As feitas vêm de `tarefas_feitas` (só leitura: não se altera nem se apaga).
export default function Page() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className={tituloPagina}>Registros</h1>
        <p className="text-suave">Todas as notificações, da mais nova para a mais antiga, e a situação de cada uma.</p>
      </div>
      <Suspense fallback={<EsqueletoLista resumo={false} />}>
        <Dados />
      </Suspense>
    </div>
  );
}

// Momentos que dão a hora de cada aviso. O histórico passa de 1000 linhas (limite por consulta): lê em páginas.
async function carregarEventos(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Evento[]> {
  const eventos: Evento[] = [];
  for (let de = 0; ; de += 1000) {
    const { data } = await supabase
      .from("historico")
      .select(
        "id, tabela, aluno_id, criado_em, matricula:depois->>id, inicio:depois->>data_inicio, conclusao:depois->>data_conclusao, solicitado:depois->>certificado_solicitado_em, chegou:depois->>certificado_chegou_em, inicio_antes:antes->>data_inicio, conclusao_antes:antes->>data_conclusao, solicitado_antes:antes->>certificado_solicitado_em, chegou_antes:antes->>certificado_chegou_em",
      )
      .or("tabela.eq.matriculas,and(tabela.eq.alunos,acao.eq.INSERT)")
      .order("id")
      .range(de, de + 999);
    for (const l of data ?? []) {
      if (l.tabela === "alunos") eventos.push({ id: l.aluno_id, em: l.criado_em, aluno: true });
      else
        eventos.push({
          id: l.matricula,
          em: l.criado_em,
          antes: { data_inicio: l.inicio_antes, data_conclusao: l.conclusao_antes, certificado_solicitado_em: l.solicitado_antes, certificado_chegou_em: l.chegou_antes },
          depois: { data_inicio: l.inicio, data_conclusao: l.conclusao, certificado_solicitado_em: l.solicitado, certificado_chegou_em: l.chegou },
        });
    }
    if (!data || data.length < 1000) break;
  }
  const { data: lembretes } = await supabase.from("lembretes").select("id, criado_em").order("criado_em", { ascending: false }).limit(1000);
  for (const l of lembretes ?? []) eventos.push({ id: l.id, em: l.criado_em, lembrete: true });
  return eventos;
}

async function Dados() {
  const perfil = await obterPerfil();
  const supabase = await createClient();

  const [abertos, naoFeitos, { data: feitas }, { data: lembretesFeitos }, eventos] = await Promise.all([
    carregarAvisos(supabase, perfil.id, true),
    aniversariosNaoFeitos(supabase),
    supabase
      .from("tarefas_feitas")
      .select("chave, tipo, aluno_id, detalhe, whatsapp, feito_em, aviso_desde, aluno:alunos(nome), usuario:perfis(nome)")
      .order("feito_em", { ascending: false })
      .limit(1000),
    supabase
      .from("lembretes")
      .select("id, texto, data, aluno_id, feito_em, aluno:alunos(nome), feito:perfis!lembretes_feito_por_fkey(nome), autor:perfis!lembretes_criado_por_fkey(nome)")
      .not("feito_em", "is", null)
      .order("feito_em", { ascending: false })
      .limit(500),
    carregarEventos(supabase),
  ]);
  const horarios = montarHorarios(eventos);

  const semHora: Omit<Linha, "hora">[] = [
    ...abertos.map(
      (a): Omit<Linha, "hora"> => ({
        chave: a.chave,
        tipo: a.tipo,
        alunoId: a.alunoId,
        aluno: a.nome,
        detalhe: a.detalhe,
        desde: a.desde,
        situacao: { feito: false, dias: a.atraso },
      }),
    ),
    ...naoFeitos.map(
      (n): Omit<Linha, "hora"> => ({
        chave: n.chave,
        tipo: "aniversario",
        alunoId: n.alunoId,
        aluno: n.nome,
        detalhe: "Aniversário sem mensagem registrada",
        desde: n.dia,
        situacao: { feito: false, dias: n.atraso, naoFeito: true },
      }),
    ),
    ...(feitas ?? []).flatMap((f): Omit<Linha, "hora">[] =>
      tipoAvisoValido(f.tipo)
        ? [
            {
              chave: f.chave,
              tipo: f.tipo,
              alunoId: f.aluno_id,
              aluno: f.aluno?.nome ?? "—",
              detalhe: f.detalhe ?? "",
              desde: f.aviso_desde ?? f.feito_em.slice(0, 10),
              situacao: { feito: true, em: f.feito_em, por: f.usuario?.nome ?? "—", whatsapp: f.whatsapp },
            },
          ]
        : [],
    ),
    ...(lembretesFeitos ?? []).map(
      (l): Omit<Linha, "hora"> => ({
        chave: `lembrete-${l.id}`,
        tipo: "lembrete",
        alunoId: l.aluno_id,
        aluno: l.aluno?.nome ?? l.texto,
        detalhe: l.aluno ? `${l.texto} · criado por ${l.autor?.nome ?? "—"}` : `Criado por ${l.autor?.nome ?? "—"}`,
        desde: l.data,
        situacao: { feito: true, em: l.feito_em ?? l.data, por: l.feito?.nome ?? "—", whatsapp: false },
      }),
    ),
  ];
  const linhas: Linha[] = semHora.map((l) => ({ ...l, hora: horarioDoAviso(horarios, l) })).sort(maisRecente);

  return <TabelaRegistros linhas={linhas} />;
}
