import Link from "next/link";
import { formatarMoeda } from "@/lib/formatos";
import { nomeDoMes } from "@/lib/financeiro";
import { painel, tituloPainel } from "@/components/estilos";
import { EscolherMes } from "./mes";

export type Resumo = {
  recebido: number;
  liquido: number;
  cartao_sem_taxa: number;
  a_receber: number;
  atrasado: number;
  atrasado_n: number;
  conferir: number;
  conferir_n: number;
  sem_data_n: number;
  despesas_pagas: number;
  repasses: number;
  despesas_abertas: number;
  despesas_vencidas_n: number;
  categorias: { nome: string; previsto: number; pago: number }[];
};

function Numero({ titulo, valor, nota, cor = "text-tinta" }: { titulo: string; valor: number; nota?: string; cor?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-sm font-semibold text-suave">{titulo}</span>
      <span className={`font-titulo text-2xl font-semibold tabular-nums ${cor}`}>{formatarMoeda(valor)}</span>
      {nota && <span className="text-sm text-suave">{nota}</span>}
    </div>
  );
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function PainelResumo({ r, mes }: { r: Resumo; mes: string }) {
  const taxas = r.recebido - r.liquido;
  const saiu = r.despesas_pagas + r.repasses;
  const saldo = r.liquido - saiu;

  const avisos = [
    r.atrasado_n > 0 && { href: "/financeiro/recebimentos?situacao=atrasada", texto: plural(r.atrasado_n, "parcela atrasada", "parcelas atrasadas"), valor: r.atrasado, cor: "text-perigo" },
    r.conferir_n > 0 && { href: "/financeiro/recebimentos?situacao=conferir", texto: `${plural(r.conferir_n, "boleto antigo", "boletos antigos")} para conferir`, valor: r.conferir, cor: "text-alerta" },
    r.sem_data_n > 0 && { href: "/financeiro/recebimentos?situacao=sem_data", texto: `${plural(r.sem_data_n, "parcela", "parcelas")} sem vencimento`, valor: null, cor: "text-suave" },
    r.despesas_vencidas_n > 0 && { href: "/financeiro/despesas?situacao=vencida", texto: plural(r.despesas_vencidas_n, "conta vencida para pagar", "contas vencidas para pagar"), valor: null, cor: "text-perigo" },
    r.cartao_sem_taxa > 0 && { href: "/financeiro/ajustes", texto: `${plural(r.cartao_sem_taxa, "venda no cartão", "vendas no cartão")} sem a porcentagem do banco`, valor: null, cor: "text-alerta" },
  ].filter((a) => a !== false);

  return (
    <>
      <EscolherMes mes={mes} href={(m) => `/financeiro?mes=${m}`} />

      <section data-tour="resumo-financeiro" className={`${painel} grid gap-5 sm:grid-cols-3`}>
        <Numero
          titulo="Entrou"
          valor={r.liquido}
          cor="text-sucesso"
          nota={taxas > 0 ? `${formatarMoeda(r.recebido)} menos ${formatarMoeda(taxas)} de taxas` : undefined}
        />
        <Numero titulo="Saiu" valor={saiu} nota={r.repasses > 0 ? `${formatarMoeda(r.despesas_pagas)} de despesas e ${formatarMoeda(r.repasses)} de repasse` : undefined} />
        <Numero titulo={saldo < 0 ? "Faltou" : "Sobrou"} valor={Math.abs(saldo)} cor={saldo < 0 ? "text-perigo" : "text-marinho"} />
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className={`${painel} flex flex-col gap-3`}>
          <h2 className={tituloPainel}>Ainda em aberto em {nomeDoMes(mes)}</h2>
          <div className="grid grid-cols-2 gap-4">
            <Numero titulo="A receber" valor={r.a_receber} />
            <Numero titulo="A pagar" valor={r.despesas_abertas} />
          </div>
          {avisos.length > 0 && (
            <ul className="flex flex-col divide-y divide-[#eef1f6] border-t border-[#eef1f6]">
              {avisos.map((a) => (
                <li key={a.href + a.texto}>
                  <Link href={a.href} className="flex justify-between gap-3 py-2.5 font-semibold hover:underline">
                    <span className={a.cor}>{a.texto}</span>
                    {a.valor !== null && <span className="tabular-nums">{formatarMoeda(a.valor)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${painel} flex flex-col gap-3`}>
          <h2 className={tituloPainel}>Despesas por categoria</h2>
          {r.categorias.length === 0 ? (
            <p className="text-suave">Nenhuma despesa neste mês.</p>
          ) : (
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-right text-sm text-suave">
                  <th className="pb-1 text-left font-semibold">Categoria</th>
                  <th className="pb-1 font-semibold">Previsto</th>
                  <th className="pb-1 font-semibold">Pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6]">
                {r.categorias.map((c) => (
                  <tr key={c.nome} className="text-right">
                    <td className="py-2 text-left">{c.nome}</td>
                    <td className="py-2 text-suave">{formatarMoeda(c.previsto)}</td>
                    <td className={`py-2 font-semibold ${c.pago > c.previsto && c.previsto > 0 ? "text-perigo" : ""}`}>{formatarMoeda(c.pago)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}
