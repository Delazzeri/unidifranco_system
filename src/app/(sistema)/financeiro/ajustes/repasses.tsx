"use client";

import { useState, useTransition } from "react";
import { avisar } from "@/components/avisos-tela";
import { botaoPrimario, campo, painel, rotulo, tituloPainel } from "@/components/estilos";
import { modosDa, type InstituicaoModalidade } from "@/components/modalidade";
import type { ValorRepasse } from "@/lib/repasse";
import { salvarRepasses } from "../actions";

type Curso = { id: string; nome: string };

export function Repasses({ instituicoes, cursos, valores }: { instituicoes: InstituicaoModalidade[]; cursos: Curso[]; valores: ValorRepasse[] }) {
  const [id, setId] = useState(instituicoes[0]?.id ?? "");
  const inst = instituicoes.find((i) => i.id === id);
  if (!inst) return null;
  return (
    <section className={`${painel} flex flex-col gap-3`}>
      <div>
        <h2 className={tituloPainel}>Repasse às instituições</h2>
        <p className="text-suave">Quanto a escola paga por matrícula. Aparece na ficha do aluno no sistema e embaixo do faturamento, nunca na ficha impressa.</p>
      </div>
      <label className={rotulo}>
        Instituição
        <select value={id} onChange={(e) => setId(e.target.value)} className={campo}>
          {instituicoes.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
        </select>
      </label>
      <Valores key={id} inst={inst} cursos={cursos} valores={valores.filter((v) => v.instituicao_id === id)} />
    </section>
  );
}

function Valores({ inst, cursos, valores }: { inst: InstituicaoModalidade; cursos: Curso[]; valores: ValorRepasse[] }) {
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const modos = modosDa(inst);
  // Valor já cadastrado de uma modalidade desmarcada em Configurações continua à vista.
  const colunas = (["plataforma", "prova"] as const).filter(
    (c) => modos.includes(c === "prova" ? "prova_unica" : "plataforma") || valores.some((v) => v.prova_unica === (c === "prova")),
  );
  const titulo = { plataforma: "Plataforma", prova: "Prova única" };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setErro(null);
        iniciar(async () => {
          const r = await salvarRepasses(inst.id, fd);
          if (r.erro) return setErro(r.erro);
          avisar("Salvo");
        });
      }}
      className="flex flex-col gap-3"
    >
      <table className="w-full tabular-nums">
        <thead>
          <tr className="text-right text-sm text-suave">
            <th className="pb-1 text-left font-semibold">Curso</th>
            {colunas.map((c) => <th key={c} className="pb-1 font-semibold">{titulo[c]} (R$)</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef1f6]">
          {cursos.map((c) => (
            <tr key={c.id}>
              <td className="py-1.5 pr-2">{c.nome}</td>
              {colunas.map((col) => {
                const valor = valores.find((v) => v.curso_id === c.id && v.prova_unica === (col === "prova"))?.valor;
                return (
                  <td key={col} className="w-28 py-1.5 pl-2 sm:w-36">
                    <input
                      name={`${col}_${c.id}`}
                      defaultValue={valor === undefined ? "" : valor.toFixed(2).replace(".", ",")}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="—"
                      aria-label={`${c.nome}, ${titulo[col]}`}
                      className={`${campo} text-right`}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-suave">
        Fundamental e Médio no mesmo contrato pagam o valor de Médio e fundamental. Mudar um valor vale para as próximas matrículas; as antigas só mudam se
        ainda estavam sem valor.
      </p>
      {erro && <p role="alert" className="font-semibold text-perigo">{erro}</p>}
      <button type="submit" disabled={salvando} className={`${botaoPrimario} self-end`}>{salvando ? "Salvando…" : "Salvar"}</button>
    </form>
  );
}
