"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from "react";
import { cadastrarAluno, type EstadoCadastro } from "./actions";
import {
  FORMA_PAGAMENTO,
  PROVAS,
  UFS,
  formatarMoeda,
  lerMoeda,
  somenteDigitos,
} from "@/lib/formatos";
import {
  botaoPrimario,
  botaoSecundario,
  campo,
  painel,
  rotulo,
  tituloPagina,
  tituloPainel,
} from "@/components/estilos";

type Opcao = { id: string; nome: string };
type Curso = Opcao & { modalidade: string };
type Municipio = { id: number; nome: string };

const ETAPAS = ["Dados do aluno", "Cursos e contrato", "Financeiro", "Revisar e salvar"] as const;

function mascaraCPF(v: string) {
  const d = somenteDigitos(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

function mascaraTelefone(v: string) {
  const d = somenteDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function FormCadastro({
  hoje,
  cursos,
  polos,
  instituicoes,
  vendedores,
}: {
  hoje: string;
  cursos: Curso[];
  polos: Opcao[];
  instituicoes: Opcao[];
  vendedores: Opcao[];
}) {
  const [estado, acao, salvando] = useActionState(cadastrarAluno, { erro: null } as EstadoCadastro);
  const [etapa, setEtapa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const etapasRef = useRef<(HTMLFieldSetElement | null)[]>([]);

  // Dados do aluno
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");
  const [uf, setUf] = useState("RS");
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [erroIbge, setErroIbge] = useState(false);
  const [cidade, setCidade] = useState("");

  // Cursos e financeiro
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [forma, setForma] = useState("");
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [verSenha, setVerSenha] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((lista: Municipio[]) => {
        if (!ativo) return;
        setMunicipios(lista.map(({ id, nome }) => ({ id, nome })));
        setErroIbge(false);
      })
      .catch(() => ativo && setErroIbge(true));
    return () => {
      ativo = false;
    };
  }, [uf]);

  const municipio = municipios.find(
    (m) => m.nome.localeCompare(cidade.trim(), "pt-BR", { sensitivity: "base" }) === 0,
  );

  // Cada unidade escolhida vira uma matrícula (ex.: 2 × Fundamental = 2 linhas).
  const linhas = useMemo(
    () =>
      cursos.flatMap((c) =>
        Array.from({ length: quantidades[c.id] ?? 0 }, (_, i) => ({
          chave: `${c.id}-${i}`,
          cursoId: c.id,
          nome: (quantidades[c.id] ?? 0) > 1 ? `${c.nome} (${i + 1})` : c.nome,
        })),
      ),
    [cursos, quantidades],
  );
  const total = linhas.reduce((soma, l) => soma + (lerMoeda(precos[l.chave] ?? "") ?? 0), 0);

  function mudarQuantidade(id: string, delta: number) {
    setQuantidades((q) => ({ ...q, [id]: Math.max(0, Math.min(5, (q[id] ?? 0) + delta)) }));
  }

  function etapaValida(indice: number): boolean {
    const fs = etapasRef.current[indice];
    if (!fs) return true;
    for (const el of Array.from(fs.elements)) {
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) {
        if (!el.checkValidity()) {
          el.reportValidity();
          return false;
        }
      }
    }
    if (indice === 0 && municipios.length > 0 && !municipio) {
      setAviso("Escolha a cidade na lista de sugestões.");
      return false;
    }
    if (indice === 1 && linhas.length === 0) {
      setAviso("Escolha ao menos um curso.");
      return false;
    }
    return true;
  }

  function avancar() {
    setAviso(null);
    if (etapaValida(etapa)) setEtapa((e) => Math.min(e + 1, ETAPAS.length - 1));
  }

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <nav aria-label="Etapas do cadastro" className="flex flex-col gap-1 rounded-2xl bg-white p-4 lg:w-60 lg:shrink-0">
        <Link href="/alunos" className="mb-2 font-semibold text-azul hover:underline">
          ← Cancelar
        </Link>
        <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
          {ETAPAS.map((nomeEtapa, i) => (
            <li
              key={nomeEtapa}
              aria-current={i === etapa ? "step" : undefined}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-2 ${
                i === etapa ? "bg-marinho font-semibold text-white" : i < etapa ? "" : "text-suave"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  i === etapa ? "bg-white text-marinho" : i < etapa ? "bg-sucesso text-white" : "bg-fundo"
                }`}
              >
                {i < etapa ? "✓" : i + 1}
              </span>
              {nomeEtapa}
            </li>
          ))}
        </ol>
      </nav>

      <form
        noValidate
        onSubmit={(e) => {
          // Envio manual: com action direto o React limpa os campos mesmo quando volta erro.
          e.preventDefault();
          setAviso(null);
          for (let i = 0; i < ETAPAS.length - 1; i++) {
            if (!etapaValida(i)) {
              setEtapa(i);
              return;
            }
          }
          const dados = new FormData(e.currentTarget);
          startTransition(() => acao(dados));
        }}
        className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <p className="text-suave">
            Novo aluno · etapa {etapa + 1} de {ETAPAS.length}
          </p>
          <h1 className={tituloPagina}>{ETAPAS[etapa]}</h1>
        </div>

        {/* Etapa 1: dados do aluno */}
        <fieldset
          ref={(el) => {
            etapasRef.current[0] = el;
          }}
          hidden={etapa !== 0}
          className={`${painel} flex flex-col gap-5`}
        >
          <legend className="sr-only">Dados do aluno</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={`${rotulo} sm:col-span-2`}>
              Nome completo *
              <input name="nome" required minLength={3} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} className={campo} autoComplete="off" />
            </label>
            <label className={rotulo}>
              CPF *
              <input
                name="cpf"
                required
                inputMode="numeric"
                pattern="\d{3}\.\d{3}\.\d{3}-\d{2}"
                title="11 números"
                value={cpf}
                onChange={(e) => setCpf(mascaraCPF(e.target.value))}
                className={campo}
                autoComplete="off"
              />
            </label>
            <label className={rotulo}>
              Data de nascimento *
              <input name="nascimento" type="date" required max={hoje} className={campo} />
            </label>
            <label className={rotulo}>
              WhatsApp *
              <input
                name="telefone"
                required
                inputMode="tel"
                pattern="\(\d{2}\) \d{4,5}-\d{4}"
                title="DDD + número"
                value={telefone}
                onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
                className={campo}
              />
            </label>
            <label className={rotulo}>
              E-mail
              <input name="email" type="email" maxLength={150} className={campo} />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-[110px_1fr_1fr]">
            <label className={rotulo}>
              Estado *
              <select
                name="uf"
                required
                value={uf}
                onChange={(e) => {
                  setUf(e.target.value);
                  setCidade("");
                  setMunicipios([]);
                }}
                className={campo}
              >
                {UFS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Cidade *
              <input
                name="cidade"
                required
                list="lista-cidades"
                value={municipio?.nome ?? cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder={municipios.length ? "Digite para buscar" : "Carregando cidades…"}
                className={campo}
                autoComplete="off"
              />
              <datalist id="lista-cidades">
                {municipios.map((m) => (
                  <option key={m.id} value={m.nome} />
                ))}
              </datalist>
              <input type="hidden" name="cidade_ibge" value={municipio?.id ?? ""} />
            </label>
            <label className={rotulo}>
              Bairro *
              <input name="bairro" required maxLength={100} className={campo} />
            </label>
          </div>
          {erroIbge && (
            <p className="text-sm text-alerta">
              Não foi possível carregar a lista de cidades do IBGE. Digite o nome da cidade.
            </p>
          )}

          <details className="border-t border-[#eef1f6] pt-4">
            <summary className="cursor-pointer font-semibold text-azul">Mais informações (opcionais)</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className={rotulo}>
                Gênero
                <select name="genero" className={campo} defaultValue="">
                  <option value="">Não informado</option>
                  <option>Feminino</option>
                  <option>Masculino</option>
                  <option>Outro</option>
                </select>
              </label>
              <label className={rotulo}>
                Escolaridade
                <input name="escolaridade" maxLength={100} className={campo} />
              </label>
              <label className={rotulo}>
                Como conheceu a escola
                <input name="como_conheceu" maxLength={150} className={campo} />
              </label>
              <label className={rotulo}>
                Interesse em outro curso
                <input name="interesse_outro_curso" maxLength={150} className={campo} />
              </label>
              <label className="flex items-center gap-2 sm:col-span-2">
                <input type="checkbox" name="marketing" className="h-4 w-4 accent-azul" />
                Aceita receber novidades da escola
              </label>
            </div>
          </details>
        </fieldset>

        {/* Etapa 2: cursos e contrato */}
        <fieldset
          ref={(el) => {
            etapasRef.current[1] = el;
          }}
          hidden={etapa !== 1}
          className={`${painel} flex flex-col gap-5`}
        >
          <legend className="sr-only">Cursos e contrato</legend>
          <div className="flex flex-col gap-3">
            <h2 className={tituloPainel}>Cursos</h2>
            <p className="-mt-2 text-suave">Escolha um ou mais. Cada unidade vira uma matrícula.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {cursos.map((c) => {
                const qtd = quantidades[c.id] ?? 0;
                return (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                      qtd > 0 ? "border-2 border-azul bg-[#f1f7fc]" : "border-[#cfd7e4]"
                    }`}
                  >
                    <span>
                      <b>{c.nome}</b>
                      <span className="block text-sm text-suave">{c.modalidade}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => mudarQuantidade(c.id, -1)}
                        disabled={qtd === 0}
                        aria-label={`Tirar um ${c.nome}`}
                        className="h-10 w-10 rounded-full border border-[#cfd7e4] bg-white text-lg font-bold disabled:opacity-40"
                      >
                        −
                      </button>
                      <output aria-live="polite" className="w-6 text-center text-lg font-bold">
                        {qtd}
                      </output>
                      <button
                        type="button"
                        onClick={() => mudarQuantidade(c.id, 1)}
                        aria-label={`Adicionar um ${c.nome}`}
                        className="h-10 w-10 rounded-full bg-marinho text-lg font-bold text-white"
                      >
                        +
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 border-t border-[#eef1f6] pt-5 sm:grid-cols-2 xl:grid-cols-3">
            <label className={rotulo}>
              Polo *
              <select name="polo_id" required className={campo} defaultValue="">
                <option value="" disabled>
                  Escolha
                </option>
                {polos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Instituição certificadora *
              <select name="instituicao_id" required className={campo} defaultValue={instituicoes.length === 1 ? instituicoes[0].id : ""}>
                <option value="" disabled>
                  Escolha
                </option>
                {instituicoes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Vendedor
              <select name="vendedor_id" className={campo} defaultValue="">
                <option value="">{vendedores.length ? "Não informado" : "Cadastre em Configurações"}</option>
                {vendedores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Provas *
              <select name="provas" required className={campo} defaultValue="">
                <option value="" disabled>
                  Escolha
                </option>
                {Object.entries(PROVAS).map(([v, r]) => (
                  <option key={v} value={v}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Data do contrato
              <input name="data_inicio" type="date" defaultValue={hoje} className={campo} />
            </label>
            <label className={rotulo}>
              Acesso à plataforma (meses) *
              <input name="periodo_plataforma_meses" type="number" required min={1} max={120} inputMode="numeric" className={campo} />
            </label>
            <label className={rotulo}>
              Liberação do login
              <input name="liberacao_login" type="date" className={campo} />
            </label>
            <label className={rotulo}>
              Prazo mínimo de conclusão
              <input name="prazo_min_conclusao" type="date" className={campo} />
            </label>
            <label className={rotulo}>
              Prazo máximo de conclusão
              <input name="prazo_max_conclusao" type="date" className={campo} />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="nivelamento" className="h-4 w-4 accent-azul" />
            Fez nivelamento
          </label>

          <div className="flex flex-col gap-3 border-t border-[#eef1f6] pt-5">
            <h2 className={tituloPainel}>Acesso à plataforma de ensino (opcional)</h2>
            <p className="-mt-2 text-suave">
              Se o aluno passar o login da plataforma. A senha fica guardada cifrada.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={rotulo}>
                E-mail de acesso
                <input name="plataforma_email" type="email" maxLength={150} autoComplete="off" className={campo} />
              </label>
              <label className={rotulo}>
                Senha de acesso
                <span className="flex gap-2">
                  <input
                    name="plataforma_senha"
                    type={verSenha ? "text" : "password"}
                    maxLength={200}
                    autoComplete="new-password"
                    className={campo}
                  />
                  <button type="button" onClick={() => setVerSenha((v) => !v)} className="shrink-0 px-2 font-semibold text-azul">
                    {verSenha ? "Ocultar" : "Mostrar"}
                  </button>
                </span>
              </label>
            </div>
          </div>
        </fieldset>

        {/* Etapa 3: financeiro */}
        <fieldset
          ref={(el) => {
            etapasRef.current[2] = el;
          }}
          hidden={etapa !== 2}
          className={`${painel} flex flex-col gap-5`}
        >
          <legend className="sr-only">Financeiro</legend>
          <label className={`${rotulo} max-w-sm`}>
            Forma de pagamento *
            <select name="forma_pagamento" required value={forma} onChange={(e) => setForma(e.target.value)} className={campo}>
              <option value="" disabled>
                Escolha
              </option>
              {Object.entries(FORMA_PAGAMENTO).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-3">
            <h2 className={tituloPainel}>Valor de cada curso</h2>
            {linhas.map((l) => (
              <div key={l.chave} className="flex flex-wrap items-center justify-between gap-3">
                <input type="hidden" name="curso_id" value={l.cursoId} />
                <span className="font-semibold">{l.nome}</span>
                <label className="flex items-center gap-2">
                  <span className="text-suave">R$</span>
                  <span className="sr-only">Valor de {l.nome}</span>
                  <input
                    name="preco"
                    inputMode="decimal"
                    placeholder="0,00"
                    pattern="[0-9.]*(,[0-9]{1,2})?"
                    title="Ex.: 1.200,00"
                    value={precos[l.chave] ?? ""}
                    onChange={(e) => setPrecos((p) => ({ ...p, [l.chave]: e.target.value }))}
                    className={`${campo} w-40 text-right`}
                  />
                </label>
              </div>
            ))}
            {linhas.length > 0 && (
              <p className="flex justify-between border-t border-[#eef1f6] pt-3 text-lg">
                <span>Total</span>
                <b>{formatarMoeda(total)}</b>
              </p>
            )}
          </div>

          {forma === "boleto" && (
            <div className="grid gap-4 border-t border-[#eef1f6] pt-5 sm:grid-cols-2">
              <label className={`${rotulo} sm:col-span-2`}>
                Condições do boleto
                <input name="boleto_condicoes" maxLength={200} placeholder="Ex.: 10 parcelas de R$ 120,00" className={campo} />
              </label>
              <label className={rotulo}>
                Primeira parcela
                <input name="boleto_primeira_parcela" type="date" className={campo} />
              </label>
              <label className={rotulo}>
                Última parcela
                <input name="boleto_ultima_parcela" type="date" className={campo} />
              </label>
              <label className={`${rotulo} sm:col-span-2`}>
                Cobrança (plataforma ou responsável)
                <input name="boleto_cobranca" maxLength={200} className={campo} />
              </label>
            </div>
          )}
        </fieldset>

        {/* Etapa 4: revisão */}
        <fieldset hidden={etapa !== 3} className={`${painel} flex flex-col gap-3`}>
          <legend className="sr-only">Revisar e salvar</legend>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[180px_1fr]">
            <dt className="text-suave">Aluno</dt>
            <dd className="font-semibold">{nome || "—"}</dd>
            <dt className="text-suave">CPF</dt>
            <dd>{cpf || "—"}</dd>
            <dt className="text-suave">Cidade</dt>
            <dd>{municipio?.nome ?? cidade}/{uf}</dd>
            <dt className="text-suave">Cursos</dt>
            <dd>{linhas.map((l) => l.nome).join(", ") || "—"}</dd>
            <dt className="text-suave">Total</dt>
            <dd>{formatarMoeda(total)} · {FORMA_PAGAMENTO[forma as keyof typeof FORMA_PAGAMENTO] ?? "—"}</dd>
          </dl>
          <p className="mt-2 rounded-xl bg-azul-claro p-3 text-[#00456e]">
            Os documentos são anexados na ficha do aluno, depois de salvar.
          </p>
        </fieldset>

        {(aviso || estado.erro) && (
          <p role="alert" className="rounded-xl bg-perigo-claro p-3 font-semibold text-perigo">
            {aviso ?? estado.erro}
          </p>
        )}

        <div className="flex flex-wrap justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setAviso(null);
              setEtapa((e) => Math.max(0, e - 1));
            }}
            disabled={etapa === 0}
            className={botaoSecundario}
          >
            Voltar
          </button>
          {etapa < ETAPAS.length - 1 ? (
            <button type="button" onClick={avancar} className={botaoPrimario}>
              Próximo: {ETAPAS[etapa + 1].toLowerCase()}
            </button>
          ) : (
            <button type="submit" disabled={salvando} className={botaoPrimario}>
              {salvando ? "Salvando…" : "Salvar cadastro"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
