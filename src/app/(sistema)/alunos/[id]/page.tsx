import { EsqueletoFicha } from "@/components/esqueleto";
import { nomeDoCurso } from "@/lib/formatos";
import type { Metadata } from "next";
import { descreverPagamento } from "@/lib/pagamentos";
import Link from "next/link";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { IconeDrive } from "@/components/icone-drive";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { driveConfigurado } from "@/lib/google/drive";
import { AnexarEscolhendo, BotaoSincronizar, EnviarDrive, RemoverArquivo } from "./enviar-drive";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { ObservacaoAluno } from "./observacao";
import {
  PROVAS,
  formatarCPF,
  formatarData,
  formatarDataHora,
  formatarMoeda,
  formatarTelefone,
  numeroMatricula,
  somenteDigitos,
} from "@/lib/formatos";
import { colunaFixa, painel, subMenuAtivo, subMenuItem, tituloPainel } from "@/components/estilos";
import { LinhaDoTempo } from "./linha-do-tempo";
import { LembretesAluno } from "./lembretes";
import { obterPerfil } from "@/lib/auth/sessao";
import { SenhaPlataforma } from "./senha-plataforma";
import { ExcluirAluno } from "./excluir-aluno";
import { DocumentosFixos, type DocumentoFixo } from "./documentos-fixos";
import { carregarExigencias, exigenciasDoAluno } from "@/lib/exigencias";

export const metadata: Metadata = { title: "Ficha do aluno" };

const ABAS = [
  { id: "resumo", rotulo: "Resumo" },
  { id: "cursos", rotulo: "Cursos" },
  { id: "documentos", rotulo: "Documentos", curto: "Docs" },
  { id: "entrega", rotulo: "Entrega" },
  { id: "historico", rotulo: "Histórico" },
] as const;

export default function Page(props: PageProps<"/alunos/[id]">) {
  return (
    <Suspense fallback={<EsqueletoFicha />}>
      <Ficha params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

const TABELAS: Record<string, string> = {
  alunos: "dados do aluno",
  matriculas: "matrícula",
  documentos: "documento",
  fotos_entrega: "arquivo da entrega do certificado",
};
const IGNORAR = new Set(["atualizado_em", "criado_em", "id", "aluno_id"]);

function camposAlterados(antes: unknown, depois: unknown): string[] {
  if (!antes || !depois || typeof antes !== "object" || typeof depois !== "object") return [];
  const a = antes as Record<string, unknown>;
  const d = depois as Record<string, unknown>;
  return Object.keys(d).filter((k) => !IGNORAR.has(k) && JSON.stringify(a[k]) !== JSON.stringify(d[k]));
}

function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

async function Ficha({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const { novo, aba: abaPedida } = await searchParams;
  const aba = ABAS.find((a) => a.id === abaPedida)?.id ?? "resumo";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: aluno }, { data: matriculas }, { data: tipos }, { data: documentos }, exigencias, { data: historico }, { data: perfis }, { data: fotos }, { data: pagamentos }, { data: lembretes }, perfil, { data: indicados }] =
    await Promise.all([
      supabase.from("alunos").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("matriculas")
        .select(
          "*, curso:cursos(nome, modalidade), habilitacao:habilitacoes(nome), polo:polos(nome), instituicao:instituicoes_certificadoras(nome), vendedor:vendedores(nome)",
        )
        .eq("aluno_id", id)
        .order("data_inicio"),
      supabase.from("tipos_documento").select("id, nome, papel").order("nome"),
      supabase.from("documentos").select("id, tipo_id, status, drive_file_id, enviado_em").eq("aluno_id", id),
      carregarExigencias(supabase),
      supabase
        .from("historico")
        .select("id, usuario_id, tabela, acao, antes, depois, criado_em")
        .eq("aluno_id", id)
        .order("criado_em", { ascending: false })
        .limit(30),
      supabase.from("perfis").select("id, nome"),
      supabase.from("fotos_entrega").select("id, drive_file_id, nome_arquivo, enviado_em, tipo").eq("aluno_id", id).order("enviado_em"),
      supabase.from("pagamentos").select("id, forma, valor, parcelas, primeiro_vencimento, cobranca").eq("aluno_id", id).order("criado_em"),
      supabase
        .from("lembretes")
        .select("id, texto, data, criado_por, autor:perfis!lembretes_criado_por_fkey(nome)")
        .eq("aluno_id", id)
        .is("feito_em", null)
        .order("data"),
      obterPerfil(),
      supabase.from("alunos").select("id").eq("indicado_por_id", id),
    ]);

  if (!aluno) notFound();
  const { data: indicadoPor } = aluno.indicado_por_id
    ? await supabase.from("alunos").select("id, nome").eq("id", aluno.indicado_por_id).maybeSingle()
    : { data: null };
  const nIndicou = indicados?.length ?? 0;
  const linkIndicou = (classe: string) => (
    <Link href={`/indicacoes#${aluno.id}`} className={classe}>
      {nIndicou} {nIndicou === 1 ? "aluno" : "alunos"}
    </Link>
  );
  const linkIndicadoPor = (classe: string) =>
    indicadoPor && (
      <Link href={`/alunos/${indicadoPor.id}`} className={classe}>
        {indicadoPor.nome}
      </Link>
    );

  const nomes = new Map((perfis ?? []).map((p) => [p.id, p.nome]));
  const entregues = new Map((documentos ?? []).filter((d) => d.status !== "pendente").map((d) => [d.tipo_id, d]));
  // Vários arquivos por documento (ex.: frente e verso), do mais antigo para o mais novo.
  const arquivosDoTipo = new Map<string, NonNullable<typeof documentos>>();
  for (const d of [...(documentos ?? [])].sort((a, b) => (a.enviado_em ?? "").localeCompare(b.enviado_em ?? ""))) {
    if (d.status === "pendente" || !d.drive_file_id) continue;
    arquivosDoTipo.set(d.tipo_id, [...(arquivosDoTipo.get(d.tipo_id) ?? []), d]);
  }
  const nomeTipo = new Map((tipos ?? []).map((t) => [t.id, t.nome]));
  // Exigidos pelos cursos do aluno; depois os entregues; o resto fica recolhido.
  const exigidos = exigenciasDoAluno(exigencias, matriculas ?? [], new Set(entregues.keys()));
  const pendentes = exigidos.filter((e) => !e.cumpridaPor);
  const docsEntregues = (tipos ?? []).filter((t) => entregues.has(t.id));
  const docsOutros = (tipos ?? []).filter((t) => !entregues.has(t.id));
  // Exigência cumprida não se repete: aparece só nos entregues, como "Conta para ..." quando o nome é outro.
  const cumpreExigencias = new Map<string, string[]>();
  for (const e of exigidos) {
    if (e.cumpridaPor) cumpreExigencias.set(e.cumpridaPor, [...(cumpreExigencias.get(e.cumpridaPor) ?? []), e.nome]);
  }
  const drivePronto = driveConfigurado();
  const fixos: DocumentoFixo[] = (["contrato"] as const).flatMap((papel) => {
    const t = (tipos ?? []).find((x) => x.papel === papel);
    return t ? [{ tipoId: t.id, papel, entregue: entregues.has(t.id) }] : [];
  });
  const whatsapp = aluno.telefone ? `https://api.whatsapp.com/send?phone=55${somenteDigitos(aluno.telefone)}` : null;
  const total = (matriculas ?? []).reduce((s, m) => s + (m.preco ?? 0), 0);

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Celular: cabeçalho curto no topo (no computador a coluna azul faz esse papel) */}
      <section className="flex flex-col gap-3 rounded-2xl bg-azul p-4 text-white lg:hidden">
        <div className="flex items-center gap-3">
          <span className="flex aspect-square h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white bg-white/20 font-titulo text-xl font-semibold">
            {iniciais(aluno.nome)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-titulo text-lg leading-tight font-semibold">{aluno.nome}</h1>
            <p className="text-sm text-[#d8e9f6]">Matrícula {numeroMatricula(aluno.matricula_numero)}</p>
          </div>
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Abrir conversa com ${aluno.nome} no WhatsApp`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-azul"
            >
              <Icone d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
            </a>
          )}
        </div>
        {pendentes.length > 0 && <AvisoPendentes id={id} n={pendentes.length} />}
        {fixos.length > 0 && <DocumentosFixos alunoId={aluno.id} itens={fixos} drivePronto={drivePronto} />}
      </section>

      <nav aria-label="Seções da ficha" className={`grid grid-cols-5 gap-1 rounded-2xl bg-white p-1.5 lg:flex lg:p-3 ${colunaFixa} lg:w-56 lg:shrink-0 lg:flex-col`}>
        <Link href="/alunos" className={`${subMenuItem} shrink-0 font-semibold text-azul max-lg:hidden`}>
          ← Todos os alunos
        </Link>
        {ABAS.map((a) => (
          <Link
            key={a.id}
            href={a.id === "resumo" ? `/alunos/${id}` : `/alunos/${id}?aba=${a.id}`}
            scroll={false}
            data-tour={`aba-${a.id}`}
            aria-current={aba === a.id ? "page" : undefined}
            className={`${subMenuItem} relative shrink-0 gap-2 max-lg:justify-center max-lg:px-1 max-lg:text-[13px] ${aba === a.id ? subMenuAtivo : ""}`}
          >
            {"curto" in a ? (
              <>
                <span className="lg:hidden">{a.curto}</span>
                <span className="max-lg:hidden">{a.rotulo}</span>
              </>
            ) : (
              a.rotulo
            )}
            {a.id === "documentos" && pendentes.length > 0 && (
              <span className="rounded-full bg-alerta-claro px-2 text-sm font-bold text-alerta max-lg:absolute max-lg:-top-1 max-lg:-right-0.5 max-lg:px-1.5 max-lg:text-[11px]">{pendentes.length}</span>
            )}
          </Link>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {novo && (
          <p role="status" className="rounded-xl bg-sucesso-claro p-3 font-semibold text-sucesso">
            Cadastro salvo. Agora é só anexar os documentos.
          </p>
        )}

        {aba === "resumo" && (
          <>
          <section id="andamento" className={`${painel} flex scroll-mt-20 flex-col gap-6`}>
            <h2 className={tituloPainel}>Andamento</h2>
            {(matriculas ?? []).map((m) => (
              <LinhaDoTempo key={m.id} m={m} curso={nomeDoCurso(m)} aluno={aluno.nome} />
            ))}
          </section>
            <section className={`${painel} flex flex-wrap justify-around gap-4`} aria-label="Ações">
            <Acao href={`/alunos/${id}/editar`} interno cor="bg-alerta-claro text-alerta" rotulo="Editar informações" icone="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
            <Acao href={`/alunos/${id}/editar?parte=situacao`} interno cor="bg-[#f0eaf8] text-[#5b2a8c]" rotulo="Atualizar situação" icone="M4 12h4l3-8 4 16 3-8h2" />
            <Acao href={whatsapp} cor="" rotulo="WhatsApp" icone="" imagem={<IconeWhatsApp className="h-13 w-13" />} />
            <Acao
              href={aluno.drive_folder_id ? `https://drive.google.com/drive/folders/${aluno.drive_folder_id}` : null}
              cor="bg-azul-claro text-azul"
              rotulo="Pasta no Drive"
              aviso={drivePronto ? (aluno.pasta_status === "erro" ? "Erro ao criar a pasta" : "Pasta ainda não criada") : "Drive não configurado"}
              icone="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
            />
            <Acao href={`/alunos/${id}/imprimir`} interno cor="bg-[#eceefb] text-marinho" rotulo="Imprimir / PDF" icone="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 14h8M8 18h5" />
          </section>
            <section id="observacoes" className={`${painel} flex scroll-mt-20 flex-col gap-3`}>
            <h2 className={tituloPainel}>Observações</h2>
            <ObservacaoAluno alunoId={aluno.id} inicial={aluno.observacao ?? ""} />
          </section>
            <section id="lembretes" className={`${painel} flex flex-col gap-3`}>
              <h2 className={tituloPainel}>Lembretes</h2>
              <LembretesAluno
                alunoId={aluno.id}
                lembretes={(lembretes ?? []).map((l) => ({
                  id: l.id,
                  texto: l.texto,
                  data: l.data,
                  autor: (l.autor?.nome ?? "—").split(" ")[0],
                  meu: l.criado_por === perfil.id,
                }))}
              />
            </section>
            <section className={`${painel} flex flex-col gap-2.5 lg:hidden`}>
            <h2 className={tituloPainel}>Dados pessoais</h2>
            <Linha rotulo="CPF" valor={formatarCPF(aluno.cpf)} />
            <Linha rotulo="WhatsApp" valor={formatarTelefone(aluno.telefone)} />
            <Linha rotulo="Nascimento" valor={formatarData(aluno.nascimento)} />
            <Linha rotulo="Cidade" valor={aluno.cidade ? `${aluno.cidade}/${aluno.uf ?? ""} · ${aluno.bairro ?? ""}` : null} />
            {aluno.cep && <Linha rotulo="CEP" valor={`${aluno.cep.slice(0, 5)}-${aluno.cep.slice(5)}`} />}
            {aluno.email && <Linha rotulo="E-mail" valor={aluno.email} />}
            {indicadoPor && (
              <div className="flex flex-wrap justify-between gap-x-3">
                <span className="text-suave">Indicado por</span>
                {linkIndicadoPor("text-right font-bold text-azul hover:underline")}
              </div>
            )}
            {nIndicou > 0 && (
              <div className="flex flex-wrap justify-between gap-x-3">
                <span className="text-suave">Indicou</span>
                {linkIndicou("text-right font-bold text-azul hover:underline")}
              </div>
            )}
          </section>
            </>
        )}

        {aba === "cursos" && (
          <>
          <section id="cursos" className={`grid scroll-mt-20 gap-5 ${(matriculas ?? []).length > 1 ? "xl:grid-cols-2" : ""}`}>
            {(matriculas ?? []).map((m) => (
              <div key={m.id} className={`${painel} flex flex-col gap-2.5`}>
                <h2 className={tituloPainel}>
                  {nomeDoCurso(m)} <span className="font-normal text-suave">· {m.curso?.modalidade}</span>
                </h2>
                <Linha rotulo="Polo" valor={m.polo?.nome} />
                <Linha rotulo="Intermediadora" valor={m.instituicao?.nome} />
                <Linha rotulo="Certificadora" valor={m.instituicao_certificadora} />
                <Linha rotulo="Vendedor" valor={m.vendedor?.nome} />
                <Linha rotulo="Provas" valor={m.provas ? PROVAS[m.provas] : null} />
                <Linha rotulo="Precisa de nivelamento" valor={m.nivelamento ? "Sim" : "Não"} />
                <Linha rotulo="Contrato" valor={formatarData(m.data_inicio)} />
                {m.prova_unica ? (
                  <>
                    <Linha rotulo="Modalidade" valor="Somente prova única" />
                    <Linha rotulo="Data da prova" valor={m.data_prova ? formatarData(m.data_prova) : "Pendente"} />
                  </>
                ) : (
                  <>
                    <Linha rotulo="Prazo mínimo" valor={formatarData(m.prazo_min_conclusao)} />
                    <Linha rotulo="Prazo máximo" valor={formatarData(m.prazo_max_conclusao)} />
                    <Linha rotulo="Acesso à plataforma" valor={m.periodo_plataforma_meses === 0 ? "Sem acesso" : m.periodo_plataforma_meses ? `${m.periodo_plataforma_meses} meses` : null} />
                  </>
                )}
                {(m.plataforma_email || m.plataforma_senha_cifrada) && (
                  <div className="mt-2 flex flex-col gap-2 rounded-xl bg-fundo p-3">
                    <b className="text-sm">Login na plataforma</b>
                    <Linha rotulo="E-mail" valor={m.plataforma_email} />
                    {m.plataforma_senha_cifrada && (
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="text-suave">Senha</span>
                        <SenhaPlataforma matriculaId={m.id} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>
            <section id="financeiro" className={`${painel} flex scroll-mt-20 flex-col gap-2.5`}>
            <h2 className={tituloPainel}>Financeiro</h2>
            {(matriculas ?? []).map((m) => (
              <Linha key={m.id} rotulo={nomeDoCurso(m)} valor={formatarMoeda(m.preco)} />
            ))}
            <Linha rotulo="Total" valor={formatarMoeda(total)} forte />
            <h3 className="mt-2 font-semibold text-suave">{(pagamentos ?? []).length > 1 ? "Pagamentos" : "Pagamento"}</h3>
            {(pagamentos ?? []).length === 0 && <p className="text-suave">Forma de pagamento não informada.</p>}
            {(pagamentos ?? []).map((p) => (
              <div key={p.id} className="flex flex-col gap-0.5">
                <p className="font-semibold">{descreverPagamento(p)}</p>
                {p.forma === "boleto" && (p.primeiro_vencimento || p.cobranca) && (
                  <p className="text-sm text-suave">
                    {p.primeiro_vencimento && `1º vencimento ${formatarData(p.primeiro_vencimento)}`}
                    {p.primeiro_vencimento && p.cobranca && " · "}
                    {p.cobranca && `Cobrança: ${p.cobranca}`}
                  </p>
                )}
              </div>
            ))}
            {aluno.pagamento_observacao && <Linha rotulo="Observações" valor={aluno.pagamento_observacao} />}
          </section>
            </>
        )}

        {aba === "documentos" && (
          <section id="documentos" className={`${painel} flex scroll-mt-20 flex-col gap-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={tituloPainel}>Documentos</h2>
              {pendentes.length > 0 && <span className="font-semibold text-alerta">{pendentes.length} pendente{pendentes.length > 1 ? "s" : ""}</span>}
            </div>
            {!drivePronto ? (
              <p className="rounded-xl bg-alerta-claro p-3 text-sm text-alerta">
                O Google Drive não está configurado neste servidor; anexar arquivos fica indisponível.
              </p>
            ) : !aluno.drive_folder_id || aluno.pasta_status === "erro" ? (
              <div className="flex flex-col gap-1 rounded-xl bg-alerta-claro p-3 text-sm text-alerta">
                <span>
                  {aluno.pasta_status === "erro"
                    ? "Não foi possível criar a pasta do aluno no Drive."
                    : "A pasta do aluno no Drive ainda não foi criada."}{" "}
                  Ela também é criada sozinha no primeiro anexo.
                </span>
                <BotaoSincronizar alunoId={aluno.id} rotulo="Criar pasta e ficha.pdf agora" />
              </div>
            ) : (
              <div className="-ml-2 flex flex-wrap items-start gap-1 text-sm">
                <Dica texto="Abrir pasta no Drive" lado="esquerda">
                  <a
                    href={`https://drive.google.com/drive/folders/${aluno.drive_folder_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Abrir pasta no Drive"
                    className={botaoIconeLista}
                  >
                    <IconeDrive />
                  </a>
                </Dica>
                {aluno.ficha_drive_id && (
                  <Dica texto="Ver ficha.pdf" lado="esquerda">
                    <a
                      href={`https://drive.google.com/file/d/${aluno.ficha_drive_id}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Ver ficha.pdf"
                      className={botaoIconeLista}
                    >
                      <Icone d={ICONES.pdf} />
                    </a>
                  </Dica>
                )}
                <BotaoSincronizar alunoId={aluno.id} rotulo={aluno.ficha_drive_id ? "Atualizar ficha.pdf" : "Gerar ficha.pdf"} icone />
              </div>
            )}
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-bold uppercase tracking-wide text-suave">
                {pendentes.length > 0 ? `Faltam para os cursos (${pendentes.length})` : "Exigidos para os cursos"}
              </h3>
              <ul className="flex flex-col divide-y divide-[#eef1f6]">
                {exigidos.length > 0 && pendentes.length === 0 && (
                  <li className="flex items-center gap-1.5 py-2.5 font-semibold text-sucesso">
                    <Icone d={ICONES.certo} />
                    Todos os documentos exigidos foram entregues.
                  </li>
                )}
                {pendentes.map((e) => (
                  // Celular: pendente em duas linhas (nome e "Pendente" em cima; escolha, câmera e envio embaixo).
                  <li
                    key={e.id}
                    className={`flex gap-2 py-2.5 ${e.cumpridaPor ? "items-center justify-between" : "flex-col sm:flex-row sm:items-center sm:justify-between"}`}
                  >
                    <span className="flex min-w-0 items-start justify-between gap-2 sm:flex-1">
                      <span className="min-w-0 font-semibold break-words">{e.nome}</span>
                      {!e.cumpridaPor && <span className="shrink-0 font-semibold text-alerta sm:hidden">Pendente</span>}
                    </span>
                    {e.cumpridaPor ? (
                      <span className="flex shrink-0 items-center gap-1.5 text-right font-semibold text-sucesso">
                        <Icone d={ICONES.certo} />
                        {nomeTipo.get(e.cumpridaPor)}
                      </span>
                    ) : (
                      <span className="flex shrink-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
                        <span className="hidden font-semibold text-alerta sm:inline">Pendente</span>
                        {drivePronto &&
                          (e.tipos.length > 1 ? (
                            <AnexarEscolhendo alunoId={aluno.id} tipos={e.tipos.map((t) => ({ id: t, nome: nomeTipo.get(t) ?? "Documento" }))} />
                          ) : (
                            <EnviarDrive alunoId={aluno.id} destino="documento" tipoId={e.tipos[0]} rotulo={`Enviar ${e.nome}`} nome={nomeTipo.get(e.tipos[0]) ?? e.nome} varios icone />
                          ))}
                      </span>
                    )}
                  </li>
                ))}
                {exigidos.length === 0 && (
                  <li className="py-2 text-suave">
                    Nenhum documento exigido para os cursos deste aluno.{" "}
                    <Link href="/configuracoes" className="font-semibold text-azul hover:underline">
                      Definir em Configurações
                    </Link>
                  </li>
                )}
              </ul>
            </div>
            {docsEntregues.length > 0 && (
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-bold uppercase tracking-wide text-suave">Entregues ({docsEntregues.length})</h3>
                <ul className="flex flex-col divide-y divide-[#eef1f6]">
                  {docsEntregues.map((t) => {
                    const doc = entregues.get(t.id)!;
                    const arquivos = arquivosDoTipo.get(t.id) ?? [];
                    return (
                      // Só o certinho fica à vista; ver, apagar e enviar mais um aparecem ao passar o mouse (no celular, ao tocar na linha).
                      <li key={t.id} tabIndex={0} className="group flex items-center justify-between gap-2 rounded-lg py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-azul/40">
                        <span className="flex min-w-0 flex-1 flex-col">
                          {t.nome}
                          {(() => {
                            const outras = (cumpreExigencias.get(t.id) ?? []).filter((n) => n !== t.nome);
                            return outras.length > 0 && <span className="text-sm text-suave">Conta para: {outras.join(", ")}</span>;
                          })()}
                        </span>
                        <span className="flex max-w-[65%] shrink-0 flex-wrap items-center justify-end gap-x-1 gap-y-1">
                          <span className="flex flex-wrap items-center justify-end gap-x-1 gap-y-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                            {arquivos.map((a, i) => (
                              <span key={a.id} className={`inline-flex items-center ${arquivos.length > 1 ? "rounded-full bg-fundo" : ""}`}>
                                <Dica texto={arquivos.length > 1 ? `Ver arquivo ${i + 1}` : "Ver arquivo"}>
                                  <a
                                    href={`https://drive.google.com/file/d/${a.drive_file_id}/view`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Ver ${t.nome}${arquivos.length > 1 ? ` (arquivo ${i + 1})` : ""}`}
                                    className={botaoIconeLista}
                                  >
                                    <Icone d={ICONES.olho} />
                                  </a>
                                </Dica>
                                <RemoverArquivo
                                  alunoId={aluno.id}
                                  origem="documento"
                                  id={a.id}
                                  nome={arquivos.length > 1 ? `${t.nome} (arquivo ${i + 1})` : t.nome}
                                />
                              </span>
                            ))}
                            {drivePronto && <EnviarDrive alunoId={aluno.id} destino="documento" tipoId={t.id} rotulo="Enviar mais um arquivo" nome={t.nome} varios icone />}
                          </span>
                          <Dica texto={doc.enviado_em ? `Entregue em ${formatarData(doc.enviado_em)}` : "Entregue"}>
                            <span tabIndex={0} aria-label={doc.enviado_em ? `Entregue em ${formatarData(doc.enviado_em)}` : "Entregue"} className="flex h-9 w-9 items-center justify-center rounded-full text-sucesso">
                              <Icone d={ICONES.certo} />
                            </span>
                          </Dica>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {docsOutros.length > 0 && (
              <details>
                <summary className="cursor-pointer font-semibold text-azul">Outros documentos ({docsOutros.length})</summary>
                <ul className="mt-2 flex flex-col divide-y divide-[#eef1f6]">
                  {docsOutros.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 py-1.5 text-suave">
                      <span className="min-w-0 flex-1">{t.nome}</span>
                      {drivePronto && <EnviarDrive alunoId={aluno.id} destino="documento" tipoId={t.id} rotulo={`Enviar ${t.nome}`} nome={t.nome} varios icone />}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
          )}

        {aba === "entrega" && (
          <section id="entrega" className={`${painel} flex scroll-mt-20 flex-col gap-4`}>
            <h2 className={tituloPainel}>Entrega do certificado</h2>
            {!drivePronto && (
              <p className="rounded-xl bg-alerta-claro p-3 text-sm text-alerta">
                Os arquivos são guardados na pasta do aluno no Google Drive, que não está configurado neste servidor.
              </p>
            )}
            {(
              [
                { tipo: "foto", titulo: "Fotos com o certificado", botao: "Enviar fotos" },
                { tipo: "certificado", titulo: "Certificado", botao: "Enviar certificado" },
                { tipo: "termo", titulo: "Termo de autorização de imagem", botao: "Enviar termo" },
              ] as const
            ).map((g) => {
              const lista = (fotos ?? []).filter((f) => f.tipo === g.tipo);
              return (
                <div key={g.tipo} className="flex flex-col gap-2 border-t border-[#eef1f6] pt-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold">
                      {g.titulo} {lista.length > 0 && <span className="font-normal text-suave">({lista.length})</span>}
                    </h3>
                    {drivePronto && <EnviarDrive alunoId={aluno.id} destino={g.tipo} rotulo={g.botao} varios icone />}
                  </div>
                  {lista.length === 0 ? (
                    // Só avisa quando importa: fotos sem o termo não podem ir para as redes.
                    g.tipo === "termo" &&
                    (fotos ?? []).some((f) => f.tipo === "foto") && (
                      <p className="text-sm font-semibold text-alerta">Sem termo: não divulgar as fotos nas redes sociais.</p>
                    )
                  ) : (
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {lista.map((f) => (
                        <li key={f.id} className="relative">
                          <a
                            href={`https://drive.google.com/file/d/${f.drive_file_id}/view`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex h-full flex-col gap-1 rounded-xl bg-fundo p-3 pr-11 hover:bg-azul-claro"
                          >
                            <span className="truncate font-semibold">{f.nome_arquivo}</span>
                            <span className="text-sm text-suave">{formatarData(f.enviado_em)}</span>
                          </a>
                          <span className="absolute top-1 right-1">
                            <RemoverArquivo alunoId={aluno.id} origem="entrega" id={f.id} nome={f.nome_arquivo} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
          )}

        {aba === "historico" && (
          <>
          <section id="historico" className={`${painel} flex flex-col gap-2`}>
            <h2 className={tituloPainel}>Registro de alterações</h2>
            <ol className="flex flex-col divide-y divide-[#eef1f6] text-[15px]">
              {(historico ?? []).map((h) => {
                const campos = h.acao === "UPDATE" ? camposAlterados(h.antes, h.depois) : [];
                return (
                  <li key={h.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5">
                    <span>
                      <b>{h.usuario_id ? (nomes.get(h.usuario_id) ?? "Usuário removido") : "Sistema"}</b>{" "}
                      {h.acao === "INSERT" ? "cadastrou" : "alterou"} {TABELAS[h.tabela] ?? h.tabela}
                      {campos.length > 0 && <span className="text-suave"> ({campos.join(", ")})</span>}
                    </span>
                    <span className="text-sm text-suave">{formatarDataHora(h.criado_em)}</span>
                  </li>
                );
              })}
            </ol>
          </section>
            <ExcluirAluno alunoId={aluno.id} nome={aluno.nome} />
            </>
        )}
      </div>

      <aside className={`flex flex-col items-center gap-3 rounded-2xl bg-azul p-6 text-center text-white max-lg:hidden ${colunaFixa} lg:w-72 lg:shrink-0`}>
        <span className="flex aspect-square h-24 w-24 shrink-0 items-center justify-center rounded-full border-[3px] border-white bg-white/20 font-titulo text-3xl font-semibold">
          {iniciais(aluno.nome)}
        </span>
        <div>
          <h1 className="font-titulo text-xl font-semibold">{aluno.nome}</h1>
          <p className="text-[#d8e9f6]">Matrícula {numeroMatricula(aluno.matricula_numero)}</p>
        </div>
        {pendentes.length > 0 && <AvisoPendentes id={id} n={pendentes.length} />}
        {fixos.length > 0 && <DocumentosFixos alunoId={aluno.id} itens={fixos} drivePronto={drivePronto} />}
        <dl className="mt-1 flex w-full flex-col gap-2 text-left">
          <Dado rotulo="CPF" valor={formatarCPF(aluno.cpf)} />
          <Dado
            rotulo="WhatsApp"
            valor={formatarTelefone(aluno.telefone)}
            acao={
              whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir conversa com ${aluno.nome} no WhatsApp`}
                  title="Abrir conversa no WhatsApp"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-azul transition-transform hover:scale-110"
                >
                  <Icone d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
                </a>
              )
            }
          />
          <Dado rotulo="Nascimento" valor={formatarData(aluno.nascimento)} />
          <Dado rotulo="Cidade" valor={aluno.cidade ? `${aluno.cidade}/${aluno.uf ?? ""} · ${aluno.bairro ?? ""}` : "—"} />
          {aluno.cep && <Dado rotulo="CEP" valor={`${aluno.cep.slice(0, 5)}-${aluno.cep.slice(5)}`} />}
          {aluno.email && <Dado rotulo="E-mail" valor={aluno.email} />}
          {indicadoPor && (
            <div className="rounded-xl bg-white/15 px-3 py-2.5">
              <dt className="text-sm text-[#d8e9f6]">Indicado por</dt>
              <dd className="font-semibold break-words">{linkIndicadoPor("hover:underline")}</dd>
            </div>
          )}
          {nIndicou > 0 && (
            <div className="rounded-xl bg-white/15 px-3 py-2.5">
              <dt className="text-sm text-[#d8e9f6]">Indicou</dt>
              <dd className="font-semibold">{linkIndicou("hover:underline")}</dd>
            </div>
          )}
        </dl>
      </aside>
    </div>
  );
}

function AvisoPendentes({ id, n }: { id: string; n: number }) {
  return (
    <Link
      href={`/alunos/${id}?aba=documentos`}
      scroll={false}
      className="flex items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/25"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-[#ffd479]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      </svg>
      {n} documento{n > 1 ? "s" : ""} pendente{n > 1 ? "s" : ""}
    </Link>
  );
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string | null | undefined; forte?: boolean }) {
  return (
    <div className={`flex flex-wrap justify-between gap-x-3 ${forte ? "border-t border-[#eef1f6] pt-2.5 text-lg" : ""}`}>
      <span className="text-suave">{rotulo}</span>
      <b className="text-right">{valor || "—"}</b>
    </div>
  );
}

function Dado({ rotulo, valor, acao }: { rotulo: string; valor: string; acao?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <dt className="text-sm text-[#d8e9f6]">{rotulo}</dt>
        <dd className="font-semibold break-words">{valor}</dd>
      </div>
      {acao}
    </div>
  );
}

function Acao({ href, cor, rotulo, icone, aviso, interno, imagem }: { href: string | null; cor: string; rotulo: string; icone: string; aviso?: string; interno?: boolean; imagem?: React.ReactNode }) {
  const conteudo = (
    <>
      {imagem ?? <span className={`flex h-13 w-13 items-center justify-center rounded-full ${cor}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d={icone} />
        </svg>
      </span>}
      <span className="font-semibold">{rotulo}</span>
      {!href && aviso && <span className="text-xs text-suave">{aviso}</span>}
    </>
  );
  const classe = "flex w-28 flex-col items-center gap-1.5 text-center text-sm";
  if (href && interno) {
    return (
      <Link href={href} className={`${classe} hover:text-azul`}>
        {conteudo}
      </Link>
    );
  }
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${classe} hover:text-azul`}>
      {conteudo}
    </a>
  ) : (
    <span className={`${classe} opacity-70`}>{conteudo}</span>
  );
}
