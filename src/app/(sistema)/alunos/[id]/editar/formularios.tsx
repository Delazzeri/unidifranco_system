"use client";

import { useAvisoAoSalvar } from "@/components/avisos-tela";
import { CampoComoConheceu, type Origem } from "@/components/campo-como-conheceu";
import { CampoData } from "@/components/campo-data";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { startTransition, useActionState, useState } from "react";
import { salvarAluno, salvarMatricula, salvarPagamentos, type EstadoEdicao } from "./actions";
import { revelarSenha } from "../actions";
import { PedirSenhaAcesso } from "@/components/pedir-senha-acesso";
import { EditorPagamentos, type LinhaPagamento } from "@/components/editor-pagamentos";
import { AvisoCpf } from "@/components/aviso-cpf";
import { CampoCidade } from "@/components/campo-cidade";
import { CampoSenha, propsSemSalvar } from "@/components/campo-senha";
import { PreviaRepasse } from "@/components/previa-repasse";
import type { ValorRepasse } from "@/lib/repasse";
import { DataProva, EscolhaModalidade, useModalidade, type InstituicaoModalidade } from "@/components/modalidade";
import { CampoLiberacao, CampoMeses, CamposPrazos, usePrazosPlataforma } from "@/components/prazos-plataforma";
import { PROVAS, STATUS_MATRICULA, formatarCPF, formatarNome, formatarTelefone, hojeISO } from "@/lib/formatos";
import { botaoPrimario, campo, painel, rotulo, tituloPainel } from "@/components/estilos";
import type { Database } from "@/lib/supabase/database.types";

type Aluno = Database["public"]["Tables"]["alunos"]["Row"];
type Matricula = Database["public"]["Tables"]["matriculas"]["Row"] & { curso: { nome: string } | null };
type Opcao = { id: string; nome: string; ativo: boolean };

const inicial: EstadoEdicao = { erro: null };

// Envio manual: com action direto o React limparia os campos quando volta erro.
function enviar(acao: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.reportValidity()) return;
    const dados = new FormData(e.currentTarget);
    startTransition(() => acao(dados));
  };
}

function Retorno({ estado, salvando }: { estado: EstadoEdicao; salvando: boolean }) {
  useAvisoAoSalvar(estado, estado.ok, "Alterações salvas");
  if (salvando) return null;
  if (estado.erro) return <p role="alert" className="rounded-lg bg-perigo-claro p-2.5 font-semibold text-perigo">{estado.erro}</p>;
  return null;
}

export function FormAluno({ aluno, origens }: { aluno: Aluno; origens: Origem[] }) {
  const [estado, acao, salvando] = useActionState(salvarAluno, inicial);
  const [cpf, setCpf] = useState(formatarCPF(aluno.cpf));
  return (
    <form onSubmit={enviar(acao)} className={`${painel} flex flex-col gap-4`}>
      <input type="hidden" name="aluno_id" value={aluno.id} />
      <h2 className={tituloPainel}>Dados do aluno</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${rotulo} sm:col-span-2`}>
          Nome completo *
          <input
            name="nome"
            required
            minLength={3}
            maxLength={150}
            defaultValue={aluno.nome}
            onBlur={(e) => (e.currentTarget.value = formatarNome(e.currentTarget.value))}
            className={campo}
          />
        </label>
        <label className={rotulo}>
          CPF *
          <input name="cpf" required inputMode="numeric" value={cpf} onChange={(e) => setCpf(e.target.value)} className={campo} />
          {cpf !== formatarCPF(aluno.cpf) && <AvisoCpf cpf={cpf} ignorarId={aluno.id} />}
        </label>
        <label className={rotulo}>
          Data de nascimento *
          <CampoData name="nascimento" required defaultValue={aluno.nascimento} className={campo} />
        </label>
        <label className={rotulo}>
          <span className="inline-flex items-center gap-1.5"><IconeWhatsApp className="h-4 w-4" /> WhatsApp *</span>
          <input name="telefone" required inputMode="tel" defaultValue={aluno.telefone ? formatarTelefone(aluno.telefone) : ""} className={campo} />
        </label>
        <label className={rotulo}>
          E-mail
          <input name="email" type="email" maxLength={150} defaultValue={aluno.email ?? ""} className={campo} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-[140px_110px_1fr_1fr]">
        <label className={rotulo}>
          CEP
          <input
            name="cep"
            inputMode="numeric"
            pattern="\d{5}-?\d{3}"
            title="8 números"
            defaultValue={aluno.cep ? `${aluno.cep.slice(0, 5)}-${aluno.cep.slice(5)}` : ""}
            className={campo}
          />
        </label>
        <CampoCidade ufInicial={aluno.uf ?? "RS"} cidadeInicial={aluno.cidade ?? ""} />
        <label className={rotulo}>
          Bairro *
          <input name="bairro" required maxLength={100} defaultValue={aluno.bairro ?? ""} className={campo} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={rotulo}>
          Gênero *
          <select name="genero" required defaultValue={aluno.genero ?? ""} className={campo}>
            <option value="" disabled>
              Escolha
            </option>
            <option>Feminino</option>
            <option>Masculino</option>
            <option>Outro</option>
          </select>
        </label>
        <CampoComoConheceu
          origens={origens}
          inicial={{ origemId: aluno.origem_id, detalheId: aluno.origem_detalhe_id, indicacao: aluno.origem_indicacao, indicadoPorId: aluno.indicado_por_id }}
          alunoId={aluno.id}
          classeRotulo={rotulo}
          classeCampo={campo}
        />
        <label className={rotulo}>
          Interesse em outro curso
          <input name="interesse_outro_curso" maxLength={150} defaultValue={aluno.interesse_outro_curso ?? ""} className={campo} />
        </label>
      </div>
      <Retorno estado={estado} salvando={salvando} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-end`}>
        {salvando ? "Salvando…" : "Salvar dados do aluno"}
      </button>
    </form>
  );
}

function Selecao({ nome, rotuloTexto, valor, opcoes, vazio }: { nome: string; rotuloTexto: string; valor: string | null; opcoes: Opcao[]; vazio: string }) {
  // Mantém visível uma opção desativada se for a que já está salva.
  const visiveis = opcoes.filter((o) => o.ativo || o.id === valor);
  return (
    <label className={rotulo}>
      {rotuloTexto}
      <select name={nome} defaultValue={valor ?? ""} className={campo}>
        <option value="">{vazio}</option>
        {visiveis.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
            {o.ativo ? "" : " (desativado)"}
          </option>
        ))}
      </select>
    </label>
  );
}

// A ficha abre a edição em duas partes: "dados" (curso, polo, valor, plataforma...) e "situacao" (datas das etapas e
// instituição certificadora). A outra parte fica escondida no mesmo formulário, para o salvar mandar tudo como está.
export function FormMatricula({
  matricula: m,
  habilitacoes,
  polos,
  instituicoes,
  vendedores,
  parte,
  repasses,
}: {
  repasses: ValorRepasse[];
  parte: "dados" | "situacao";
  matricula: Matricula;
  habilitacoes: Opcao[];
  polos: Opcao[];
  instituicoes: (Opcao & InstituicaoModalidade)[];
  vendedores: Opcao[];
}) {
  const [estado, acao, salvando] = useActionState(salvarMatricula, inicial);
  // Prova única: sem login, plataforma, meses e prazos; só a data da prova (formato vem de "Provas").
  // Acesso à plataforma: meses vazio vem com 6; prazos acompanham a liberação (+3/+6 meses) até serem mudados à mão.
  const prazos = usePrazosPlataforma({
    meses: m.periodo_plataforma_meses == null ? null : String(m.periodo_plataforma_meses),
    liberacao: m.liberacao_login,
    min: m.prazo_min_conclusao,
    max: m.prazo_max_conclusao,
  });
  const modalidade = useModalidade(instituicoes, {
    instituicaoId: m.instituicao_id ?? "",
    modo: m.prova_unica ? "prova_unica" : m.instituicao_id ? "plataforma" : "",
  });
  const [provas, setProvas] = useState<string>(m.provas ?? "");
  const instVisiveis = instituicoes.filter((o) => o.ativo || o.id === m.instituicao_id);
  const opcoesCurso = habilitacoes.filter((h) => h.ativo || h.id === m.habilitacao_id);
  const [especial, setEspecial] = useState<"normal" | "trancado" | "abandono" | "cancelado">(
    m.status === "trancado" || m.status === "abandono" || m.status === "cancelado" ? m.status : "normal",
  );
  const hoje = hojeISO();
  const situacao = parte === "situacao";

  return (
    <form onSubmit={enviar(acao)} className={`${painel} flex flex-col gap-5`}>
      <input type="hidden" name="matricula_id" value={m.id} />
      <h2 className={tituloPainel}>{m.curso?.nome ?? "Curso"}</h2>
      {opcoesCurso.length > 0 && (
        <label className={`${rotulo} max-w-md ${situacao ? "hidden" : ""}`}>
          Qual curso? *
          <select name="habilitacao_id" required={!situacao} defaultValue={m.habilitacao_id ?? ""} className={campo}>
            <option value="" disabled>
              Escolha o curso de {m.curso?.nome}
            </option>
            {opcoesCurso.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nome}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset className={`flex flex-col gap-3 rounded-xl bg-fundo p-4 ${situacao ? "" : "hidden"}`}>
        <legend className="sr-only">Situação</legend>
        <p>
          <span className="font-bold">Situação: </span>
          {STATUS_MATRICULA[m.status].rotulo}
        </p>
        <p className="text-sm text-suave">
          A situação muda sozinha pelas datas: {modalidade.provaUnica ? "data da prova marcada → Em curso; " : "liberação do login → Em curso; "}conclusão → Retirar certificado;
          certificado retirado → Concluído. Cada data só pode ser preenchida no dia em que acontecer (nunca depois de hoje).
        </p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Trancar, marcar abandono ou cancelar a matrícula">
          {(
            [
              ["normal", "Segue as datas"],
              ["trancado", "Trancado"],
              ["abandono", "Abandono"],
              ["cancelado", "Cancelado"],
            ] as const
          ).map(([v, r]) => (
            <label
              key={v}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-semibold ${
                especial === v ? "border-marinho bg-marinho text-white" : "border-[#cfd7e4] bg-white"
              }`}
            >
              <input type="radio" name="situacao_especial" value={v} checked={especial === v} onChange={() => setEspecial(v)} className="sr-only" />
              {r}
            </label>
          ))}
        </div>
        {especial === "trancado" && (
          <p className="text-sm text-alerta">Trancado: o curso fica parado. Para voltar, escolha “Segue as datas”.</p>
        )}
        {especial === "abandono" && (
          <p className="text-sm text-alerta">Abandono: o aluno parou sem cancelar. Sai das pendências e dos prazos, mas continua nos números do Dashboard. Para voltar, escolha “Segue as datas”.</p>
        )}
        {especial === "cancelado" && (
          <p className="text-sm text-perigo">Cancelado: o aluno sai das pendências e dos prazos, mas o cadastro fica guardado. Se houver boletos abertos no Asaas, a ficha pergunta se quer cancelar.</p>
        )}
        {especial === "cancelado" && (
          <label className={`${rotulo} max-w-xs`}>
            Data do cancelamento
            <CampoData name="cancelado_em" max={hoje} defaultValue={m.cancelado_em ?? hoje} className={campo} />
            <span className="text-sm font-normal text-suave">Até 7 dias depois da data do contrato, o repasse à instituição volta. Depois, se perde.</span>
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {modalidade.provaUnica ? (
            <DataProva provas={provas} defaultValue={m.data_prova} rotulo={rotulo} campo={campo} />
          ) : (
            <CampoLiberacao p={prazos} rotulo={rotulo} campo={campo} max={hoje} />
          )}
          <label className={rotulo}>
            Conclusão
            <CampoData name="data_conclusao" max={hoje} defaultValue={m.data_conclusao ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Certificado solicitado
            <CampoData name="certificado_solicitado_em" max={hoje} defaultValue={m.certificado_solicitado_em ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Certificado chegou
            <CampoData name="certificado_chegou_em" max={hoje} defaultValue={m.certificado_chegou_em ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Certificado retirado
            <CampoData name="data_retirada_certificado" max={hoje} defaultValue={m.data_retirada_certificado ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Retirada agendada para
            <CampoData name="retirada_agendada" defaultValue={m.retirada_agendada ?? ""} className={campo} />
            <span className="text-sm font-normal text-suave">Pode ser no futuro; avisa no sino 7 dias antes.</span>
          </label>
          <label className={rotulo}>
            Instituição certificadora
            <input
              name="instituicao_certificadora"
              defaultValue={m.instituicao_certificadora ?? ""}
              maxLength={150}
              placeholder="Preencha ao entregar o certificado"
              className={campo}
            />
          </label>
        </div>
      </fieldset>

      <div className={`flex flex-col gap-5 ${situacao ? "hidden" : ""}`}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Selecao nome="polo_id" rotuloTexto="Polo" valor={m.polo_id} opcoes={polos} vazio="Não informado" />
        <label className={rotulo}>
          Instituição intermediadora
          <select name="instituicao_id" value={modalidade.instituicaoId} onChange={(e) => modalidade.mudarInstituicao(e.target.value)} className={campo}>
            <option value="">Não informada</option>
            {instVisiveis.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
                {o.ativo ? "" : " (desativado)"}
              </option>
            ))}
          </select>
          {/* Só ao trocar: o valor já gravado (com a regra de Fundamental e Médio juntos) está na ficha. */}
          {(modalidade.instituicaoId !== (m.instituicao_id ?? "") || modalidade.provaUnica !== m.prova_unica) && (
            <PreviaRepasse
              valores={repasses}
              instituicaoId={modalidade.instituicaoId}
              modo={modalidade.modo}
              cursos={[{ id: m.curso_id, nome: m.curso?.nome ?? "", quantidade: 1 }]}
            />
          )}
        </label>
        <EscolhaModalidade modos={modalidade.modos} modo={modalidade.modo} aoMudar={modalidade.setModo} rotulo={rotulo} />
        <Selecao nome="vendedor_id" rotuloTexto="Vendedor" valor={m.vendedor_id} opcoes={vendedores} vazio="Não informado" />
        <label className={rotulo}>
          Provas
          <select name="provas" value={provas} onChange={(e) => setProvas(e.target.value)} className={campo}>
            <option value="">Não informado</option>
            {Object.entries(PROVAS).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className={rotulo}>
          Data do contrato *
          <CampoData name="data_inicio" required defaultValue={m.data_inicio} className={campo} />
        </label>
        {!modalidade.provaUnica && (
          <>
            <CampoMeses p={prazos} rotulo={rotulo} campo={campo} texto="Acesso à plataforma (meses)" />
            <CamposPrazos p={prazos} rotulo={rotulo} campo={campo} textos={["Prazo mínimo", "Prazo máximo"]} />
          </>
        )}
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="nivelamento" defaultChecked={m.nivelamento} className="h-4 w-4 accent-azul" />
        Precisa fazer nivelamento
      </label>

      <div className="grid gap-4 border-t border-[#eef1f6] pt-4 sm:grid-cols-2 xl:grid-cols-3">
        <label className={rotulo}>
          Valor (R$)
          <input
            name="preco"
            inputMode="decimal"
            defaultValue={m.preco === null ? "" : m.preco.toFixed(2).replace(".", ",")}
            pattern="[0-9.]*(,[0-9]{1,2})?"
            className={campo}
          />
        </label>
      </div>

      {modalidade.provaUnica && (m.plataforma_email || m.plataforma_senha_cifrada || m.liberacao_login) && (
        <div className="flex flex-col gap-2 rounded-lg bg-alerta-claro p-2.5 text-sm text-alerta">
          <p>Ao salvar como prova única, o login, o e-mail e a senha da plataforma, os meses e os prazos desta matrícula são apagados.</p>
          {m.plataforma_senha_cifrada && (
            <label className={`${rotulo} max-w-sm text-tinta`}>
              Confirme no olho para apagar a senha salva
              <SenhaSalva matriculaId={m.id} />
            </label>
          )}
        </div>
      )}
      {!modalidade.provaUnica && (
      <div className="grid gap-4 border-t border-[#eef1f6] pt-4 sm:grid-cols-2">
        <label className={rotulo}>
          E-mail da plataforma
          <input name="plataforma_email" type="email" maxLength={150} defaultValue={m.plataforma_email ?? ""} autoComplete="off" className={campo} />
        </label>
        <div className="flex flex-col gap-1.5">
          <label className={rotulo}>
            Senha da plataforma
            {m.plataforma_senha_cifrada ? (
              <SenhaSalva matriculaId={m.id} />
            ) : (
              <CampoSenha name="plataforma_senha" maxLength={200} semSalvar className={campo} />
            )}
          </label>
        </div>
      </div>
      )}
      </div>

      <Retorno estado={estado} salvando={salvando} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-end`}>
        {salvando ? "Salvando…" : situacao ? "Salvar situação" : "Salvar matrícula"}
      </button>
    </form>
  );
}

export function FormPagamentos({
  alunoId,
  total,
  iniciais,
  observacao,
}: {
  alunoId: string;
  total: number;
  iniciais: LinhaPagamento[];
  observacao: string;
}) {
  const [estado, acao, salvando] = useActionState(salvarPagamentos, inicial);
  return (
    <form onSubmit={enviar(acao)} className={`${painel} flex flex-col gap-4`}>
      <input type="hidden" name="aluno_id" value={alunoId} />
      <EditorPagamentos total={total} iniciais={iniciais} observacao={observacao} />
      <Retorno estado={estado} salvando={salvando} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-end`}>
        {salvando ? "Salvando…" : "Salvar pagamento"}
      </button>
    </form>
  );
}

// Senha já salva: aparece como pontinhos. Para ver ou trocar, o olho (ou tocar no campo) pede a senha de acesso de
// quem está usando; o servidor confere, mostra a senha e dá a liberação que o salvar exige para trocá-la.
function SenhaSalva({ matriculaId }: { matriculaId: string }) {
  const [valor, setValor] = useState<string | null>(null);
  const [liberacao, setLiberacao] = useState<string | null>(null);
  const [ver, setVer] = useState(false);
  const [pedindo, setPedindo] = useState(false);
  const liberada = liberacao !== null;

  return (
    <span className="relative block">
      <input
        name={liberada ? "plataforma_senha" : undefined}
        {...propsSemSalvar(!ver)}
        maxLength={200}
        readOnly={!liberada}
        value={valor ?? ""}
        onChange={(e) => setValor(e.target.value)}
        onClick={() => !liberada && setPedindo(true)}
        placeholder="••••••••"
        className={`${campo} pr-12! placeholder:text-tinta ${liberada ? "" : "cursor-pointer"}`}
      />
      {liberacao && <input type="hidden" name="plataforma_liberacao" value={liberacao} />}
      <button
        type="button"
        onClick={() => (liberada ? setVer((v) => !v) : setPedindo(true))}
        aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={ver}
        className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-suave hover:bg-fundo hover:text-marinho"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          {ver ? (
            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.4 10.4 0 0 1 12 5c6 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
          ) : (
            <>
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </>
          )}
        </svg>
      </button>
      <PedirSenhaAcesso
        aberta={pedindo}
        aoFechar={() => setPedindo(false)}
        confirmar={async (senhaAcesso) => {
          const r = await revelarSenha(matriculaId, senhaAcesso);
          if (r.senha === null || !r.liberacao) return r.erro ?? "Não foi possível ler a senha.";
          setValor(r.senha);
          setLiberacao(r.liberacao);
          setVer(true);
          return null;
        }}
      />
    </span>
  );
}
