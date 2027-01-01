import { createClient } from "@/lib/supabase/server";
import { formatarDataHora } from "@/lib/formatos";
import { painel, tituloPainel } from "@/components/estilos";

const TABELAS: Record<string, string> = {
  alunos: "Aluno",
  matriculas: "Matrícula",
  documentos: "Documento",
  polos: "Polo",
  vendedores: "Vendedor",
  instituicoes_certificadoras: "Intermediadora",
  origens: "Como conheceu",
  tipos_documento: "Tipo de documento",
  exigencias: "Documento exigido",
  exigencia_cursos: "Curso da exigência",
  exigencia_documentos: "Documento aceito",
  cursos: "Curso",
  placas: "Placa",
  repasse_valores: "Valor de repasse",
  perfis: "Usuário",
};

const ACOES: Record<string, string> = { INSERT: "incluiu", UPDATE: "alterou", DELETE: "excluiu" };

// Últimas atividades (somente leitura; o registro é imutável no banco).
export async function Atividades() {
  const supabase = await createClient();
  const [{ data: atividades }, { data: perfis }] = await Promise.all([
    supabase
      .from("atividades")
      .select("id, usuario_id, tabela, acao, depois, antes, criado_em")
      .order("criado_em", { ascending: false })
      .limit(50),
    supabase.from("perfis").select("id, nome"),
  ]);
  const nomes = new Map((perfis ?? []).map((p) => [p.id, p.nome]));

  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div>
        <h2 className={tituloPainel}>Registro de atividades</h2>
        <p className="text-suave">
          Últimas 50 ações. Ninguém consegue alterar ou apagar este registro.
        </p>
      </div>
      <ol className="flex flex-col divide-y divide-[#eef1f6]">
        {(atividades ?? []).map((a) => {
          const dados = (a.depois ?? a.antes) as { nome?: string } | null;
          return (
            <li key={a.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
              <span>
                <b>{a.usuario_id ? (nomes.get(a.usuario_id) ?? "Usuário removido") : "Sistema"}</b>{" "}
                {ACOES[a.acao] ?? a.acao} {TABELAS[a.tabela] ?? a.tabela}
                {dados?.nome ? <> · {dados.nome}</> : null}
              </span>
              <span className="text-sm text-suave">{formatarDataHora(a.criado_em)}</span>
            </li>
          );
        })}
        {(atividades ?? []).length === 0 && <li className="py-2 text-suave">Nenhuma atividade ainda.</li>}
      </ol>
    </section>
  );
}
