"use client";

import { avisar } from "@/components/avisos-tela";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { enviarAoDrive } from "@/lib/drive-cliente";

export type DocumentoFixo = {
  tipoId: string;
  papel: "contrato" | "reserva_vaga";
  entregue: boolean;
};

const INFO = {
  contrato: {
    rotulo: "Contrato",
    obrigatorio: true,
    icone: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h3M14 18l1.5 1.5L19 16",
  },
  reserva_vaga: {
    rotulo: "Reserva de vaga",
    obrigatorio: false,
    icone: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 16l2 2 4-4",
  },
} as const;

// Ícones de contrato e reserva de vaga na coluna azul da ficha: verde = anexado,
// vermelho = obrigatório faltando, cinza = opcional faltando. Tocar anexa direto na pasta do Drive.
export function DocumentosFixos({ alunoId, itens, drivePronto }: { alunoId: string; itens: DocumentoFixo[]; drivePronto: boolean }) {
  return (
    <div className="flex justify-center gap-6">
      {itens.map((i) => (
        <IconeDocumento key={i.tipoId} alunoId={alunoId} item={i} drivePronto={drivePronto} />
      ))}
    </div>
  );
}

function IconeDocumento({ alunoId, item, drivePronto }: { alunoId: string; item: DocumentoFixo; drivePronto: boolean }) {
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [progresso, setProgresso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const info = INFO[item.papel];
  const estado = item.entregue ? "anexado" : info.obrigatorio ? "pendente" : "não anexado";
  const cor = item.entregue
    ? "bg-sucesso text-white"
    : info.obrigatorio
      ? "bg-perigo text-white"
      : "bg-[#dfe4ec] text-[#7d8799]";

  async function enviar(arquivos: File[]) {
    setErro(null);
    for (const [n, arquivo] of arquivos.entries()) {
      const prefixo = arquivos.length > 1 ? `${n + 1}/${arquivos.length} · ` : "";
      const r = await enviarAoDrive({ alunoId, destino: "documento", tipoId: item.tipoId, arquivo }, (etapa) =>
        setProgresso(`${prefixo}${etapa}`),
      );
      if (!r.ok) {
        setErro(r.erro);
        break;
      }
      if (n === arquivos.length - 1) avisar(`${INFO[item.papel].rotulo} enviado`);
    }
    setProgresso(null);
    router.refresh();
  }

  return (
    <div className="flex w-24 flex-col items-center gap-1.5 text-center">
      <input
        ref={entrada}
        type="file"
        hidden
        multiple
        accept="application/pdf,image/*"
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (lista.length) void enviar(lista);
        }}
      />
      <button
        type="button"
        disabled={!drivePronto || progresso !== null}
        onClick={() => entrada.current?.click()}
        aria-label={`${info.rotulo}: ${estado}. Anexar arquivo`}
        title={drivePronto ? `${info.rotulo}: ${estado}. Toque para anexar.` : "Google Drive não configurado"}
        className={`flex h-14 w-14 items-center justify-center rounded-full ring-2 ring-white/70 transition-transform hover:scale-105 disabled:opacity-70 ${cor} ${progresso ? "animate-pulse" : ""}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d={info.icone} />
        </svg>
      </button>
      <span className="text-sm leading-tight font-semibold">{progresso ? `Enviando ${progresso}` : info.rotulo}</span>
      {erro && (
        <span role="alert" className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-perigo">
          {erro}
        </span>
      )}
    </div>
  );
}
