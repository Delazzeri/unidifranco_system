// Tipos de notificação do sino (dentro do sistema). Puro: usado no servidor e no navegador.
// `padrao` = recebe quando o usuário ainda não escolheu nada em Notificações.

import { TIPOS, type TipoPendencia } from "@/lib/acompanhamento";

export { ANIVERSARIO_DIAS_ABERTO, diasDesde, fazAniversario, ultimoAniversario } from "@/lib/aniversario";

export type TipoAviso = "aniversario" | "novo_aluno" | "lembrete" | "interessado" | "conta_pagar" | TipoPendencia;

/** Dias que o aviso de novo aluno fica no sino (depois some sozinho, sem virar atrasado). */
export const NOVO_ALUNO_DIAS_ABERTO = 3;

export const TIPOS_AVISO: Record<TipoAviso, { rotulo: string; descricao: string; cor: string; padrao: boolean }> = {
  aniversario: {
    rotulo: "Aniversário",
    descricao: "Aluno faz aniversário hoje (com botão para mandar os parabéns pelo WhatsApp).",
    cor: "bg-[#f0eaf8] text-[#5b2a8c]",
    padrao: true,
  },
  novo_aluno: {
    rotulo: "Novo aluno",
    descricao: "Alguém da equipe cadastrou um aluno (aviso no sino e no aparelho; quem cadastrou não recebe).",
    cor: "bg-azul-claro text-azul",
    // Desligado para todos no início: os alunos antigos ainda estão sendo cadastrados.
    padrao: false,
  },
  lembrete: {
    rotulo: "Lembrete",
    descricao: "Lembretes criados pela equipe (na ficha ou no sino), no dia marcado.",
    cor: "bg-[#fff1cc] text-[#7a4f00]",
    padrao: true,
  },
  interessado: {
    rotulo: "Falar com lead",
    descricao: "Chegou o dia marcado, lead novo sem contato há 1 dia ou parado há 3 dias. Vai só para o responsável; sem responsável, para todos.",
    cor: "bg-[#e3f4ec] text-[#1d6b45]",
    padrao: true,
  },
  conta_pagar: {
    rotulo: "Conta para pagar",
    descricao: "Despesa que vence em até 3 dias, vence hoje ou já venceu.",
    cor: "bg-perigo-claro text-perigo",
    padrao: true,
  },
  documentos: { ...TIPOS.documentos, descricao: "Faltam documentos exigidos para o curso.", padrao: true },
  liberar_login: { ...TIPOS.liberar_login, descricao: "Matriculado e o login na plataforma ainda não foi liberado.", padrao: true },
  data_prova: { ...TIPOS.data_prova, descricao: "Prova única sem a data da prova preenchida na matrícula.", padrao: true },
  prova_proxima: {
    ...TIPOS.prova_proxima,
    descricao: "Prova única daqui a uma semana (com mensagem pronta para lembrar o aluno pelo WhatsApp).",
    padrao: true,
  },
  retirada_agendada: {
    ...TIPOS.retirada_agendada,
    descricao: "O aluno pré-agendou a retirada do certificado: avisa de 7 dias antes até o dia.",
    padrao: true,
  },
  plataforma_acabando: { ...TIPOS.plataforma_acabando, descricao: "O acesso à plataforma termina em até 30 dias.", padrao: true },
  prazo_vencido: { ...TIPOS.prazo_vencido, descricao: "Passou do prazo máximo para concluir.", padrao: true },
  prazo_perto: { ...TIPOS.prazo_perto, descricao: "O prazo máximo vence em até 30 dias.", padrao: true },
  pode_concluir: { ...TIPOS.pode_concluir, descricao: "Já atingiu o prazo mínimo e pode concluir.", padrao: true },
  solicitar_certificado: { ...TIPOS.solicitar_certificado, descricao: "Concluiu e o certificado ainda não foi solicitado.", padrao: true },
  aguardando_certificado: { ...TIPOS.aguardando_certificado, descricao: "Certificado solicitado, esperando chegar.", padrao: false },
  entregar_certificado: { ...TIPOS.entregar_certificado, descricao: "O certificado chegou: avisar o aluno e entregar.", padrao: true },
};


export const LISTA_TIPOS_AVISO = Object.keys(TIPOS_AVISO) as TipoAviso[];

export function tipoAvisoValido(t: string): t is TipoAviso {
  return t in TIPOS_AVISO;
}

/** Aviso pronto para o sino (sem dados além do necessário para agir). */
export type Aviso = {
  chave: string;
  tipo: TipoAviso;
  /** null = lembrete sem aluno. */
  alunoId: string | null;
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
  /** Para onde "Abrir" leva quando não há ficha de aluno (ex.: lead). */
  link?: string;
  /** Conta que vence hoje: o balão aparece de novo, mesmo já visto nos dias antes. */
  venceHoje?: boolean;
  /** Lead: conta do responsável; só ela recebe no sino e no resumo (sem valor = todos). */
  paraId?: string;
  /** Novo aluno: quem cadastrou (esse usuário não recebe o aviso). */
  autorId?: string;
};

function primeiroNome(nome: string) {
  const p = nome.trim().split(/\s+/)[0] ?? "";
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

const ANIVERSARIO = [
  "Feliz aniversário! 🥳",
  "Que seu novo ciclo seja repleto de aprendizados, novas conquistas, sonhos realizados e muitas alegrias!",
  "Desejamos que cada dia seja uma oportunidade de crescer, descobrir e construir um futuro cheio de possibilidades.",
  "Parabéns! Com carinho, equipe UniDiFranco 💙",
].join("\n\n");

// Mensagens prontas; o usuário ainda pode editar no WhatsApp antes de enviar.
function mensagem(tipo: TipoAviso, nome: string, curso: string, detalhe: string): string | null {
  const n = primeiroNome(nome);
  switch (tipo) {
    case "aniversario":
      // Texto escolhido pelo usuário (26/12/2026); vai junto com a imagem public/whatsapp/aniversario.png.
      return ANIVERSARIO;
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
  // api.whatsapp.com em vez de wa.me: o wa.me estragava emojis (🥳 virava ◆?) ao abrir no WhatsApp do computador.
  return `https://api.whatsapp.com/send?phone=55${d}&text=${encodeURIComponent(texto)}`;
}

/** Lembrete da prova única. Ex.: "Olá, João! ... sua prova no dia 15/01/2027, no formato presencial." */
export function mensagemProva(nome: string, data: string, formato: "online" | "presencial" | null): string {
  const [a, m, d] = data.split("-");
  return `Olá, ${primeiroNome(nome)}! Aqui é da UniDiFranco. Passando para lembrar sobre sua prova no dia ${d}/${m}/${a}${formato ? `, no formato ${formato}` : ""}.`;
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
  prova?: { data: string; formato: "online" | "presencial" | null };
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
    whatsapp: linkWhatsApp(p.telefone, p.prova ? mensagemProva(p.nome, p.prova.data, p.prova.formato) : mensagem(p.tipo, p.nome, p.curso, p.detalhe)),
  };
}
