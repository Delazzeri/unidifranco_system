import { formatarMoeda } from "@/lib/formatos";
import { preverRepasse, type ValorRepasse } from "@/lib/repasse";

/** Logo abaixo da instituição: quanto a escola paga a ela. Só no sistema, nunca em papel. */
export function PreviaRepasse({
  valores,
  instituicaoId,
  modo,
  cursos,
}: {
  valores: ValorRepasse[];
  instituicaoId: string;
  modo: string;
  /** Lista completa de cursos; quantidade 0 = não escolhido. */
  cursos: { id: string; nome: string; quantidade: number }[];
}) {
  if (!instituicaoId || !modo || !cursos.some((c) => c.quantidade > 0)) return null;
  const { total, semValor } = preverRepasse(valores, instituicaoId, modo === "prova_unica", cursos);
  return (
    <span className="text-sm font-normal text-suave print:hidden" aria-live="polite">
      Repasse: {total > 0 || semValor === 0 ? <b className="text-perigo">− {formatarMoeda(total)}</b> : <b className="text-alerta">sem valor definido</b>}
      {total > 0 && semValor > 0 && " (há curso sem valor definido)"}
    </span>
  );
}
