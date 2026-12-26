import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { obterPerfil } from "@/lib/auth/sessao";
import { carregarAvisos } from "@/lib/notificacoes-dados";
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
      <Suspense fallback={<p className="text-suave">Carregando…</p>}>
        <Dados />
      </Suspense>
    </div>
  );
}

function diasEntre(de: string, ate: string) {
  return Math.max(0, Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000));
}

async function Dados() {
  const perfil = await obterPerfil();
  const supabase = await createClient();
  const hoje = hojeISO();

  const [abertos, { data: feitas }] = await Promise.all([
    carregarAvisos(supabase, perfil.id, true),
    supabase
      .from("tarefas_feitas")
      .select("chave, tipo, aluno_id, detalhe, whatsapp, feito_em, aviso_desde, aluno:alunos(nome), usuario:perfis(nome)")
      .order("feito_em", { ascending: false })
      .limit(1000),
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
        situacao: { feito: false, dias: diasEntre(a.desde, hoje) },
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
  ].sort((a, b) => b.desde.localeCompare(a.desde) || a.aluno.localeCompare(b.aluno, "pt-BR"));

  return <TabelaRegistros linhas={linhas} />;
}
