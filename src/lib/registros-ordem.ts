// Ordem dos Registros: da notificação mais nova para a mais antiga, contando o horário. O aviso só guarda o dia em que
// começou; a hora vem do histórico (cadastro do aluno, conclusão marcada...) ou da criação do lembrete. Aviso que nasce
// do calendário (aniversário, prazo) ou de data lançada em outro dia não tem hora e fica no fim daquele dia.

export const CAMPOS = ["data_inicio", "data_conclusao", "certificado_solicitado_em", "certificado_chegou_em"] as const;
type Campo = (typeof CAMPOS)[number];
type Datas = Partial<Record<Campo, string | null>>;

/** Data da matrícula que faz cada tipo de aviso começar. */
const CAMPO_DO_TIPO: Record<string, Campo> = {
  documentos: "data_inicio",
  liberar_login: "data_inicio",
  data_prova: "data_inicio",
  solicitar_certificado: "data_conclusao",
  aguardando_certificado: "certificado_solicitado_em",
  entregar_certificado: "certificado_chegou_em",
};

/** antes = null na inclusão. "id" é o da matrícula, do aluno (novo_aluno) ou do lembrete. */
export type Evento = { id: string; em: string; aluno?: true; lembrete?: true; antes?: Datas | null; depois?: Datas };
export type Horarios = Map<string, string>;

const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Eventos do mais antigo para o mais novo: data marcada de novo no mesmo dia vale a última vez. */
export function montarHorarios(eventos: Evento[]): Horarios {
  const mapa: Horarios = new Map();
  for (const e of eventos) {
    const d = dia.format(new Date(e.em));
    if (e.aluno) mapa.set(`novo_aluno|${e.id}|${d}`, e.em);
    if (e.lembrete) mapa.set(`lembrete|${e.id}|${d}`, e.em);
    for (const c of CAMPOS) {
      if (e.depois?.[c] === d && e.antes?.[c] !== d) mapa.set(`${c}|${e.id}|${d}`, e.em);
    }
  }
  return mapa;
}

/** Momento em que o aviso começou (ISO), ou null quando só se sabe o dia. */
export function horarioDoAviso(h: Horarios, a: { chave: string; tipo: string; desde: string }): string | null {
  const id = a.chave.match(UUID)?.[0];
  return (id && h.get(`${CAMPO_DO_TIPO[a.tipo] ?? a.tipo}|${id}|${a.desde}`)) || null;
}

export function maisRecente(a: { desde: string; hora: string | null; aluno: string }, b: { desde: string; hora: string | null; aluno: string }): number {
  return (
    b.desde.localeCompare(a.desde) ||
    (b.hora ? Date.parse(b.hora) : 0) - (a.hora ? Date.parse(a.hora) : 0) ||
    a.aluno.localeCompare(b.aluno, "pt-BR")
  );
}
