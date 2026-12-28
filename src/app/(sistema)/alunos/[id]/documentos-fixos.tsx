"use client";

import { avisar } from "@/components/avisos-tela";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { enviarAoDrive } from "@/lib/drive-cliente";

export type DocumentoFixo = {
  tipoId: string;
  papel: "contrato";
  entregue: boolean;
};

const INFO = {
  contrato: {
    rotulo: "Contrato",
    obrigatorio: true,
    icone: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h3M14 18l1.5 1.5L19 16",
  },
} as const;

// Contrato no cartão azul da ficha, numa linha como os outros dados: ícone verde = anexado, vermelho = faltando.
// Tocar anexa direto na pasta do Drive (aceita mais de um arquivo). A reserva de vaga fica só na aba Documentos.
export function DocumentosFixos({ alunoId, itens, drivePronto }: { alunoId: string; itens: DocumentoFixo[]; drivePronto: boolean }) {
  return (
    <div className="flex w-full flex-col gap-2">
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
  const estado = item.entregue ? "anexado" : "falta anexar";
  const cor = item.entregue ? "bg-sucesso" : info.obrigatorio ? "bg-perigo" : "bg-white/30";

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
    <div className="flex flex-col gap-1.5 text-left">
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
        className="group flex w-full items-center gap-3 rounded-xl bg-white/15 px-3 py-2.5 text-left text-white transition-colors hover:bg-white/25 disabled:opacity-70"
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${cor} ${progresso ? "animate-pulse" : ""}`}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d={info.icone} />
          </svg>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block font-semibold">{info.rotulo}</span>
          <span className="block text-sm text-[#d8e9f6]">
            {progresso ? `Enviando ${progresso}` : item.entregue ? "Anexado" : "Falta anexar"}
          </span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 opacity-80 group-hover:opacity-100" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
        </svg>
      </button>
      {erro && (
        <span role="alert" className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-perigo">
          {erro}
        </span>
      )}
    </div>
  );
}
