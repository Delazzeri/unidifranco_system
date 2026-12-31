import Link from "next/link";
import { formatarMoeda } from "@/lib/formatos";
import { nomeDoMes } from "@/lib/financeiro";
import { MINIMO_ALUNOS, MINIMO_LEADS, calcular, type Metricas } from "@/lib/metricas";
import { CartaoMetrica } from "./cartao";

const pct = (v: number) => `${Math.round(v)}%`;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "2027-02" → "fev/2027". */
const mesCurto = (mes: string) => `${nomeDoMes(mes).slice(0, 3)}/${mes.slice(0, 4)}`;
/** Sem centavos, para caber na tabela do celular. */
const redondo = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);

export function PainelMetricas({ m }: { m: Metricas }) {
  const r = calcular(m);
  const real = (v: number) => formatarMoeda(Math.round(v * 100) / 100);
  const volta = r.retorno !== null ? `Cada R$ 1 gasto para trazer aluno já voltou ${real(r.retorno)}.` : undefined;
  const reguaRetorno = {
    bom: "o aluno rende 3 vezes ou mais o que custou",
    medio: "rende de 1 a 3 vezes o que custou",
    ruim: "rende menos do que custou",
  };
  const faltas = [
    m.aquisicao === 0 && { href: "/financeiro/despesas", texto: "Nenhuma despesa de Placas paga neste período" },
    m.sem_pagamento > 0 && { href: "/alunos", texto: `${plural(m.sem_pagamento, "aluno novo", "alunos novos")} sem pagamento preenchido` },
    m.cartao_sem_taxa > 0 && { href: "/financeiro/ajustes", texto: `${plural(m.cartao_sem_taxa, "venda no cartão", "vendas no cartão")} sem a taxa do banco` },
  ].filter((f) => f !== false);

  return (
    <>
      {faltas.length > 0 && (
        <div className="rounded-2xl bg-alerta-claro px-5 py-4">
          <p className="font-semibold text-alerta">Falta preencher para os números ficarem certos:</p>
          <ul className="mt-1">
            {faltas.map((f) => (
              <li key={f.texto}>
                <Link href={f.href} className="underline underline-offset-2 hover:text-azul">
                  {f.texto}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <CartaoMetrica
          titulo="Custo para trazer cada aluno (CAC)"
          valor={r.cac === null ? "—" : real(r.cac)}
          nota={r.cac === null ? "Aparece quando houver aluno novo e despesa de Placas paga." : `${real(m.aquisicao)} para ${plural(m.alunos_novos, "aluno novo", "alunos novos")}`}
          nivel={r.nivelRetorno}
          explicacao={{
            oQueE: "Quanto a escola gastou, em média, para conquistar cada aluno novo.",
            conta: "despesas que trazem alunos (hoje, só Placas) pagas no período ÷ alunos que fizeram a primeira matrícula no período.",
            regua: reguaRetorno,
            obs: `Não existe um custo certo sozinho: ele é comparado com o que o aluno rende. A avaliação aparece a partir de ${MINIMO_ALUNOS} alunos novos. Outras despesas podem entrar em Ajustes, marcando “traz alunos”.`,
          }}
        />
        <CartaoMetrica
          titulo="Quanto cada aluno rende (LTV)"
          valor={r.ltv === null ? "—" : real(r.ltv)}
          nota={r.ltv === null ? "Aparece quando houver aluno novo no período." : [volta, r.aReceber ? `Ainda a receber: ${real(r.aReceber)} por aluno.` : null].filter(Boolean).join(" ")}
          nivel={r.nivelRetorno}
          explicacao={{
            oQueE: "Quanto entrou de verdade, em média, de cada aluno novo até hoje.",
            conta: "o que os alunos novos do período já pagaram, sem a taxa do cartão e do boleto ÷ número desses alunos.",
            regua: reguaRetorno,
            obs: "Começa baixo e sobe conforme os boletos são pagos. O repasse à instituição ainda não é descontado: falta definir o valor por aluno.",
          }}
        />
        <CartaoMetrica
          titulo="Leads que se matriculam"
          valor={r.conversao === null ? "—" : pct(r.conversao)}
          nota={r.conversao === null ? "Aparece quando houver lead novo no período." : `${m.leads_matriculados} de ${plural(m.leads, "lead", "leads")}`}
          nivel={r.nivelConversao}
          explicacao={{
            oQueE: "De cada 100 pessoas que perguntaram de um curso, quantas viraram alunas.",
            conta: "leads que entraram no período e já se matricularam ÷ todos os leads que entraram no período.",
            regua: { bom: "20% ou mais", medio: "de 10% a 20%", ruim: "menos de 10%" },
            obs: `Só conta quem foi anotado em Leads. O ex-aluno entra lá sozinho e por isso fica fora do total. Avaliação a partir de ${MINIMO_LEADS} leads. A régua é uma referência geral: dá para ajustar quando a escola tiver o próprio histórico.`,
          }}
        >
          {m.origens.length > 0 && (
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-right text-sm text-suave">
                  <th className="pb-1 text-left font-semibold">Como conheceu</th>
                  <th className="pb-1 font-semibold">Leads</th>
                  <th className="pb-1 font-semibold">Matrículas</th>
                  <th className="pb-1 font-semibold">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6]">
                {m.origens.map((o) => (
                  <tr key={o.nome} className="text-right">
                    <td className="py-2 text-left">{o.nome}</td>
                    <td className="py-2">{o.leads}</td>
                    <td className="py-2">{o.matriculados}</td>
                    <td className="py-2 font-semibold">{pct((o.matriculados / o.leads) * 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CartaoMetrica>
        <CartaoMetrica
          titulo={r.sobra < 0 ? "Quanto faltou" : "Quanto sobrou"}
          valor={r.entrou === 0 && r.saiu === 0 ? "—" : real(Math.abs(r.sobra))}
          nota={r.entrou === 0 && r.saiu === 0 ? "Aparece quando houver recebimento ou despesa paga." : `Entrou ${real(r.entrou)} e saiu ${real(r.saiu)}${r.margem !== null && r.sobra >= 0 ? `. Sobraram ${pct(r.margem)} do que entrou` : ""}.`}
          nivel={r.nivelSobra}
          explicacao={{
            oQueE: "O dinheiro que ficou na escola depois de pagar as contas.",
            conta: "tudo o que entrou no período, sem as taxas − todas as despesas pagas no período.",
            regua: { bom: "sobram 20% ou mais do que entrou", medio: "sobram até 20%", ruim: "saiu mais do que entrou" },
            obs: "Só é avaliado quando há despesa lançada. Despesa que não foi lançada faz parecer que sobrou mais.",
          }}
        >
          {m.meses.length > 1 && (
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-right text-sm text-suave">
                  <th className="pb-1 text-left font-semibold">Mês</th>
                  <th className="pb-1 font-semibold">Entrou</th>
                  <th className="pb-1 font-semibold">Saiu</th>
                  <th className="pb-1 font-semibold">Sobrou</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f6]">
                {[...m.meses].reverse().map((x) => (
                  <tr key={x.mes} className="text-right">
                    <td className="py-2 text-left">{mesCurto(x.mes)}</td>
                    <td className="py-2">{redondo(x.entrou)}</td>
                    <td className="py-2">{redondo(x.saiu)}</td>
                    <td className={`py-2 font-semibold ${x.entrou < x.saiu ? "text-perigo" : ""}`}>{redondo(x.entrou - x.saiu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CartaoMetrica>
      </div>
    </>
  );
}
