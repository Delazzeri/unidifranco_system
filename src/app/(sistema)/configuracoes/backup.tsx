import { createClient } from "@/lib/supabase/server";
import { formatarDataHora } from "@/lib/formatos";
import { BotaoBackup } from "./botao-backup";

// Cópias recentes do backup semanal (pasta BACKUP no Drive da escola).
export async function Backup() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("backups")
    .select("id, criado_em, ok, nome, linhas, erro, origem")
    .order("criado_em", { ascending: false })
    .limit(12);
  const lista = data ?? [];
  return (
    <section className="flex max-w-xl flex-col gap-3 rounded-2xl bg-white p-6">
      <h2 className="font-bold text-tinta">Backup</h2>
      <p className="text-sm text-suave">
        Todo domingo de madrugada o sistema guarda uma planilha com todos os dados na pasta <b>BACKUP</b> do Google
        Drive da escola. Ficam as 12 cópias mais recentes.
      </p>
      <BotaoBackup />
      <ul className="flex flex-col divide-y divide-[#eef1f6] text-sm">
        {lista.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              {formatarDataHora(b.criado_em)}
              <span className="text-suave"> · {b.origem === "manual" ? "feito à mão" : "automático"}</span>
            </span>
            {b.ok ? (
              <span className="font-semibold text-sucesso">✓ {b.linhas ?? 0} linhas</span>
            ) : (
              <span className="font-semibold text-perigo" title={b.erro ?? undefined}>
                Falhou
              </span>
            )}
          </li>
        ))}
        {lista.length === 0 && <li className="py-2 text-suave">Nenhum backup feito ainda.</li>}
      </ul>
    </section>
  );
}
