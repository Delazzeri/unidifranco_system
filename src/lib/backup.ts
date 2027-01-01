import "server-only";
import { driveConfigurado, criarPasta, enviarArquivo, listarArquivos, moverParaLixeira } from "@/lib/google/drive";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { gerarXlsx, type Aba } from "@/lib/xlsx";

// Backup semanal: todas as tabelas numa planilha (.xlsx), uma aba por tabela, na pasta BACKUP
// do Drive da escola. Ficam só as últimas 12. A senha da plataforma continua cifrada (como no banco).
// Fora do backup: aparelhos do Web Push (chaves) e envios do push; o próprio registro de backups.

type Tabela = keyof Database["public"]["Tables"];

// Ordem das abas e coluna usada para paginar (tabelas grandes passam de 1000 linhas).
const TABELAS: { nome: Tabela; ordem: string }[] = [
  { nome: "alunos", ordem: "matricula_numero" },
  { nome: "matriculas", ordem: "id" },
  { nome: "pagamentos", ordem: "id" },
  { nome: "parcelas", ordem: "id" },
  { nome: "taxas_cartao", ordem: "parcelas" },
  { nome: "despesas", ordem: "id" },
  { nome: "despesas_fixas", ordem: "id" },
  { nome: "categorias_despesa", ordem: "nome" },
  { nome: "repasses", ordem: "matricula_id" },
  { nome: "repasse_valores", ordem: "id" },
  { nome: "documentos", ordem: "id" },
  { nome: "fotos_entrega", ordem: "id" },
  { nome: "tarefas_feitas", ordem: "id" },
  { nome: "lembretes", ordem: "criado_em" },
  { nome: "interessados", ordem: "criado_em" },
  { nome: "lead_historico", ordem: "id" },
  { nome: "motivos_desistencia", ordem: "nome" },
  { nome: "mensagens_leads", ordem: "chave" },
  { nome: "plataformas", ordem: "nome" },
  { nome: "placas", ordem: "id" },
  { nome: "ex_alunos_contatos", ordem: "contatado_em" },
  { nome: "cursos", ordem: "nome" },
  { nome: "habilitacoes", ordem: "id" },
  { nome: "polos", ordem: "nome" },
  { nome: "vendedores", ordem: "nome" },
  { nome: "origens", ordem: "nome" },
  { nome: "instituicoes_certificadoras", ordem: "nome" },
  { nome: "tipos_documento", ordem: "nome" },
  { nome: "exigencias", ordem: "id" },
  { nome: "exigencia_cursos", ordem: "exigencia_id" },
  { nome: "exigencia_documentos", ordem: "exigencia_id" },
  { nome: "perfis", ordem: "id" },
  { nome: "notificacao_preferencias", ordem: "usuario_id" },
  { nome: "historico", ordem: "id" },
  { nome: "atividades", ordem: "id" },
];

const MANTER = 12;
const PASTA = "BACKUP";
const TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function agora(): string {
  // aaaa-mm-dd-hhmm no horário de Brasília
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}`;
}

async function lerTabela(admin: ReturnType<typeof createAdminClient>, nome: Tabela, ordem: string) {
  const linhas: Record<string, unknown>[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin.from(nome).select("*").order(ordem).range(de, de + 999);
    if (error) throw new Error(`Falha ao ler ${nome} (${error.code ?? "erro"})`);
    linhas.push(...((data ?? []) as Record<string, unknown>[]));
    if (!data || data.length < 1000) return linhas;
  }
}

async function pastaBackup(): Promise<string> {
  const achadas = await listarArquivos(
    `name = '${PASTA}' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents and trashed = false`,
  );
  return achadas[0]?.id ?? (await criarPasta(PASTA, "root"));
}

export type ResultadoBackup = { ok: true; nome: string; linhas: number } | { ok: false; erro: string };

export async function fazerBackup(origem: "agendado" | "manual"): Promise<ResultadoBackup> {
  const admin = createAdminClient();
  try {
    if (!driveConfigurado()) throw new Error("Google Drive não configurado no servidor");
    const abas: Aba[] = [];
    let total = 0;
    for (const t of TABELAS) {
      const linhas = await lerTabela(admin, t.nome, t.ordem);
      total += linhas.length;
      const colunas = Array.from(new Set(linhas.flatMap((l) => Object.keys(l))));
      abas.push({
        nome: t.nome,
        linhas: colunas.length ? [colunas, ...linhas.map((l) => colunas.map((c) => l[c]))] : [["(sem linhas)"]],
      });
    }
    const nome = `backup-${agora()}.xlsx`;
    const pastaId = await pastaBackup();
    const arquivoId = await enviarArquivo({ nome, mimeType: TIPO_XLSX, conteudo: gerarXlsx(abas), pastaId });

    // Guarda só os 12 mais novos.
    const antigos = (await listarArquivos(`'${pastaId}' in parents and name contains 'backup-' and trashed = false`)).slice(MANTER);
    for (const a of antigos) await moverParaLixeira(a.id).catch(() => undefined);

    await admin.from("backups").insert({ ok: true, arquivo_id: arquivoId, nome, linhas: total, origem });
    return { ok: true, nome, linhas: total };
  } catch (e) {
    // Só a mensagem curta: nunca dados de alunos.
    const erro = (e instanceof Error ? e.message : "erro").slice(0, 300);
    await admin.from("backups").insert({ ok: false, erro, origem });
    return { ok: false, erro };
  }
}
