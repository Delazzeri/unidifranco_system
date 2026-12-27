import { EsqueletoLista } from "@/components/esqueleto";
import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { obterPerfil } from "@/lib/auth/sessao";
import { aniversariosNaoFeitos, carregarAvisos } from "@/lib/notificacoes-dados";
import { tipoAvisoValido } from "@/lib/notificacoes";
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

async function Dados() {
  const perfil = await obterPerfil();
  const supabase = await createClient();

  const [abertos, naoFeitos, { data: feitas }, { data: lembretesFeitos }] = await Promise.all([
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
  ]);

  const linhas: Linha[] = [
    ...abertos.map(
      (a): Linha => ({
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
      (n): Linha => ({
        chave: n.chave,
        tipo: "aniversario",
        alunoId: n.alunoId,
        aluno: n.nome,
        detalhe: "Aniversário sem mensagem registrada",
        desde: n.dia,
        situacao: { feito: false, dias: n.atraso, naoFeito: true },
      }),
    ),
    ...(feitas ?? []).flatMap((f): Linha[] =>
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
      (l): Linha => ({
        chave: `lembrete-${l.id}`,
        tipo: "lembrete",
        alunoId: l.aluno_id,
        aluno: l.aluno?.nome ?? l.texto,
        detalhe: l.aluno ? `${l.texto} · criado por ${l.autor?.nome ?? "—"}` : `Criado por ${l.autor?.nome ?? "—"}`,
        desde: l.data,
        situacao: { feito: true, em: l.feito_em ?? l.data, por: l.feito?.nome ?? "—", whatsapp: false },
      }),
    ),
  ].sort((a, b) => b.desde.localeCompare(a.desde) || a.aluno.localeCompare(b.aluno, "pt-BR"));

  return <TabelaRegistros linhas={linhas} />;
}
