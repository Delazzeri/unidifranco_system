// Tipos de notificação do sino (dentro do sistema). Puro: usado no servidor e no navegador.
// `padrao` = recebe quando o usuário ainda não escolheu nada em Notificações.

import { TIPOS, type TipoPendencia } from "@/lib/acompanhamento";

export type TipoAviso = "aniversario" | TipoPendencia;

export const TIPOS_AVISO: Record<TipoAviso, { rotulo: string; descricao: string; cor: string; padrao: boolean }> = {
  aniversario: {
    rotulo: "Aniversário",
    descricao: "Aluno faz aniversário hoje (com botão para mandar os parabéns pelo WhatsApp).",
    cor: "bg-[#f0eaf8] text-[#5b2a8c]",
    padrao: true,
  },
  documentos: { ...TIPOS.documentos, descricao: "Faltam documentos exigidos para o curso.", padrao: true },
  liberar_login: { ...TIPOS.liberar_login, descricao: "Matriculado e o login na plataforma ainda não foi liberado.", padrao: true },
  plataforma_acabando: { ...TIPOS.plataforma_acabando, descricao: "O acesso à plataforma termina em até 30 dias.", padrao: true },
  prazo_vencido: { ...TIPOS.prazo_vencido, descricao: "Passou do prazo máximo para concluir.", padrao: true },
  prazo_perto: { ...TIPOS.prazo_perto, descricao: "O prazo máximo vence em até 30 dias.", padrao: true },
  pode_concluir: { ...TIPOS.pode_concluir, descricao: "Já atingiu o prazo mínimo e pode concluir.", padrao: true },
  solicitar_certificado: { ...TIPOS.solicitar_certificado, descricao: "Concluiu e o certificado ainda não foi solicitado.", padrao: true },
  aguardando_certificado: { ...TIPOS.aguardando_certificado, descricao: "Certificado solicitado, esperando chegar.", padrao: false },
  entregar_certificado: { ...TIPOS.entregar_certificado, descricao: "O certificado chegou: avisar o aluno e entregar.", padrao: true },
};

/** Dias de atraso em que o aniversário ainda fica no sino; depois vira "Não feito" em Registros. */
export const ANIVERSARIO_DIAS_ABERTO = 3;

export const LISTA_TIPOS_AVISO = Object.keys(TIPOS_AVISO) as TipoAviso[];

export function tipoAvisoValido(t: string): t is TipoAviso {
  return t in TIPOS_AVISO;
}

/** Aviso pronto para o sino (sem dados além do necessário para agir). */
export type Aviso = {
  chave: string;
  tipo: TipoAviso;
  alunoId: string;
  matriculaId: string | null;
  nome: string;
  /** Resumo curto, usado no balão e no registro. Ex.: "Aniversário de João da Silva". */
  titulo: string;
  detalhe: string;
  /** Desde quando o aviso vale ("aaaa-mm-dd"). */
  desde: string;
  /** Dias desde `desde` (0 = novo hoje; mais que 0 = atrasado). */
  atraso: number;
  /** Link do WhatsApp com a mensagem pronta, ou null (sem telefone ou tipo sem mensagem). */
  whatsapp: string | null;
};

function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

// Mensagens prontas; o usuário ainda pode editar no WhatsApp antes de enviar.
function mensagem(tipo: TipoAviso, nome: string, curso: string, detalhe: string, atraso: number): string | null {
  const n = primeiroNome(nome);
  switch (tipo) {
    case "aniversario":
      if (atraso > 0) {
        return `Olá, ${n}! A equipe UniDiFranco passou para desejar um feliz aniversário, mesmo que com uns dias de atraso! Que seu novo ano seja cheio de conquistas. 🎉`;
      }
      return `Olá, ${n}! A equipe UniDiFranco deseja um feliz aniversário! Que seu novo ano seja cheio de conquistas. 🎉`;
    case "documentos":
      return `Olá, ${n}! Aqui é da UniDiFranco. Para seguir com seu curso (${curso}), ainda precisamos de: ${detalhe.replace(/^Falta: /, "")}. Pode enviar por aqui mesmo.`;
    case "plataforma_acabando":
      return `Olá, ${n}! Aqui é da UniDiFranco. Passando para avisar sobre o seu acesso à plataforma do curso ${curso}: ${detalhe.toLowerCase()}.`;
    case "prazo_vencido":
    case "prazo_perto":
      return `Olá, ${n}! Aqui é da UniDiFranco. Passando para lembrar do prazo para concluir o curso ${curso}. Podemos ajudar no que faltar?`;
    case "pode_concluir":
      return `Olá, ${n}! Aqui é da UniDiFranco. Você já pode concluir o curso ${curso}. Vamos combinar os próximos passos?`;
    case "entregar_certificado":
      return `Olá, ${n}! Aqui é da UniDiFranco. Seu certificado do curso ${curso} chegou! Vamos combinar a retirada?`;
    default:
      return null;
  }
}

export function linkWhatsApp(telefone: string | null, texto: string | null): string | null {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (!texto || d.length < 10 || d.length > 11) return null;
  return `https://wa.me/55${d}?text=${encodeURIComponent(texto)}`;
}

export function montarAviso(p: {
  chave: string;
  tipo: TipoAviso;
  alunoId: string;
  matriculaId: string | null;
  nome: string;
  curso: string;
  detalhe: string;
  desde: string;
  atraso: number;
  telefone: string | null;
}): Aviso {
  const titulo = p.tipo === "aniversario" ? `Aniversário de ${p.nome}` : `${TIPOS_AVISO[p.tipo].rotulo}: ${p.nome}`;
  return {
    chave: p.chave,
    tipo: p.tipo,
    alunoId: p.alunoId,
    matriculaId: p.matriculaId,
    nome: p.nome,
    titulo,
    detalhe: p.curso ? `${p.curso} · ${p.detalhe}` : p.detalhe,
    desde: p.desde,
    atraso: p.atraso,
    whatsapp: linkWhatsApp(p.telefone, mensagem(p.tipo, p.nome, p.curso, p.detalhe, p.atraso)),
  };
}

/** Último aniversário até `hoje` (inclusive), "aaaa-mm-dd". Quem nasceu em 29/02 comemora em 28/02 nos anos comuns. */
export function ultimoAniversario(nascimento: string, hoje: string): string {
  const em = (ano: number) => {
    const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
    const md = nascimento.slice(5) === "02-29" && !bissexto ? "02-28" : nascimento.slice(5);
    return `${ano}-${md}`;
  };
  const ano = Number(hoje.slice(0, 4));
  return em(ano) <= hoje ? em(ano) : em(ano - 1);
}

/** Faz aniversário em `hoje` ("aaaa-mm-dd")? */
export function fazAniversario(nascimento: string, hoje: string): boolean {
  return ultimoAniversario(nascimento, hoje) === hoje;
}

/** Dias entre duas datas "aaaa-mm-dd" (nunca negativo). */
export function diasDesde(de: string, ate: string): number {
  return Math.max(0, Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000));
}
