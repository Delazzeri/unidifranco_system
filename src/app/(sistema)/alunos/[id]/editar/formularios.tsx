"use client";

import { startTransition, useActionState, useState } from "react";
import { salvarAluno, salvarMatricula, salvarPagamentos, type EstadoEdicao } from "./actions";
import { EditorPagamentos, type LinhaPagamento } from "@/components/editor-pagamentos";
import { AvisoCpf } from "@/components/aviso-cpf";
import { CampoCidade } from "@/components/campo-cidade";
import { CampoSenha } from "@/components/campo-senha";
import { PROVAS, STATUS_MATRICULA, formatarCPF, formatarTelefone } from "@/lib/formatos";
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
  if (salvando) return null;
  if (estado.erro) return <p role="alert" className="rounded-lg bg-perigo-claro p-2.5 font-semibold text-perigo">{estado.erro}</p>;
  if (estado.ok) return <p role="status" className="rounded-lg bg-sucesso-claro p-2.5 font-semibold text-sucesso">Alterações salvas.</p>;
  return null;
}

export function FormAluno({ aluno, origens }: { aluno: Aluno; origens: Opcao[] }) {
  const [estado, acao, salvando] = useActionState(salvarAluno, inicial);
  const [cpf, setCpf] = useState(formatarCPF(aluno.cpf));
  return (
    <form onSubmit={enviar(acao)} className={`${painel} flex flex-col gap-4`}>
      <input type="hidden" name="aluno_id" value={aluno.id} />
      <h2 className={tituloPainel}>Dados do aluno</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${rotulo} sm:col-span-2`}>
          Nome completo *
          <input name="nome" required minLength={3} maxLength={150} defaultValue={aluno.nome} className={campo} />
        </label>
        <label className={rotulo}>
          CPF *
          <input name="cpf" required inputMode="numeric" value={cpf} onChange={(e) => setCpf(e.target.value)} className={campo} />
          {cpf !== formatarCPF(aluno.cpf) && <AvisoCpf cpf={cpf} ignorarId={aluno.id} />}
        </label>
        <label className={rotulo}>
          Data de nascimento *
          <input name="nascimento" type="date" required defaultValue={aluno.nascimento} className={campo} />
        </label>
        <label className={rotulo}>
          WhatsApp *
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
        <label className={rotulo}>
          Escolaridade
          <input name="escolaridade" maxLength={100} defaultValue={aluno.escolaridade ?? ""} className={campo} />
        </label>
        <label className={rotulo}>
          Como conheceu a escola *
          <select name="origem_id" required defaultValue={aluno.origem_id ?? ""} className={campo}>
            <option value="" disabled>
              {aluno.como_conheceu ? `Antes: ${aluno.como_conheceu} (escolha)` : "Escolha"}
            </option>
            {origens
              .filter((o) => o.ativo || o.id === aluno.origem_id)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
          </select>
        </label>
        <label className={rotulo}>
          Interesse em outro curso
          <input name="interesse_outro_curso" maxLength={150} defaultValue={aluno.interesse_outro_curso ?? ""} className={campo} />
        </label>
        <label className="flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" name="marketing" defaultChecked={!!aluno.consentimento_marketing_em} className="h-4 w-4 accent-azul" />
          Aceita receber novidades da escola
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

export function FormMatricula({
  matricula: m,
  habilitacoes,
  polos,
  instituicoes,
  vendedores,
}: {
  matricula: Matricula;
  habilitacoes: Opcao[];
  polos: Opcao[];
  instituicoes: Opcao[];
  vendedores: Opcao[];
}) {
  const [estado, acao, salvando] = useActionState(salvarMatricula, inicial);
  const opcoesCurso = habilitacoes.filter((h) => h.ativo || h.id === m.habilitacao_id);
  const [status, setStatus] = useState(m.status);
  const precisaConclusao = status === "concluido" || status === "certificado_retirado";

  return (
    <form onSubmit={enviar(acao)} className={`${painel} flex flex-col gap-5`}>
      <input type="hidden" name="matricula_id" value={m.id} />
      <h2 className={tituloPainel}>{m.curso?.nome ?? "Curso"}</h2>
      {opcoesCurso.length > 0 && (
        <label className={`${rotulo} max-w-md`}>
          Qual curso? *
          <select name="habilitacao_id" required defaultValue={m.habilitacao_id ?? ""} className={campo}>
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

      <fieldset className="flex flex-col gap-3 rounded-xl bg-fundo p-4">
        <legend className="sr-only">Situação</legend>
        <span className="font-bold">Situação</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Situação da matrícula">
          {(Object.keys(STATUS_MATRICULA) as (keyof typeof STATUS_MATRICULA)[]).map((s) => (
            <label
              key={s}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-semibold ${
                status === s ? "border-marinho bg-marinho text-white" : "border-[#cfd7e4] bg-white"
              }`}
            >
              <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} className="sr-only" />
              {STATUS_MATRICULA[s].rotulo}
            </label>
          ))}
        </div>
        {status === "cancelado" && (
          <p className="text-sm text-perigo">Cancelado: o aluno sai das pendências e dos prazos, mas o cadastro fica guardado.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className={rotulo}>
            Conclusão {precisaConclusao && "*"}
            <input name="data_conclusao" type="date" required={precisaConclusao} defaultValue={m.data_conclusao ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Certificado solicitado
            <input name="certificado_solicitado_em" type="date" defaultValue={m.certificado_solicitado_em ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Certificado chegou
            <input name="certificado_chegou_em" type="date" defaultValue={m.certificado_chegou_em ?? ""} className={campo} />
          </label>
          <label className={rotulo}>
            Certificado retirado {status === "certificado_retirado" && "*"}
            <input
              name="data_retirada_certificado"
              type="date"
              required={status === "certificado_retirado"}
              disabled={status !== "certificado_retirado"}
              defaultValue={m.data_retirada_certificado ?? ""}
              className={campo}
            />
          </label>
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Selecao nome="polo_id" rotuloTexto="Polo" valor={m.polo_id} opcoes={polos} vazio="Não informado" />
        <Selecao nome="instituicao_id" rotuloTexto="Instituição mediadora" valor={m.instituicao_id} opcoes={instituicoes} vazio="Não informada" />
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
        <Selecao nome="vendedor_id" rotuloTexto="Vendedor" valor={m.vendedor_id} opcoes={vendedores} vazio="Não informado" />
        <label className={rotulo}>
          Provas
          <select name="provas" defaultValue={m.provas ?? ""} className={campo}>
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
          <input name="data_inicio" type="date" required defaultValue={m.data_inicio} className={campo} />
        </label>
        <label className={rotulo}>
          Acesso à plataforma (meses)
          <input name="periodo_plataforma_meses" type="number" min={1} max={120} defaultValue={m.periodo_plataforma_meses ?? ""} className={campo} />
        </label>
        <label className={rotulo}>
          Liberação do login
          <input name="liberacao_login" type="date" defaultValue={m.liberacao_login ?? ""} className={campo} />
        </label>
        <label className={rotulo}>
          Prazo mínimo
          <input name="prazo_min_conclusao" type="date" defaultValue={m.prazo_min_conclusao ?? ""} className={campo} />
        </label>
        <label className={rotulo}>
          Prazo máximo
          <input name="prazo_max_conclusao" type="date" defaultValue={m.prazo_max_conclusao ?? ""} className={campo} />
        </label>
      </div>
      <label className="flex items-center gap-2">
        <input type="checkbox" name="nivelamento" defaultChecked={m.nivelamento} className="h-4 w-4 accent-azul" />
        Fez nivelamento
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

      <div className="grid gap-4 border-t border-[#eef1f6] pt-4 sm:grid-cols-2">
        <label className={rotulo}>
          E-mail da plataforma
          <input name="plataforma_email" type="email" maxLength={150} defaultValue={m.plataforma_email ?? ""} autoComplete="off" className={campo} />
        </label>
        <div className="flex flex-col gap-1.5">
          <label className={rotulo}>
            {m.plataforma_senha_cifrada ? "Nova senha da plataforma" : "Senha da plataforma"}
            <CampoSenha
              name="plataforma_senha"
              maxLength={200}
              autoComplete="new-password"
              placeholder={m.plataforma_senha_cifrada ? "Em branco mantém a atual" : ""}
              className={campo}
            />
          </label>
          {m.plataforma_senha_cifrada && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="remover_senha" className="h-4 w-4 accent-azul" />
              Remover a senha salva
            </label>
          )}
        </div>
      </div>

      <Retorno estado={estado} salvando={salvando} />
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-end`}>
        {salvando ? "Salvando…" : "Salvar matrícula"}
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
