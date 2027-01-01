"use client";

import { ACEITA_DOCUMENTO, tipoAceito, tipoDoArquivo } from "@/lib/tipos-arquivo";
import { CampoComoConheceu, type Origem } from "@/components/campo-como-conheceu";
import { CampoData } from "@/components/campo-data";
import { AvisoSoltar, Soltar, useSoltar } from "@/components/soltar-arquivos";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { buscarAlunoPorCpf, cadastrarAluno, dadosParaMesclar, type DadosMesclar } from "./actions";
import { enviarEmSegundoPlano } from "@/components/envios-fundo";
import { GrupoPlataforma } from "@/components/prazos-plataforma";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import type { Exigencia } from "@/lib/exigencias";
import { CampoSenha } from "@/components/campo-senha";
import { PreviaRepasse } from "@/components/previa-repasse";
import type { ValorRepasse } from "@/lib/repasse";
import { DataProva, EscolhaModalidade, useModalidade, type InstituicaoModalidade, type Modo } from "@/components/modalidade";
import { EditorPagamentos } from "@/components/editor-pagamentos";
import { AvisoCpf, type SituacaoCpf } from "@/components/aviso-cpf";
import {
  PROVAS,
  UFS,
  formatarMoeda,
  formatarNome,
  hojeISO,
  lerMoeda,
  numeroMatricula,
  somenteDigitos,
} from "@/lib/formatos";
import { descreverProposta, listarFormas } from "@/lib/leads";
import {
  botaoPrimario,
  botaoSecundario,
  campo,
  painel,
  rotulo,
  tituloPagina,
  tituloPainel,
  colunaFixa,
} from "@/components/estilos";

/** Compara nomes sem acento nem maiúsculas (Médio e fundamental = medio e fundamental). */
function normalizar(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

type Opcao = { id: string; nome: string };
type Curso = Opcao & { modalidade: string };
type Municipio = { id: number; nome: string };
type Habilitacao = { id: string; curso_id: string; nome: string };

const ETAPAS = ["Dados do aluno", "Cursos e contrato", "Financeiro", "Documentos", "Revisar e salvar"] as const;
const LIMITE_ARQUIVO = 25 * 1024 * 1024;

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

// Rascunho do cadastro guardado no aparelho enquanto se preenche (some ao salvar, ao descartar ou em 7 dias).
// Os arquivos anexados não ficam no rascunho; a senha da plataforma também não.
const CHAVE_RASCUNHO = "unidifranco:rascunho-cadastro";
const RASCUNHO_VALIDADE = 7 * 86_400_000;
const FORA_DO_RASCUNHO = new Set(["plataforma_senha", "mesclar_id", "interessado_id", "indicado_por_id"]);
// Campos que voltam pelo estado do React ou pela "chave" dos componentes, não pelo DOM.
const RESTAURADOS_POR_ESTADO = new Set([
  "nome", "cpf", "telefone", "uf", "cidade", "cidade_ibge", "bairro", "cep", "curso_id", "habilitacao_id", "preco",
  "instituicao_id", "modo", "provas", "data_prova",
  "nascimento", "data_inicio", "liberacao_login", "prazo_min_conclusao", "prazo_max_conclusao", "periodo_plataforma_meses",
  "origem_id", "origem_detalhe_id", "origem_indicacao",
  "pag_forma", "pag_valor", "pag_parcelas", "pag_vencimento", "pag_cobranca",
]);

type EstadoRascunho = {
  nome: string;
  cpf: string;
  telefone: string;
  uf: string;
  cidade: string;
  bairro: string;
  cep: string;
  quantidades: Record<string, number>;
  precos: Record<string, string>;
  especificos: Record<string, string>;
};
type Rascunho = { salvoEm: number; etapa: number; estado: EstadoRascunho; campos: [string, string][] };

function lerRascunho(): Rascunho | null {
  try {
    const r = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) ?? "null") as Rascunho | null;
    if (!r || Date.now() - r.salvoEm > RASCUNHO_VALIDADE || !(r.estado.nome.trim() || r.estado.cpf)) {
      localStorage.removeItem(CHAVE_RASCUNHO);
      return null;
    }
    return r;
  } catch {
    return null;
  }
}

function apagarRascunho() {
  try {
    localStorage.removeItem(CHAVE_RASCUNHO);
  } catch {
    // sem acesso ao armazenamento do navegador: nada a apagar
  }
}

type PropsCadastro = Parameters<typeof FormCadastroInterno>[0];

// Depois de salvar a tela abre a ficha sem recarregar (para o envio dos documentos seguir em segundo plano). O Next guarda
// as telas visitadas: trocar a chave monta o formulário de novo, vazio, para o próximo cadastro. A troca só acontece
// quando a tela de cadastro sai de vista (limpeza do efeito); antes, o formulário vazio aparecia por alguns segundos
// enquanto a ficha carregava.
export function FormCadastro(props: Omit<PropsCadastro, "aoSalvar">) {
  const [versaoForm, setVersaoForm] = useState(0);
  const salvou = useRef(false);
  useLayoutEffect(() => {
    return () => {
      if (salvou.current) {
        salvou.current = false;
        setVersaoForm((v) => v + 1);
      }
    };
  }, []);
  return (
    <FormCadastroInterno
      key={versaoForm}
      {...props}
      aoSalvar={() => {
        salvou.current = true;
      }}
    />
  );
}

function FormCadastroInterno({
  aoSalvar,
  hoje,
  cursos,
  polos,
  instituicoes,
  repasses,
  vendedores,
  origens,
  bairros,
  habilitacoes,
  tipos,
  exigencias,
  drivePronto,
  interessado,
}: {
  hoje: string;
  cursos: Curso[];
  polos: Opcao[];
  instituicoes: InstituicaoModalidade[];
  repasses: ValorRepasse[];
  vendedores: Opcao[];
  origens: Origem[];
  bairros: { cidade: string; bairro: string }[];
  habilitacoes: Habilitacao[];
  tipos: Opcao[];
  exigencias: Exigencia[];
  drivePronto: boolean;
  aoSalvar: () => void;
  /** Vindo de Leads: preenche o começo e, ao salvar, liga o lead ao aluno. */
  interessado?: {
    id: string;
    nome: string;
    telefone: string | null;
    curso_id: string | null;
    origem_id: string | null;
    origem_detalhe_id: string | null;
    origem_indicacao: string | null;
    indicado_por_id: string | null;
    vendedor_id: string | null;
    polo_id: string | null;
    proposta_parcelas: number | null;
    proposta_valor_parcela: number | null;
    proposta_formas: string[];
  } | null;
}) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const router = useRouter();
  const [etapa, setEtapa] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const etapasRef = useRef<(HTMLFieldSetElement | null)[]>([]);
  const formRef = useRef<HTMLFormElement>(null);

  // Aluno já cadastrado (mesmo CPF) escolhido para mesclar: só acrescenta curso e pagamento.
  const [mesclado, setMesclado] = useState<DadosMesclar | null>(null);
  const [buscandoMescla, setBuscandoMescla] = useState(false);

  // Dados do aluno
  const propostaDoLead = interessado
    ? [descreverProposta(interessado.proposta_parcelas, interessado.proposta_valor_parcela), listarFormas(interessado.proposta_formas)].filter(Boolean).join(", por ")
    : "";
  const [nome, setNome] = useState(interessado?.nome ?? "");
  const [cpf, setCpf] = useState("");
  const [situacaoCpf, setSituacaoCpf] = useState<SituacaoCpf>("incompleto");
  const [telefone, setTelefone] = useState(mascaraTelefone(interessado?.telefone ?? ""));
  const [uf, setUf] = useState("RS");
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [erroIbge, setErroIbge] = useState(false);
  const [cidade, setCidade] = useState("");
  const [bairro, setBairro] = useState("");
  const [cep, setCep] = useState("");
  const [avisoCep, setAvisoCep] = useState<string | null>(null);

  // Cursos e financeiro
  const [quantidades, setQuantidades] = useState<Record<string, number>>(interessado?.curso_id ? { [interessado.curso_id]: 1 } : {});
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [especificos, setEspecificos] = useState<Record<string, string>>({});
  // Instituição e modalidade: prova única esconde plataforma, login, meses e prazos.
  const modalidade = useModalidade(instituicoes, { instituicaoId: instituicoes.length === 1 ? instituicoes[0].id : "", modo: "" });
  const [provas, setProvas] = useState("");

  // Documentos escolhidos agora (tipo → arquivo); vão para o Drive depois de salvar.
  const [anexos, setAnexos] = useState<Record<string, File[]>>({});
  const [lendoContrato, setLendoContrato] = useState(false);
  const [avisoContrato, setAvisoContrato] = useState<{ ok: boolean; texto: string } | null>(null);
  const entradaContrato = useRef<HTMLInputElement>(null);
  const [escolhaExigencia, setEscolhaExigencia] = useState<Record<string, string>>({});

  // Rascunho: o guardado aparece num aviso; ao continuar, os campos voltam (versao remonta os componentes).
  const [rascunhoGuardado, setRascunhoGuardado] = useState<Rascunho | null>(null);
  const [restaurado, setRestaurado] = useState<Rascunho | null>(null);
  const [versao, setVersao] = useState(0);
  const estadoRef = useRef<EstadoRascunho | null>(null);
  const etapaRef = useRef(0);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bloqueioRascunho = useRef(false);
  useEffect(() => {
    estadoRef.current = { nome, cpf, telefone, uf, cidade, bairro, cep, quantidades, precos, especificos };
    etapaRef.current = etapa;
    bloqueioRascunho.current = !!mesclado || salvando;
  });
  useEffect(() => {
    const r = lerRascunho();
    if (r) queueMicrotask(() => setRascunhoGuardado(r));
  }, []);
  const valorRascunho = (nomeCampo: string) => restaurado?.campos.find(([k]) => k === nomeCampo)?.[1];

  function agendarRascunho() {
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      const form = formRef.current;
      const estado = estadoRef.current;
      if (!form || !estado || bloqueioRascunho.current) return;
      if (!estado.nome.trim() && !estado.cpf) return;
      const campos = [...new FormData(form).entries()].filter(
        (par): par is [string, string] => typeof par[1] === "string" && !FORA_DO_RASCUNHO.has(par[0]),
      );
      try {
        localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ salvoEm: Date.now(), etapa: etapaRef.current, estado, campos } satisfies Rascunho));
      } catch {
        // armazenamento cheio ou bloqueado: segue sem rascunho
      }
      setRascunhoGuardado(null);
    }, 700);
  }

  function continuarRascunho(r: Rascunho) {
    const e = r.estado;
    setNome(e.nome);
    setCpf(e.cpf);
    setTelefone(e.telefone);
    if (e.uf !== uf) {
      setMunicipios([]);
      setUf(e.uf);
    }
    setCidade(e.cidade);
    setBairro(e.bairro);
    setCep(e.cep);
    setQuantidades(e.quantidades);
    setPrecos(e.precos);
    setEspecificos(e.especificos);
    const campoDe = (k: string) => r.campos.find(([c]) => c === k)?.[1] ?? "";
    if (campoDe("instituicao_id")) modalidade.restaurar(campoDe("instituicao_id"), campoDe("modo") as Modo | "");
    setProvas(campoDe("provas"));
    setRestaurado(r);
    setVersao((v) => v + 1);
    setEtapa(Math.min(r.etapa, 3));
    setRascunhoGuardado(null);
  }

  // Depois de remontar: devolve aos campos simples (e-mail, gênero, polo...) o que estava no rascunho.
  useEffect(() => {
    const form = formRef.current;
    if (!restaurado || !form) return;
    for (const [k, v] of restaurado.campos) {
      if (RESTAURADOS_POR_ESTADO.has(k)) continue;
      const el = form.elements.namedItem(k);
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = true;
      else if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = v;
    }
  }, [versao, restaurado]);

  const pagamentosRascunho = (() => {
    if (!restaurado) return undefined;
    const todos = (k: string) => restaurado.campos.filter(([c]) => c === k).map(([, v]) => v);
    const formas = todos("pag_forma");
    const [valores, parcelas, vencimentos, cobrancas] = ["pag_valor", "pag_parcelas", "pag_vencimento", "pag_cobranca"].map(todos);
    return formas.map((forma, i) => ({
      forma,
      valor: formas.length > 1 ? (valores[i] ?? "") : "",
      parcelas: Number(parcelas[i]) || 1,
      vencimento: vencimentos[i] ?? "",
      cobranca: cobrancas[i] ?? "",
    }));
  })();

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

  // CEP completo: busca UF, cidade e bairro no ViaCEP (o bairro pode vir vazio em cidades pequenas).
  async function buscarCep(valor: string) {
    const d = somenteDigitos(valor);
    if (d.length !== 8) return;
    setAvisoCep("Buscando CEP…");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = (await r.json()) as { erro?: unknown; uf?: string; localidade?: string; bairro?: string };
      if (!r.ok || j.erro || !j.uf) {
        setAvisoCep("CEP não encontrado. Preencha o endereço à mão.");
        return;
      }
      if (j.uf !== uf) {
        setMunicipios([]);
        setUf(j.uf);
      }
      setCidade(j.localidade ?? "");
      if (j.bairro) setBairro(j.bairro);
      setAvisoCep(j.bairro ? null : "Cidade encontrada; digite o bairro.");
    } catch {
      setAvisoCep("Não foi possível consultar o CEP. Preencha o endereço à mão.");
    }
  }

  const bairrosDaCidade = Array.from(
    new Set(
      bairros
        .filter((b) => b.cidade.localeCompare(cidade.trim(), "pt-BR", { sensitivity: "base" }) === 0)
        .map((b) => b.bairro),
    ),
  ).sort((x, y) => x.localeCompare(y, "pt-BR"));

  const nomeHabilitacao = new Map(habilitacoes.map((h) => [h.id, h.nome]));
  const nomeTipo = (id: string) => tipos.find((t) => t.id === id)?.nome ?? "Documento";

  // Cada unidade escolhida vira uma matrícula (ex.: 2 × Fundamental = 2 linhas).
  const linhas = useMemo(
    () =>
      cursos.flatMap((c) =>
        Array.from({ length: quantidades[c.id] ?? 0 }, (_, i) => {
          const chave = `${c.id}-${i}`;
          const especifico = nomeHabilitacao.get(especificos[chave] ?? "");
          const base = (quantidades[c.id] ?? 0) > 1 ? `${c.nome} (${i + 1})` : c.nome;
          return { chave, cursoId: c.id, habilitacaoId: especificos[chave] ?? "", nome: especifico ? `${base}: ${especifico}` : base };
        }),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cursos, quantidades, especificos],
  );

  // Exigências dos cursos escolhidos (mesma regra da ficha).
  const cursosEscolhidos = new Set(linhas.map((l) => l.cursoId));
  const exigidos = exigencias.filter((e) => cursosEscolhidos.size > 0 && (e.todos_cursos || e.cursos.some((c) => cursosEscolhidos.has(c))));
  const tiposExigidos = new Set(exigidos.flatMap((e) => e.tipos));
  const qtdAnexos = Object.values(anexos).reduce((n, l) => n + l.length, 0);
  const jaNaFicha = new Set(mesclado?.documentosEntregues ?? []);
  const pendentesAgora = exigidos.filter((e) => !e.tipos.some((t) => anexos[t]?.length || jaNaFicha.has(t))).length;

  async function mesclar(alunoId: string) {
    setBuscandoMescla(true);
    setAviso(null);
    const d = await dadosParaMesclar(alunoId).catch(() => null);
    setBuscandoMescla(false);
    if (!d) {
      setAviso("Não foi possível puxar os dados do aluno. Tente de novo.");
      return;
    }
    setNome(d.nome);
    setTelefone(mascaraTelefone(d.telefone ?? ""));
    if (d.uf && d.uf !== uf) {
      setMunicipios([]);
      setUf(d.uf);
    }
    setCidade(d.cidade ?? "");
    setBairro(d.bairro ?? "");
    const c = somenteDigitos(d.cep ?? "");
    setCep(c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);
    const form = formRef.current;
    const por = (nomeCampo: string, valor: string | null) => {
      const el = form?.elements.namedItem(nomeCampo);
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) el.value = valor ?? "";
    };
    por("email", d.email);
    por("genero", d.genero);
    por("interesse_outro_curso", d.interesse_outro_curso);
    setMesclado(d);
  }

  // Vários arquivos por documento (ex.: frente e verso); cada escolha soma aos anteriores.
  function anexar(tipoId: string, arquivos: File[]) {
    const ruim = arquivos.find((a) => !tipoAceito(tipoDoArquivo(a)) || a.size > LIMITE_ARQUIVO);
    if (ruim) {
      setAviso(
        tipoAceito(tipoDoArquivo(ruim))
          ? `${ruim.name}: o limite é 25 MB por arquivo.`
          : `${ruim.name}: envie PDF, foto (JPG, PNG, WEBP ou HEIC) ou Word (DOC, DOCX).`,
      );
      return;
    }
    setAviso(null);
    setAnexos((a) => ({ ...a, [tipoId]: [...(a[tipoId] ?? []), ...arquivos] }));
  }

  // Contrato do aluno (PDF ou Word com texto): lê no próprio aparelho e preenche o cadastro como um rascunho; o arquivo
  // já fica anexado como Contrato. Escaneado ou foto não tem texto: só anexa e avisa para preencher à mão.
  async function preencherPeloContrato(arquivo: File) {
    setLendoContrato(true);
    setAvisoContrato(null);
    try {
      const [{ textoDoContrato }, { lerContrato, camposAchados, totalDoContrato }] = await Promise.all([
        import("@/lib/contrato-texto"),
        import("@/lib/contrato-ler"),
      ]);
      const d = lerContrato(await textoDoContrato(arquivo));
      const tipoContrato = tipos.find((t) => normalizar(t.nome) === "contrato");
      const anexou =
        !!tipoContrato && !anexos[tipoContrato.id]?.length && tipoAceito(tipoDoArquivo(arquivo)) && arquivo.size <= LIMITE_ARQUIVO;
      if (anexou && tipoContrato) anexar(tipoContrato.id, [arquivo]);
      if (camposAchados(d) < 3) {
        setAvisoContrato({
          ok: false,
          texto: `Não deu para ler os dados deste arquivo (contrato escaneado, foto ou outro modelo). Preencha à mão${anexou ? "; o contrato já ficou anexado na etapa Documentos" : ""}.`,
        });
        return;
      }
      const alvoCurso =
        d.curso === "medio_fundamental" ? "medio e fundamental" : d.curso === "fundamental" ? "fundamental" : d.curso === "medio" ? "medio" : null;
      const curso = alvoCurso ? cursos.find((c) => normalizar(c.nome) === alvoCurso) : undefined;
      const cabecalho = normalizar(d.cabecalho);
      const inst = instituicoes.find((i) => cabecalho.includes(normalizar(i.nome)));
      const total = totalDoContrato(d);
      const campos: [string, string][] = [];
      const por = (k: string, v: string | number | null | undefined) => {
        if (v !== null && v !== undefined && v !== "") campos.push([k, String(v)]);
      };
      por("nascimento", d.nascimento);
      por("email", d.email);
      por("data_inicio", d.dataContrato && d.dataContrato <= hoje ? d.dataContrato : null);
      if (inst) {
        por("instituicao_id", inst.id);
        if (inst.tem_plataforma && inst.tem_prova_unica) por("modo", d.provaUnica ? "prova_unica" : "plataforma");
      }
      por("provas", d.provas);
      if (!d.provaUnica) por("periodo_plataforma_meses", d.mesesMaximo);
      if (d.forma) {
        por("pag_forma", d.forma);
        por("pag_parcelas", d.parcelas && d.parcelas <= 12 ? d.parcelas : 1);
        por("pag_vencimento", d.forma === "boleto" ? d.vencimento : null);
      }
      por("pagamento_observacao", d.condicoes ? `Pelo contrato: ${d.condicoes}` : null);
      continuarRascunho({
        salvoEm: Date.now(),
        etapa: 0,
        estado: {
          nome: d.nome ? formatarNome(d.nome) : nome,
          cpf: d.cpf ? mascaraCPF(d.cpf) : cpf,
          telefone: d.telefone ? mascaraTelefone(d.telefone) : telefone,
          uf: d.uf && (UFS as readonly string[]).includes(d.uf) ? d.uf : uf,
          cidade: d.cidade ?? cidade,
          bairro: d.bairro ?? bairro,
          cep: d.cep ? `${d.cep.slice(0, 5)}-${d.cep.slice(5)}` : cep,
          quantidades: curso ? { [curso.id]: 1 } : quantidades,
          precos: curso && total ? { [`${curso.id}-0`]: formatarMoeda(total).replace(/^R\$\s*/, "") } : precos,
          especificos,
        },
        campos,
      });
      const faltam = [
        !d.nome && "nome",
        !d.cpf && "CPF",
        !d.nascimento && "nascimento",
        !d.telefone && "WhatsApp",
        !curso && "curso",
        !inst && "instituição",
        !total && "valor do curso",
        !d.forma && "forma de pagamento",
      ].filter(Boolean);
      // Modelo antigo traz só a cidade, sem a UF: o CEP acerta estado e cidade (o bairro do contrato fica).
      if (!d.uf && d.cep) {
        await buscarCep(d.cep);
        if (d.bairro) {
          setBairro(d.bairro);
          setAvisoCep(null);
        }
      }
      setAvisoContrato({
        ok: true,
        texto: `Dados lidos do contrato${anexou ? " (o arquivo já ficou anexado como Contrato)" : ""}. Confira cada etapa antes de salvar. Falta escolher: gênero, como conheceu, polo e vendedor${faltam.length ? `. Não achei no contrato: ${faltam.join(", ")}` : ""}.`,
      });
    } catch {
      setAvisoContrato({ ok: false, texto: "Não foi possível abrir este arquivo. Preencha à mão." });
    } finally {
      setLendoContrato(false);
    }
  }

  // Arrastar o contrato para cima do formulário (etapa 1) faz o mesmo que o ícone ao lado de "Dados do aluno".
  const soltarContrato = useSoltar((lista) => void preencherPeloContrato(lista[0]), etapa === 0 && !mesclado && !lendoContrato);

  function tirarAnexo(tipoId: string) {
    setAnexos((a) => {
      const resto = { ...a };
      delete resto[tipoId];
      return resto;
    });
  }

  // Abre a página carregando tudo do zero: a tela de cadastro não fica guardada com os dados
  // (o Next guarda o estado das páginas ao navegar) e nada fica preso em "Salvando…".
  function abrirFicha(alunoId: string) {
    apagarRascunho();
    // Navegação completa de propósito (ver acima): router.push mantinha a tela presa.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/alunos/${alunoId}?novo=1`);
  }

  // Se a resposta do servidor se perder (rede, aba em segundo plano), confere pelo CPF se o aluno
  // foi gravado; assim a tela nunca fica presa e o mesmo aluno não é cadastrado duas vezes.
  async function conferirSeSalvou(): Promise<string | null> {
    if (mesclado) return null;
    try {
      const achado = await buscarAlunoPorCpf(cpf);
      return achado?.id ?? null;
    } catch {
      return null;
    }
  }

  async function salvar(dados: FormData) {
    setSalvando(true);
    setErro(null);
    let r: Awaited<ReturnType<typeof cadastrarAluno>>;
    try {
      r = await Promise.race([
        cadastrarAluno({ erro: null }, dados),
        new Promise<never>((_, rejeitar) => setTimeout(() => rejeitar(new Error("tempo")), 45_000)),
      ]);
    } catch {
      const salvo = await conferirSeSalvou();
      if (salvo) {
        abrirFicha(salvo);
        return;
      }
      setErro("Não foi possível confirmar o salvamento. Confira a internet e tente de novo; se o aluno aparecer na lista, ele já foi salvo.");
      setSalvando(false);
      return;
    }
    if (r.erro || !r.alunoId) {
      setErro(r.erro ?? "Não foi possível salvar o cadastro. Tente de novo.");
      setSalvando(false);
      return;
    }
    // Documentos vão ao Drive em segundo plano (cartão no canto); a ficha abre na hora.
    const lista = Object.entries(anexos).flatMap(([tipoId, arquivos]) =>
      arquivos.map((arquivo) => ({ tipoId, nomeTipo: nomeTipo(tipoId), arquivo })),
    );
    enviarEmSegundoPlano(r.alunoId, nome.trim() || "Aluno", lista);
    apagarRascunho();
    router.push(`/alunos/${r.alunoId}?novo=1`);
    aoSalvar();
  }

  // Ao sair da tela no meio do salvamento, volta ao normal (o rascunho continua preenchido).
  useLayoutEffect(() => {
    return () => {
      setSalvando(false);
    };
  }, []);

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
    if (indice === 0 && situacaoCpf === "invalido") {
      setAviso("CPF inválido. Confira os números.");
      return false;
    }
    if (indice === 0 && situacaoCpf === "duplicado" && !mesclado) {
      setAviso("Este CPF já está cadastrado. Escolha \"Sim, mesclar\" para acrescentar o novo curso a esse aluno.");
      return false;
    }
    if (indice === 0 && situacaoCpf === "verificando") {
      setAviso("Aguarde a conferência do CPF.");
      return false;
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
      <nav aria-label="Etapas do cadastro" className={`flex flex-col gap-1 rounded-2xl bg-white p-4 ${colunaFixa} lg:w-60 lg:shrink-0`}>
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

      {interessado && (
        <p role="status" className="rounded-2xl border border-sucesso/30 bg-sucesso-claro p-4 text-[15px] text-tinta">
          Matriculando <b>{interessado.nome}</b>, da lista de Leads. Ao salvar, o lead passa para “Matriculou”.
          {propostaDoLead && <> Proposta feita: <b>{propostaDoLead}</b>.</>}
        </p>
      )}

      {rascunhoGuardado && !interessado && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-azul/30 bg-azul-claro p-4">
          <p className="text-[15px] text-tinta">
            Você tem um cadastro não terminado
            {rascunhoGuardado.estado.nome.trim() && (
              <>
                {" "}
                de <b>{rascunhoGuardado.estado.nome.trim()}</b>
              </>
            )}{" "}
            <span className="text-suave">
              ({new Date(rascunhoGuardado.salvoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
              ). Os arquivos precisam ser anexados de novo.
            </span>
          </p>
          <span className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                apagarRascunho();
                setRascunhoGuardado(null);
              }}
              className="rounded-lg px-3 py-2 font-semibold text-suave hover:bg-white"
            >
              Descartar
            </button>
            <button type="button" onClick={() => continuarRascunho(rascunhoGuardado)} className="rounded-lg bg-marinho px-4 py-2 font-semibold text-white hover:bg-azul">
              Continuar
            </button>
          </span>
        </div>
      )}

      <form
        ref={formRef}
        onInput={agendarRascunho}
        onChange={agendarRascunho}
        onClick={agendarRascunho}
        noValidate
        {...soltarContrato.props}
        onSubmit={(e) => {
          // Envio manual: com action direto o React limpa os campos mesmo quando volta erro.
          e.preventDefault();
          // Só salva pelo botão "Salvar" da última etapa. Enter num campo, ou o clique em "Próximo",
          // apenas avança (antes o mesmo botão virava "Salvar" no meio do clique e o cadastro ia sozinho).
          const botao = (e.nativeEvent as SubmitEvent).submitter;
          if (etapa < ETAPAS.length - 1 || !(botao instanceof HTMLElement) || botao.dataset.salvar !== "sim") {
            if (etapa < ETAPAS.length - 1) avancar();
            return;
          }
          setAviso(null);
          for (let i = 0; i < ETAPAS.length - 1; i++) {
            if (!etapaValida(i)) {
              setEtapa(i);
              return;
            }
          }
          if (salvando) return;
          void salvar(new FormData(e.currentTarget));
        }}
        className={`relative flex min-w-0 flex-1 flex-col gap-4 ${soltarContrato.arrastando ? "rounded-2xl outline-2 outline-dashed outline-azul outline-offset-4" : ""}`}>
        {soltarContrato.arrastando && <AvisoSoltar texto="Solte o contrato (PDF ou Word) para preencher o cadastro" />}
        {interessado && <input type="hidden" name="interessado_id" value={interessado.id} />}
        <div>
          <p className="text-suave">
            {mesclado ? "Novo curso para aluno já cadastrado" : "Novo aluno"} · etapa {etapa + 1} de {ETAPAS.length}
          </p>
          <div className="flex items-center gap-2">
            <h1 className={tituloPagina}>{ETAPAS[etapa]}</h1>
            {!mesclado && etapa === 0 && (
              <>
                <input
                  ref={entradaContrato}
                  type="file"
                  hidden
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void preencherPeloContrato(f);
                  }}
                />
                <Dica texto={lendoContrato ? "Lendo o contrato…" : "Preencher pelo contrato (PDF ou Word)"}>
                  <button
                    type="button"
                    disabled={lendoContrato}
                    onClick={() => entradaContrato.current?.click()}
                    aria-label="Preencher pelo contrato"
                    className={`${botaoIconeLista} ${lendoContrato ? "animate-pulse" : ""}`}
                  >
                    <Icone d={ICONES.enviar} />
                  </button>
                </Dica>
              </>
            )}
          </div>
          {avisoContrato && (
            <p role="status" className={`mt-1 text-sm font-semibold ${avisoContrato.ok ? "text-sucesso" : "text-alerta"}`}>
              {avisoContrato.texto}
            </p>
          )}
        </div>

        {mesclado && (
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border-2 border-azul bg-[#f1f7fc] p-4">
            <input type="hidden" name="mesclar_id" value={mesclado.id} />
            <div className="flex flex-col gap-1">
              <p className="font-semibold">
                Mesclando com {mesclado.nome} (matrícula {numeroMatricula(mesclado.matricula_numero)})
              </p>
              <p className="text-suave">
                Já fez ou faz: {mesclado.cursos.join(", ") || "nenhum curso"}. Isso, os pagamentos e os documentos
                continuam salvos. Confira os dados abaixo e escolha o novo curso.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMesclado(null);
                setEtapa(0);
              }}
              className="font-semibold text-perigo hover:underline"
            >
              Não mesclar
            </button>
          </div>
        )}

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
              <input name="nome" required minLength={3} maxLength={150} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => setNome((n) => formatarNome(n))} className={campo} autoComplete="off" />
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
                readOnly={!!mesclado}
                onChange={(e) => setCpf(mascaraCPF(e.target.value))}
                className={`${campo} ${mesclado ? "bg-fundo" : ""}`}
                autoComplete="off"
              />
              <AvisoCpf cpf={cpf} onSituacao={setSituacaoCpf} onMesclar={(id) => void mesclar(id)} mesclado={!!mesclado} />
              {buscandoMescla && <span className="text-sm text-suave">Puxando os dados do aluno…</span>}
            </label>
            <label className={rotulo}>
              Data de nascimento *
              <CampoData key={`${mesclado?.id ?? "novo"}-${versao}`} name="nascimento" defaultValue={mesclado?.nascimento ?? valorRascunho("nascimento")} required max={hoje} className={campo} />
            </label>
            <label className={rotulo}>
              <span className="inline-flex items-center gap-1.5"><IconeWhatsApp className="h-4 w-4" /> WhatsApp *</span>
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

          <div className="grid gap-4 sm:grid-cols-[160px_110px_1fr_1fr]">
            <label className={rotulo}>
              CEP
              <input
                name="cep"
                inputMode="numeric"
                pattern="\d{5}-?\d{3}"
                title="8 números"
                placeholder="00000-000"
                value={cep}
                onChange={(e) => {
                  const d = somenteDigitos(e.target.value).slice(0, 8);
                  setCep(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
                  if (d.length === 8) void buscarCep(d);
                }}
                className={campo}
                autoComplete="off"
              />
            </label>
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
              <input
                name="bairro"
                required
                maxLength={100}
                list="lista-bairros"
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                className={campo}
                autoComplete="off"
              />
              <datalist id="lista-bairros">
                {bairrosDaCidade.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </label>
          </div>
          {avisoCep && <p className="-mt-2 text-sm text-suave">{avisoCep}</p>}
          {erroIbge && (
            <p className="text-sm text-alerta">
              Não foi possível carregar a lista de cidades do IBGE. Digite o nome da cidade.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
              <label className={rotulo}>
                Gênero *
                <select name="genero" required className={campo} defaultValue="">
                  <option value="" disabled>
                    Escolha
                  </option>
                  <option>Feminino</option>
                  <option>Masculino</option>
                  <option>Outro</option>
                </select>
              </label>
              <CampoComoConheceu
                key={`${mesclado?.id ?? "novo"}-${versao}`}
                origens={origens}
                inicial={
                  mesclado
                    ? { origemId: mesclado.origem_id, detalheId: mesclado.origem_detalhe_id, indicacao: mesclado.origem_indicacao }
                    : restaurado
                      ? { origemId: valorRascunho("origem_id") || null, detalheId: valorRascunho("origem_detalhe_id") || null, indicacao: valorRascunho("origem_indicacao") || null }
                      : interessado
                        ? { origemId: interessado.origem_id, detalheId: interessado.origem_detalhe_id, indicacao: interessado.origem_indicacao, indicadoPorId: interessado.indicado_por_id }
                        : undefined
                }
                classeRotulo={rotulo}
                classeCampo={campo}
              />
              <label className={rotulo}>
                Interesse em outro curso
                <input name="interesse_outro_curso" maxLength={150} className={campo} />
              </label>
          </div>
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
                const opcoes = habilitacoes.filter((h) => h.curso_id === c.id);
                return (
                  <div
                    key={c.id}
                    className={`flex flex-col gap-3 rounded-xl border px-4 py-3 ${
                      qtd > 0 ? "border-2 border-azul bg-[#f1f7fc]" : "border-[#cfd7e4]"
                    }`}
                  >
                  <div className="flex items-center justify-between gap-3">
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
                  {qtd > 0 &&
                    opcoes.length > 0 &&
                    Array.from({ length: qtd }, (_, i) => {
                      const chave = `${c.id}-${i}`;
                      return (
                        <label key={chave} className={rotulo}>
                          {qtd > 1 ? `Qual curso? (${i + 1}) *` : "Qual curso? *"}
                          <select
                            required
                            value={especificos[chave] ?? ""}
                            onChange={(e) => setEspecificos((s) => ({ ...s, [chave]: e.target.value }))}
                            className={`${campo} bg-white`}
                          >
                            <option value="" disabled>
                              Escolha o curso de {c.nome}
                            </option>
                            {opcoes.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.nome}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 border-t border-[#eef1f6] pt-5 sm:grid-cols-2 xl:grid-cols-3">
            <label className={rotulo}>
              Polo *
              <select name="polo_id" required className={campo} defaultValue={interessado?.polo_id ?? ""}>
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
              Instituição intermediadora *
              <select name="instituicao_id" required className={campo} value={modalidade.instituicaoId} onChange={(e) => modalidade.mudarInstituicao(e.target.value)}>
                <option value="" disabled>
                  Escolha
                </option>
                {instituicoes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
              <PreviaRepasse
                valores={repasses}
                instituicaoId={modalidade.instituicaoId}
                modo={modalidade.modo}
                cursos={cursos.map((c) => ({ id: c.id, nome: c.nome, quantidade: quantidades[c.id] ?? 0 }))}
              />
            </label>
            <EscolhaModalidade modos={modalidade.modos} modo={modalidade.modo} aoMudar={modalidade.setModo} rotulo={rotulo} />
            <label className={rotulo}>
              Vendedor
              <select name="vendedor_id" className={campo} defaultValue={interessado?.vendedor_id ?? ""}>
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
              <select name="provas" required className={campo} value={provas} onChange={(e) => setProvas(e.target.value)}>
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
              <CampoData key={versao} name="data_inicio" defaultValue={valorRascunho("data_inicio") ?? hoje} className={campo} />
            </label>
            {modalidade.provaUnica ? (
              <DataProva provas={provas} defaultValue={valorRascunho("data_prova")} rotulo={rotulo} campo={campo} chave={versao} />
            ) : (
            // Acesso à plataforma: 6 meses e prazos +3/+6 meses da liberação já preenchidos (podem ser mudados).
            <GrupoPlataforma
              key={versao}
              iniciais={{
                meses: valorRascunho("periodo_plataforma_meses"),
                liberacao: valorRascunho("liberacao_login"),
                min: valorRascunho("prazo_min_conclusao"),
                max: valorRascunho("prazo_max_conclusao"),
              }}
              rotulo={rotulo}
              campo={campo}
              max={hojeISO()}
            />
            )}
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="nivelamento" className="h-4 w-4 accent-azul" />
            Precisa fazer nivelamento
          </label>

          {!modalidade.provaUnica && (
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
                <CampoSenha name="plataforma_senha" maxLength={200} semSalvar className={campo} />
              </label>
            </div>
          </div>
          )}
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
          <div className="flex flex-col gap-3">
            <h2 className={tituloPainel}>Valor de cada curso</h2>
            {linhas.map((l) => (
              <div key={l.chave} className="flex flex-wrap items-center justify-between gap-3">
                <input type="hidden" name="curso_id" value={l.cursoId} />
                <input type="hidden" name="habilitacao_id" value={l.habilitacaoId} />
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

          <div className="border-t border-[#eef1f6] pt-5">
            <EditorPagamentos key={versao} total={total} iniciais={pagamentosRascunho} />
          </div>
        </fieldset>

        {/* Etapa 4: documentos */}
        <fieldset
          ref={(el) => {
            etapasRef.current[3] = el;
          }}
          hidden={etapa !== 3}
          className={`${painel} flex flex-col gap-5`}
        >
          <legend className="sr-only">Documentos</legend>
          {!drivePronto ? (
            <p className="rounded-xl bg-alerta-claro p-3 text-alerta">
              O Google Drive não está configurado neste servidor. Os documentos ficam pendentes e podem ser anexados
              na ficha depois.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <h2 className={tituloPainel}>Exigidos para os cursos escolhidos</h2>
                <p className="text-suave">
                  Anexe o que tiver em mãos (PDF ou foto). O que faltar fica <b className="text-alerta">pendente</b> na
                  ficha. Os arquivos vão para a pasta do aluno no Drive ao salvar.
                </p>
              </div>
              <ul className="flex flex-col divide-y divide-[#eef1f6]">
                {exigidos.map((e) => {
                  const escolhido = e.tipos.find((t) => anexos[t]?.length);
                  const naFicha = e.tipos.find((t) => jaNaFicha.has(t));
                  const tipoAtual = escolhaExigencia[e.id] ?? e.tipos[0];
                  return (
                    <Soltar
                      as="li"
                      key={e.id}
                      aoSoltar={(l) => anexar(escolhido ?? tipoAtual, l)}
                      texto={`Solte para anexar: ${nomeTipo(escolhido ?? tipoAtual)}`}
                      className="group flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <span>
                        <b>{e.nome}</b>
                        {e.tipos.length > 1 && (
                          <span className="block text-sm text-suave">Serve um destes: {e.tipos.map(nomeTipo).join(", ")}</span>
                        )}
                      </span>
                      {!escolhido && naFicha ? (
                        <span className="font-semibold text-sucesso">✓ Já está na ficha ({nomeTipo(naFicha)})</span>
                      ) : escolhido ? (
                        <ArquivoEscolhido
                          rotulo={`${nomeTipo(escolhido)}: ${descreverArquivos(anexos[escolhido])}`}
                          documento={nomeTipo(escolhido)}
                          aoTirar={() => tirarAnexo(escolhido)}
                          aoSomar={(l) => anexar(escolhido, l)}
                        />
                      ) : (
                        <span className="flex flex-wrap items-center justify-end gap-2">
                          <span className="font-semibold text-alerta">Pendente</span>
                          {e.tipos.length > 1 && (
                            <select
                              aria-label={`Qual documento para ${e.nome}`}
                              value={tipoAtual}
                              onChange={(ev) => setEscolhaExigencia((s) => ({ ...s, [e.id]: ev.target.value }))}
                              className={`${campo} h-10 w-auto`}
                            >
                              {e.tipos.map((t) => (
                                <option key={t} value={t}>
                                  {nomeTipo(t)}
                                </option>
                              ))}
                            </select>
                          )}
                          <EscolherArquivo aoEscolher={(l) => anexar(tipoAtual, l)} documento={nomeTipo(tipoAtual)} />
                        </span>
                      )}
                    </Soltar>
                  );
                })}
                {exigidos.length === 0 && (
                  <li className="py-2 text-suave">Nenhum documento exigido para os cursos escolhidos.</li>
                )}
              </ul>
              <details className="border-t border-[#eef1f6] pt-4">
                <summary className="cursor-pointer font-semibold text-azul">Outros documentos (opcional)</summary>
                <ul className="mt-2 flex flex-col divide-y divide-[#eef1f6]">
                  {tipos
                    .filter((t) => !tiposExigidos.has(t.id))
                    .map((t) => (
                      <Soltar
                        as="li"
                        key={t.id}
                        aoSoltar={(l) => anexar(t.id, l)}
                        texto={`Solte para anexar: ${t.nome}`}
                        className="group flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        {t.nome}
                        {anexos[t.id]?.length ? (
                          <ArquivoEscolhido
                            rotulo={descreverArquivos(anexos[t.id])}
                            documento={t.nome}
                            aoTirar={() => tirarAnexo(t.id)}
                            aoSomar={(l) => anexar(t.id, l)}
                          />
                        ) : (
                          <EscolherArquivo aoEscolher={(l) => anexar(t.id, l)} documento={t.nome} />
                        )}
                      </Soltar>
                    ))}
                </ul>
              </details>
            </>
          )}
        </fieldset>

        {/* Etapa 5: revisão */}
        <fieldset hidden={etapa !== 4} className={`${painel} flex flex-col gap-3`}>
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
            <dd>{formatarMoeda(total)}</dd>
            <dt className="text-suave">Documentos</dt>
            <dd>
              {qtdAnexos} anexado{qtdAnexos === 1 ? "" : "s"}
              {pendentesAgora > 0 && <span className="font-semibold text-alerta"> · {pendentesAgora} pendente{pendentesAgora > 1 ? "s" : ""}</span>}
            </dd>
          </dl>
          <label className={`${rotulo} mt-2`}>
            Observações sobre o aluno
            <textarea
              name="observacao"
              maxLength={2000}
              rows={3}
              placeholder="Opcional: combinados, contatos, situações especiais…"
              className={`${campo} h-auto py-2.5`}
            />
          </label>
        </fieldset>

        {(aviso || erro) && (
          <p role="alert" className="rounded-xl bg-perigo-claro p-3 font-semibold text-perigo">
            {aviso ?? erro}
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
            <button key="proximo" type="button" onClick={avancar} className={botaoPrimario}>
              Próximo: {ETAPAS[etapa + 1].toLowerCase()}
            </button>
          ) : (
            <button key="salvar" type="submit" data-salvar="sim" disabled={salvando} className={botaoPrimario}>
              {salvando ? "Salvando…" : mesclado ? "Salvar novo curso" : "Salvar cadastro"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function descreverArquivos(lista: File[]) {
  return lista.length === 1 ? lista[0].name : `${lista.length} arquivos`;
}

// Etapa Documentos: só ícones, como na ficha. Seta = anexar (ou mais um arquivo), lixeira = tirar o que foi escolhido,
// certinho = anexado (os nomes dos arquivos ficam no balão).
function EscolherArquivo({
  aoEscolher,
  documento,
  mais = false,
}: {
  aoEscolher: (arquivos: File[]) => void;
  documento: string;
  mais?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const texto = mais ? "Anexar mais um arquivo" : "Anexar arquivo";
  return (
    <>
      <input
        ref={entrada}
        type="file"
        hidden
        multiple
        accept={ACEITA_DOCUMENTO}
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          if (lista.length) aoEscolher(lista);
          e.target.value = "";
        }}
      />
      <Dica texto={texto}>
        <button type="button" onClick={() => entrada.current?.click()} aria-label={`${texto}: ${documento}`} className={botaoIconeLista}>
          <Icone d={ICONES.enviar} />
        </button>
      </Dica>
    </>
  );
}

function ArquivoEscolhido({
  rotulo,
  documento,
  aoTirar,
  aoSomar,
}: {
  rotulo: string;
  documento: string;
  aoTirar: () => void;
  aoSomar: (arquivos: File[]) => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <EscolherArquivo aoEscolher={aoSomar} documento={documento} mais />
      <span className="acoes-hover flex">
        <Dica texto="Tirar o arquivo">
          <button
            type="button"
            onClick={aoTirar}
            aria-label={`Tirar o arquivo de ${documento}`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-perigo hover:bg-perigo-claro focus-visible:outline-2 focus-visible:outline-perigo"
          >
            <Icone d={ICONES.lixeira} />
          </button>
        </Dica>
      </span>
      <Dica texto={rotulo} lado="esquerda">
        <span tabIndex={0} aria-label={`Anexado: ${rotulo}`} className="flex h-9 w-9 items-center justify-center rounded-full text-sucesso">
          <Icone d={ICONES.certo} />
        </span>
      </Dica>
    </span>
  );
}
