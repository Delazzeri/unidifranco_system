"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { apagarLembrete, criarLembrete } from "@/app/(sistema)/notificacoes/actions";
import { CampoData } from "@/components/campo-data";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { formatarData } from "@/lib/formatos";
import { campo } from "@/components/estilos";

export type LembreteFicha = { id: string; texto: string; data: string; autor: string; meu: boolean };

function hoje() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

// Lembretes do aluno ainda não feitos. No dia marcado aparecem no sino da equipe.
export function LembretesAluno({ alunoId, lembretes }: { alunoId: string; lembretes: LembreteFicha[] }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(hoje);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const dia = hoje();

  return (
    <div className="flex flex-col gap-3">
      {lembretes.length > 0 && (
        <ul className="flex flex-col divide-y divide-[#eef1f6]">
          {lembretes.map((l) => (
            <li key={l.id} className="group flex items-center justify-between gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block">{l.texto}</span>
                <span className={`text-sm ${l.data < dia ? "font-semibold text-perigo" : "text-suave"}`}>
                  {l.data === dia ? "Hoje" : formatarData(l.data)} · {l.autor}
                </span>
              </span>
              {l.meu && (
                <span className="acoes-hover flex">
                  <Dica texto="Apagar lembrete">
                    <button
                      type="button"
                      disabled={salvando}
                      aria-label={`Apagar lembrete: ${l.texto}`}
                      onClick={() => {
                        if (!window.confirm("Apagar este lembrete?")) return;
                        iniciar(async () => {
                          const r = await apagarLembrete(l.id);
                          if (r.erro) setErro(r.erro);
                          else {
                            avisar("Lembrete apagado");
                            router.refresh();
                          }
                        });
                      }}
                      className={`${botaoIconeLista} text-suave hover:bg-perigo-claro hover:text-perigo`}
                    >
                      <Icone d={ICONES.lixeira} />
                    </button>
                  </Dica>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setErro(null);
          iniciar(async () => {
            const r = await criarLembrete({ texto, data, alunoId });
            if (r.erro) return setErro(r.erro);
            avisar("Lembrete criado");
            setTexto("");
            setData(hoje());
            router.refresh();
          });
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={300}
          placeholder="Ex.: cobrar o histórico escolar"
          aria-label="Novo lembrete"
          className={`${campo} sm:flex-1`}
        />
        <div className="flex gap-2">
          <div className="w-44">
            <CampoData name="lembrete_data" valor={data} aoMudar={setData} min={dia} className={campo} />
          </div>
          <button type="submit" disabled={salvando || !texto.trim() || !data} className="h-11 shrink-0 rounded-lg bg-marinho px-4 font-semibold text-white hover:bg-azul disabled:opacity-50">
            Lembrar
          </button>
        </div>
      </form>
      {erro && (
        <p role="alert" className="text-sm font-semibold text-perigo">
          {erro}
        </p>
      )}
    </div>
  );
}
