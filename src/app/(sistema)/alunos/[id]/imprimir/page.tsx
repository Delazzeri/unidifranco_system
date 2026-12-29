import { nomeDoCurso } from "@/lib/formatos";
import { textoComoConheceu } from "@/lib/como-conheceu";
import type { Metadata } from "next";
import { descreverPagamento } from "@/lib/pagamentos";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  PROVAS,
  STATUS_MATRICULA,
  formatarCPF,
  formatarData,
  formatarMoeda,
  formatarTelefone,
  numeroMatricula,
} from "@/lib/formatos";
import { botaoSecundario } from "@/components/estilos";
import { BotaoImprimir } from "./botao-imprimir";
import { carregarExigencias, documentosParaFicha, exigenciasDoAluno } from "@/lib/exigencias";
import logoAzul from "../../../../../../public/marca/logo-azul.png";

export const metadata: Metadata = { title: "Ficha para impressão" };

// Ficha em formato de folha A4. "Salvar como PDF" vem da janela de impressão
// do navegador. A senha da plataforma nunca sai na impressão.
export default function Page(props: PageProps<"/alunos/[id]/imprimir">) {
  return (
    <Suspense fallback={<p className="text-suave">Preparando ficha…</p>}>
      <FichaImpressa params={props.params} />
    </Suspense>
  );
}

async function FichaImpressa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: aluno }, { data: matriculas }, { data: tipos }, { data: documentos }, { data: pagamentos }, exigencias] = await Promise.all([
    supabase.from("alunos").select("*, origem:origens!alunos_origem_id_fkey(nome), detalhe:origens!alunos_origem_detalhe_fkey(nome)").eq("id", id).maybeSingle(),
    supabase
      .from("matriculas")
      .select("*, curso:cursos(nome, modalidade), habilitacao:habilitacoes(nome), polo:polos(nome), instituicao:instituicoes_certificadoras(nome), vendedor:vendedores(nome)")
      .eq("aluno_id", id)
      .order("data_inicio"),
    supabase.from("tipos_documento").select("id, nome").order("nome"),
    supabase.from("documentos").select("tipo_id, status, enviado_em").eq("aluno_id", id),
    supabase.from("pagamentos").select("id, forma, valor, parcelas, primeiro_vencimento, cobranca").eq("aluno_id", id).order("criado_em"),
    carregarExigencias(supabase),
  ]);
  if (!aluno) notFound();

  const entregues = new Map((documentos ?? []).filter((d) => d.status !== "pendente").map((d) => [d.tipo_id, d]));
  const exigidos = exigenciasDoAluno(exigencias, matriculas ?? [], new Set(entregues.keys()));
  const docs = documentosParaFicha(exigidos, tipos ?? [], entregues);
  const total = (matriculas ?? []).reduce((s, m) => s + (m.preco ?? 0), 0);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full max-w-[210mm] flex-wrap justify-between gap-3 print:hidden">
        <Link href={`/alunos/${id}`} className={botaoSecundario}>
          ← Voltar à ficha
        </Link>
        <BotaoImprimir />
      </div>

      <article className="w-full max-w-[210mm] bg-white p-[10mm] text-[11px] leading-tight text-black shadow-sm print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-center justify-between border-b-2 border-marinho pb-2">
          <Image src={logoAzul} alt="UniDiFranco" sizes="160px" className="h-8 w-auto" priority />
          <div className="text-right">
            <h1 className="font-titulo text-base font-semibold text-marinho">Ficha do aluno</h1>
            <p>Matrícula nº {numeroMatricula(aluno.matricula_numero)}</p>
          </div>
        </header>

        <Secao titulo="Dados pessoais">
          <Grade>
            <Campo rotulo="Nome completo" valor={aluno.nome} dobro />
            <Campo rotulo="CPF" valor={formatarCPF(aluno.cpf)} />
            <Campo rotulo="Nascimento" valor={formatarData(aluno.nascimento)} />
            <Campo rotulo="WhatsApp" valor={formatarTelefone(aluno.telefone)} />
            <Campo rotulo="E-mail" valor={aluno.email} />
            <Campo rotulo="Cidade/UF" valor={aluno.cidade ? `${aluno.cidade}/${aluno.uf ?? ""}` : null} />
            <Campo rotulo="Bairro" valor={aluno.bairro} />
            <Campo rotulo="CEP" valor={aluno.cep ? `${aluno.cep.slice(0, 5)}-${aluno.cep.slice(5)}` : null} />
            <Campo rotulo="Gênero" valor={aluno.genero} />
            <Campo rotulo="Como conheceu" valor={textoComoConheceu(aluno)} />
          </Grade>
        </Secao>

        {(matriculas ?? []).map((m, i) => (
          <Secao key={m.id} titulo={`Curso ${(matriculas ?? []).length > 1 ? i + 1 : ""}: ${nomeDoCurso(m)}`}>
            <Grade>
              <Campo rotulo="Modalidade" valor={m.curso?.modalidade} />
              <Campo rotulo="Situação" valor={STATUS_MATRICULA[m.status].rotulo} />
              <Campo rotulo="Polo" valor={m.polo?.nome} />
              <Campo rotulo="Intermediadora" valor={m.instituicao?.nome} />
              <Campo rotulo="Certificadora" valor={m.instituicao_certificadora} />
              <Campo rotulo="Vendedor" valor={m.vendedor?.nome} />
              <Campo rotulo="Provas" valor={m.provas ? PROVAS[m.provas] : null} />
              <Campo rotulo="Contrato" valor={formatarData(m.data_inicio)} />
              <Campo rotulo="Liberação do login" valor={formatarData(m.liberacao_login)} />
              {m.prova_unica ? (
                <>
                  <Campo rotulo="Modalidade" valor="Somente prova única" />
                  <Campo rotulo="Data da prova" valor={formatarData(m.data_prova)} />
                </>
              ) : (
                <>
                  <Campo rotulo="Acesso à plataforma" valor={m.periodo_plataforma_meses === 0 ? "Sem acesso" : m.periodo_plataforma_meses ? `${m.periodo_plataforma_meses} meses` : null} />
                  <Campo rotulo="Prazo mínimo" valor={formatarData(m.prazo_min_conclusao)} />
                  <Campo rotulo="Prazo máximo" valor={formatarData(m.prazo_max_conclusao)} />
                </>
              )}
              <Campo rotulo="Precisa de nivelamento" valor={m.nivelamento ? "Sim" : "Não"} />
              <Campo rotulo="Login da plataforma" valor={m.plataforma_email} />
              <Campo rotulo="Conclusão" valor={formatarData(m.data_conclusao)} />
              <Campo rotulo="Valor" valor={formatarMoeda(m.preco)} />
            </Grade>
          </Secao>
        ))}

        <Secao titulo="Financeiro">
          <Grade>
            <Campo rotulo="Total" valor={formatarMoeda(total)} />
            {(pagamentos ?? []).length === 0 && <Campo rotulo="Forma de pagamento" valor={null} />}
            {(pagamentos ?? []).map((p, i) => (
              <Campo
                key={p.id}
                rotulo={(pagamentos ?? []).length > 1 ? `Pagamento ${i + 1}` : "Pagamento"}
                valor={[
                  descreverPagamento(p),
                  p.primeiro_vencimento ? `1º venc. ${formatarData(p.primeiro_vencimento)}` : "",
                  p.cobranca ? `cobrança: ${p.cobranca}` : "",
                ].filter(Boolean).join(" · ")}
                dobro
              />
            ))}
            {aluno.pagamento_observacao && <Campo rotulo="Observações do pagamento" valor={aluno.pagamento_observacao} largo />}
          </Grade>
        </Secao>

        {aluno.observacao && (
          <Secao titulo="Observações">
            <p className="whitespace-pre-line">{aluno.observacao}</p>
          </Secao>
        )}

        <Secao titulo="Documentos">
          {docs.length === 0 ? (
            <p>Nenhum documento exigido ou entregue.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5">
              {docs.map((t) => {
                return (
                  <li key={t.nome} className="flex items-center gap-2">
                    <span aria-hidden="true" className="inline-flex h-3 w-3 shrink-0 items-center justify-center border border-black text-[9px]">
                      {t.entregue ? "✓" : ""}
                    </span>
                    {t.nome}
                    {t.entregue ? (t.data && <span className="text-[9px]">({formatarData(t.data)})</span>) : <span className="text-[9px]">(pendente)</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>

        <div className="mt-9 grid grid-cols-2 gap-10 text-center">
          <div className="border-t border-black pt-1">Assinatura do aluno</div>
          <div className="border-t border-black pt-1">UniDiFranco</div>
        </div>

        <footer className="mt-4 flex justify-between border-t border-borda pt-1.5 text-[10px] text-suave">
          <span>Instagram @unidifranco</span>
          <span>www.unidifranco.com.br</span>
          <span>facebook.com/unidifranco</span>
        </footer>
      </article>
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-3 break-inside-avoid">
      <h2 className="mb-1.5 border-b border-borda pb-0.5 font-titulo text-[12px] font-semibold text-marinho">{titulo}</h2>
      {children}
    </section>
  );
}

function Grade({ children }: { children: React.ReactNode }) {
  return <dl className="grid grid-cols-4 gap-x-4 gap-y-1.5">{children}</dl>;
}

function Campo({ rotulo, valor, largo, dobro }: { rotulo: string; valor: string | null | undefined; largo?: boolean; dobro?: boolean }) {
  return (
    <div className={largo ? "col-span-4" : dobro ? "col-span-2" : ""}>
      <dt className="text-[8.5px] uppercase tracking-wide text-suave">{rotulo}</dt>
      <dd className="font-semibold">{valor || "—"}</dd>
    </div>
  );
}
