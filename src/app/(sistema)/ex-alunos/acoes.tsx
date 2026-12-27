"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { avisar } from "@/components/avisos-tela";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { IconeWhatsApp } from "@/components/icone-whatsapp";
import { exAlunoVirouInteressado, marcarContatado } from "@/app/(sistema)/interessados/actions";

export function AcoesExAluno({ alunoId, nome, whatsapp, cursoId }: { alunoId: string; nome: string; whatsapp: string | null; cursoId: string | null }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  return (
    <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
      {erro && <span role="alert" className="mr-2 text-sm font-semibold text-perigo">{erro}</span>}
      {whatsapp && (
        <Dica texto="WhatsApp com mensagem pronta">
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${nome}`} className={botaoIconeLista}>
            <IconeWhatsApp className="h-5 w-5" />
          </a>
        </Dica>
      )}
      <Dica texto="Contatado (esconde por 90 dias)">
        <button
          type="button"
          disabled={pendente}
          aria-label={`Marcar ${nome} como contatado`}
          onClick={() =>
            iniciar(async () => {
              const r = await marcarContatado(alunoId);
              if (r.erro) return setErro(r.erro);
              avisar("Marcado como contatado");
              router.refresh();
            })
          }
          className={botaoIconeLista}
        >
          <Icone d={ICONES.certo} />
        </button>
      </Dica>
      <Dica texto="Virou interessado">
        <button
          type="button"
          disabled={pendente}
          aria-label={`${nome} virou interessado`}
          onClick={() =>
            iniciar(async () => {
              const r = await exAlunoVirouInteressado(alunoId, cursoId);
              if (r.erro || !r.id) return setErro(r.erro ?? "Não foi possível.");
              avisar("Foi para Interessados");
              router.push(`/interessados?abrir=${r.id}`);
            })
          }
          className={botaoIconeLista}
        >
          <Icone d={ICONES.matricular} />
        </button>
      </Dica>
    </div>
  );
}
