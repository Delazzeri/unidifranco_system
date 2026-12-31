import type { Origem } from "@/components/campo-como-conheceu";
import type { ChaveMensagem, Etapa } from "@/lib/leads";

export type Lead = {
  id: string;
  nome: string;
  telefone: string | null;
  cursoId: string | null;
  curso: string | null;
  origemId: string | null;
  detalheId: string | null;
  indicacao: string | null;
  indicadoPorId: string | null;
  origem: string | null;
  vendedorId: string | null;
  vendedor: string | null;
  poloId: string | null;
  polo: string | null;
  observacao: string | null;
  retorno: string | null;
  situacao: Etapa;
  motivo: string | null;
  motivoNome: string | null;
  alunoId: string | null;
  /** Lead que nasceu de um ex-aluno: o que concluiu, quando, e o próximo curso a oferecer. */
  exAlunoId: string | null;
  fez: { curso: string; quando: string | null }[];
  oferecer: string | null;
  criadoEm: string;
  etapaEm: string;
  ultimoContato: string;
  parcelas: number | null;
  valorParcela: number | null;
  formas: string[];
  autor: string | null;
};

type Opcao = { id: string; nome: string };
export type Opcoes = {
  cursos: Opcao[];
  origens: Origem[];
  vendedores: Opcao[];
  polos: Opcao[];
  motivos: (Opcao & { pede_texto: boolean })[];
  modelos: { chave: ChaveMensagem; texto: string }[];
  /** Exigências do cadastro; cursos null = vale para todos. */
  documentos: { nome: string; cursos: string[] | null }[];
  atendente: string;
  meuVendedorId: string | null;
};
