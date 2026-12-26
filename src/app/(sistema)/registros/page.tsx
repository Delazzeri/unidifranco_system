import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { formatarDataHora } from "@/lib/formatos";
import { LISTA_TIPOS_AVISO, TIPOS_AVISO, tipoAvisoValido } from "@/lib/notificacoes";
import { painel, tituloPagina } from "@/components/estilos";

export const metadata: Metadata = { title: "Registros" };

// Tarefas marcadas como feitas no sino. Só leitura: o registro não é alterado nem apagado.
export default function Page(props: PageProps<"/registros">) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className={tituloPagina}>Registros</h1>
        <p className="text-suave">Tarefas das notificações marcadas como feitas, com quem fez e quando.</p>
      </div>
      <Suspense fallback={<p className="text-suave">Carregando…</p>}>
        <Lista searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Lista({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const bruto = Array.isArray(sp.tipo) ? sp.tipo[0] : sp.tipo;
  const tipo = bruto && tipoAvisoValido(bruto) ? bruto : null;

  const supabase = await createClient();
  let consulta = supabase
    .from("tarefas_feitas")
    .select("id, tipo, titulo, detalhe, whatsapp, feito_em, aluno_id, usuario:perfis(nome)")
    .order("feito_em", { ascending: false })
    .limit(300);
  if (tipo) consulta = consulta.eq("tipo", tipo);
  const { data: tarefas } = await consulta;

  const pilula = (ativo: boolean) =>
    `shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${ativo ? "bg-marinho text-white" : "text-suave hover:bg-fundo hover:text-marinho"}`;

  return (
    <>
      <nav aria-label="Tipo" className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1">
        <Link href="/registros" className={pilula(!tipo)}>
          Todos
        </Link>
        {LISTA_TIPOS_AVISO.map((t) => (
          <Link key={t} href={`/registros?tipo=${t}`} className={pilula(tipo === t)}>
            {TIPOS_AVISO[t].rotulo}
          </Link>
        ))}
      </nav>

      <section className={`${painel} p-2`}>
        {(tarefas ?? []).length === 0 ? (
          <p className="p-6 text-center text-suave">
            Nenhuma tarefa registrada{tipo ? " neste tipo" : ""}. Ao marcar uma notificação como feita no sino, ela aparece aqui.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[#eef1f6]">
            {(tarefas ?? []).map((t) => {
              const info = tipoAvisoValido(t.tipo) ? TIPOS_AVISO[t.tipo] : null;
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      {info && <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${info.cor}`}>{info.rotulo}</span>}
                      <Link href={`/alunos/${t.aluno_id}`} className="font-semibold text-marinho hover:underline">
                        {t.titulo}
                      </Link>
                      {t.whatsapp && (
                        <span className="rounded-md bg-sucesso-claro px-2 py-0.5 text-xs font-semibold text-sucesso">WhatsApp enviado</span>
                      )}
                    </span>
                    {t.detalhe && <span className="text-sm text-suave">{t.detalhe}</span>}
                  </div>
                  <span className="text-right text-sm text-suave">
                    {formatarDataHora(t.feito_em)}
                    <br />
                    por <b className="text-tinta">{t.usuario?.nome ?? "—"}</b>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
