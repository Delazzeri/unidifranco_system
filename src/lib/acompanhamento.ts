// Regras do acompanhamento: a partir das matrículas e pendências, decide o que
// precisa de ação. Puro (sem banco), para poder ser testado isoladamente.
// Datas no formato do banco ("aaaa-mm-dd"); "hoje" é o dia em São Paulo.

export const TIPOS = {
  documentos: { rotulo: "Documentos pendentes", cor: "bg-alerta-claro text-alerta" },
  liberar_login: { rotulo: "Liberar login", cor: "bg-[#eceefb] text-marinho" },
  data_prova: { rotulo: "Marcar data da prova", cor: "bg-[#eceefb] text-marinho" },
  prova_proxima: { rotulo: "Prova em 7 dias", cor: "bg-[#fff1cc] text-[#7a4f00]" },
  retirada_agendada: { rotulo: "Retirada agendada", cor: "bg-[#f0eaf8] text-[#5b2a8c]" },
  plataforma_acabando: { rotulo: "Acesso à plataforma acabando", cor: "bg-alerta-claro text-alerta" },
  prazo_vencido: { rotulo: "Prazo máximo vencido", cor: "bg-perigo-claro text-perigo" },
  prazo_perto: { rotulo: "Prazo máximo em 30 dias", cor: "bg-perigo-claro text-perigo" },
  pode_concluir: { rotulo: "Prazo mínimo atingido", cor: "bg-azul-claro text-azul" },
  solicitar_certificado: { rotulo: "Solicitar certificado", cor: "bg-azul-claro text-azul" },
  aguardando_certificado: { rotulo: "Aguardando certificado", cor: "bg-[#f1f2f5] text-suave" },
  entregar_certificado: { rotulo: "Certificado para entregar", cor: "bg-sucesso-claro text-sucesso" },
} as const;

export type TipoPendencia = keyof typeof TIPOS;

export type AcaoRapida = "liberar_login" | "concluir" | "solicitado" | "chegou" | "entregue";

export const ACOES: Record<AcaoRapida, string> = {
  liberar_login: "Liberar login hoje",
  concluir: "Marcar concluído hoje",
  solicitado: "Solicitado hoje",
  chegou: "Chegou hoje",
  entregue: "Entregue hoje",
};

export type MatriculaAcomp = {
  id: string;
  aluno_id: string;
  aluno_nome: string;
  curso: string;
  polo_id: string | null;
  polo: string | null;
  status: "matriculado" | "em_curso" | "concluido" | "certificado_retirado" | "trancado" | "abandono" | "cancelado";
  data_inicio: string;
  liberacao_login: string | null;
  periodo_plataforma_meses: number | null;
  prazo_min_conclusao: string | null;
  prazo_max_conclusao: string | null;
  data_conclusao: string | null;
  certificado_solicitado_em: string | null;
  certificado_chegou_em: string | null;
  /** Prova única (sem plataforma): data e formato da prova. */
  prova_unica?: boolean;
  data_prova?: string | null;
  provas?: "online" | "presencial" | null;
  /** Dia combinado para o aluno retirar o certificado (pode ser no futuro). */
  retirada_agendada?: string | null;
};

export type Item = {
  chave: string;
  tipo: TipoPendencia;
  matricula: MatriculaAcomp;
  detalhe: string;
  /** Desde quando o aviso vale ("aaaa-mm-dd"): base do "atrasado há X dias" em Registros. */
  desde: string;
  /** Ordena: menor = mais urgente. */
  ordem: number;
  acao?: AcaoRapida;
  /** Lembrete da prova: data e formato, para a mensagem pronta do WhatsApp. */
  prova?: { data: string; formato: "online" | "presencial" | null };
};

function dias(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}

/** Soma meses a uma data, sem passar do último dia do mês (31/01 + 1 = 28/02). */
export function somarMeses(data: string, meses: number): string {
  const [a, m, d] = data.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}

function menosDias(data: string, n: number): string {
  return new Date(Date.parse(`${data}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
}

function br(data: string): string {
  const [a, m, d] = data.split("-");
  return `${d}/${m}/${a}`;
}

function quando(n: number): string {
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n > 0) return `em ${n} dias`;
  if (n === -1) return "ontem";
  return `há ${-n} dias`;
}

export function calcularPendencias(
  matriculas: MatriculaAcomp[],
  documentosFaltando: Map<string, string[]>, // matricula_id → nomes
  hoje: string,
): Item[] {
  const itens: Item[] = [];
  const add = (tipo: TipoPendencia, m: MatriculaAcomp, detalhe: string, ordem: number, desde: string, acao?: AcaoRapida) =>
    itens.push({ chave: `${tipo}-${m.id}`, tipo, matricula: m, detalhe, desde: desde > hoje ? hoje : desde, ordem, acao });

  for (const m of matriculas) {
    if (m.status === "cancelado" || m.status === "trancado" || m.status === "abandono") continue;
    const ativa = m.status === "matriculado" || m.status === "em_curso";

    const faltando = documentosFaltando.get(m.id) ?? [];
    if (faltando.length > 0 && m.status !== "certificado_retirado") {
      add("documentos", m, `Falta: ${faltando.join(", ")}`, 50, m.data_inicio);
    }

    // Prova única (ou 0 meses de plataforma): sem login para liberar.
    if (m.status === "matriculado" && !m.liberacao_login && !m.prova_unica && m.periodo_plataforma_meses !== 0) {
      add("liberar_login", m, `Matriculado em ${br(m.data_inicio)}, login ainda não liberado`, 40 + Math.max(0, 30 - dias(m.data_inicio, hoje)), m.data_inicio, "liberar_login");
    }

    // Prova única sem data: fica pendente até alguém preencher a data da prova na matrícula.
    if (ativa && m.prova_unica && !m.data_prova) {
      add("data_prova", m, `Matriculado em ${br(m.data_inicio)}, data da prova ainda não informada`, 45, m.data_inicio);
    }

    // Prova única: lembrar o aluno uma semana antes (some depois do dia da prova).
    if (ativa && m.prova_unica && m.data_prova) {
      const n = dias(hoje, m.data_prova);
      if (n >= 0 && n <= 7) {
        itens.push({
          // A data entra na chave: prova remarcada gera um aviso novo, mesmo que o anterior tenha sido feito.
          chave: `prova_proxima-${m.id}-${m.data_prova}`,
          tipo: "prova_proxima",
          matricula: m,
          detalhe: `Prova ${quando(n)} (${br(m.data_prova)})${m.provas ? `, ${m.provas}` : ""}`,
          desde: menosDias(m.data_prova, 7),
          ordem: 5 + n,
          prova: { data: m.data_prova, formato: m.provas ?? null },
        });
      }
    }

    if (ativa && m.liberacao_login && m.periodo_plataforma_meses) {
      const fim = somarMeses(m.liberacao_login, m.periodo_plataforma_meses);
      const n = dias(hoje, fim);
      if (n <= 30) {
        add("plataforma_acabando", m, n < 0 ? `Acesso acabou em ${br(fim)}` : `Acesso termina ${quando(n)} (${br(fim)})`, 20 + n, menosDias(fim, 30));
      }
    }

    if (ativa && m.prazo_max_conclusao) {
      const n = dias(hoje, m.prazo_max_conclusao);
      if (n < 0) add("prazo_vencido", m, `Venceu ${quando(n)} (${br(m.prazo_max_conclusao)})`, n, m.prazo_max_conclusao, "concluir");
      else if (n <= 30) add("prazo_perto", m, `Vence ${quando(n)} (${br(m.prazo_max_conclusao)})`, 10 + n, menosDias(m.prazo_max_conclusao, 30), "concluir");
    }

    if (m.status === "em_curso" && m.prazo_min_conclusao && dias(m.prazo_min_conclusao, hoje) >= 0) {
      const venceLogo = m.prazo_max_conclusao && dias(hoje, m.prazo_max_conclusao) <= 30;
      if (!venceLogo) add("pode_concluir", m, `Prazo mínimo em ${br(m.prazo_min_conclusao)}`, 60, m.prazo_min_conclusao, "concluir");
    }

    // Retirada pré-agendada: avisa de 7 dias antes até o dia (some quando a retirada é marcada, pois a situação muda).
    const agendada = m.status === "concluido" && m.retirada_agendada ? m.retirada_agendada : null;
    if (agendada) {
      const n = dias(hoje, agendada);
      if (n >= 0 && n <= 7) {
        const texto = n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `Daqui ${n} dias`;
        itens.push({
          // A data entra na chave: retirada remarcada gera um aviso novo.
          chave: `retirada_agendada-${m.id}-${agendada}`,
          tipo: "retirada_agendada",
          matricula: m,
          detalhe: `${texto}, pré-agendou para retirar o certificado (${br(agendada)})`,
          desde: menosDias(agendada, 7),
          ordem: 5 + n,
          acao: n === 0 && m.certificado_chegou_em ? "entregue" : undefined,
        });
      }
    }

    if (m.status === "concluido") {
      if (!m.certificado_solicitado_em) {
        add("solicitar_certificado", m, `Concluído em ${m.data_conclusao ? br(m.data_conclusao) : "—"}`, 30, m.data_conclusao ?? hoje, "solicitado");
      } else if (!m.certificado_chegou_em) {
        const n = dias(m.certificado_solicitado_em, hoje);
        add("aguardando_certificado", m, `Solicitado ${quando(-n)} (${br(m.certificado_solicitado_em)})`, 70 - Math.min(n, 60), m.certificado_solicitado_em, "chegou");
      } else if (!agendada || agendada < hoje) {
        // Com retirada já agendada (hoje ou depois), o aviso é o da retirada agendada.
        add("entregar_certificado", m, `Chegou em ${br(m.certificado_chegou_em)}, avisar o aluno`, 25, m.certificado_chegou_em, "entregue");
      }
    }
  }

  return itens.sort((a, b) => a.ordem - b.ordem || a.matricula.aluno_nome.localeCompare(b.matricula.aluno_nome, "pt-BR"));
}
