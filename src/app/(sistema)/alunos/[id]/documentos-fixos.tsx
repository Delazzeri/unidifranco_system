"use client";

import { ACEITA_DOCUMENTO } from "@/lib/tipos-arquivo";
import { useRef } from "react";
import { enviarEmSegundoPlano } from "@/components/envios-fundo";
import { ICONES, Icone } from "@/components/dica";
import { FotografarDocumento, enviarSoltos } from "./enviar-drive";
import { Soltar } from "@/components/soltar-arquivos";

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
  const info = INFO[item.papel];
  const estado = item.entregue ? "anexado" : "falta anexar";
  const cor = item.entregue ? "bg-sucesso" : info.obrigatorio ? "bg-perigo" : "bg-white/30";

  // Envio em segundo plano (cartão do canto), com PDF grande reduzido no aparelho: a tela fica livre.
  function enviar(arquivos: File[]) {
    enviarEmSegundoPlano(
      alunoId,
      info.rotulo,
      arquivos.map((arquivo) => ({ tipoId: item.tipoId, nomeTipo: arquivo.name, arquivo })),
    );
  }

  return (
    <Soltar
      ativo={drivePronto}
      aoSoltar={(l) => enviarSoltos(alunoId, item.tipoId, info.rotulo, l)}
      texto={`Solte para enviar o ${info.rotulo}`}
      className="flex flex-col gap-1.5 rounded-xl text-left"
    >
      <input
        ref={entrada}
        type="file"
        hidden
        multiple
        accept={ACEITA_DOCUMENTO}
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (lista.length) enviar(lista);
        }}
      />
      {/* Celular: tocar no cartão abre a câmera (várias fotos viram um PDF só); a seta ao lado escolhe um arquivo pronto.
          Computador: o clique escolhe o arquivo. */}
      <FotografarDocumento
        alunoId={alunoId}
        tipoId={item.tipoId}
        nome={info.rotulo}
        gatilho={(abrirCamera) => (
          <div className="flex items-stretch gap-1.5">
            <button
              type="button"
              disabled={!drivePronto}
              onClick={() => (window.matchMedia("(pointer: coarse)").matches ? abrirCamera() : entrada.current?.click())}
              aria-label={`${info.rotulo}: ${estado}. Anexar`}
              title={drivePronto ? `${info.rotulo}: ${estado}. Toque para anexar.` : "Google Drive não configurado"}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl bg-white/15 px-3 py-2.5 text-left text-white transition-colors hover:bg-white/25 disabled:opacity-70"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${cor}`}>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d={info.icone} />
                </svg>
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block font-semibold">{info.rotulo}</span>
                <span className="block text-sm text-[#d8e9f6]">{item.entregue ? "Anexado" : "Falta anexar"}</span>
              </span>
              <span aria-hidden="true" className="hidden shrink-0 opacity-90 pointer-coarse:inline-flex">
                <Icone d={ICONES.camera} />
              </span>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 opacity-80 group-hover:opacity-100 pointer-coarse:hidden" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
              </svg>
            </button>
            <button
              type="button"
              disabled={!drivePronto}
              onClick={() => entrada.current?.click()}
              aria-label={`Escolher arquivo do ${info.rotulo}`}
              className="hidden w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 disabled:opacity-70 pointer-coarse:flex"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
              </svg>
            </button>
          </div>
        )}
      />
    </Soltar>
  );
}
