"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removerArquivo, sincronizarDrive, type Destino } from "./drive-actions";
import { enviarAoDrive } from "@/lib/drive-cliente";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { avisar } from "@/components/avisos-tela";

export function EnviarDrive({
  alunoId,
  destino,
  tipoId,
  rotulo,
  varios,
  icone,
}: {
  alunoId: string;
  destino: Destino;
  tipoId?: string;
  rotulo: string;
  varios?: boolean;
  /** Mostra só o ícone de envio, com o rótulo no balão. */
  icone?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [progresso, setProgresso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(arquivos: File[]) {
    setErro(null);
    let enviados = 0;
    for (const [i, arquivo] of arquivos.entries()) {
      const prefixo = arquivos.length > 1 ? `${i + 1}/${arquivos.length} · ` : "";
      const r = await enviarAoDrive({ alunoId, destino, tipoId, arquivo }, (etapa) => setProgresso(`${prefixo}${etapa}`));
      if (!r.ok) {
        setErro(`${arquivo.name}: ${r.erro}`);
        break;
      }
      enviados++;
    }
    if (enviados) avisar(enviados > 1 ? `${enviados} arquivos enviados` : "Arquivo enviado");
    setProgresso(null);
    if (entrada.current) entrada.current.value = "";
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <input
        ref={entrada}
        type="file"
        hidden
        multiple={varios}
        accept="application/pdf,image/*"
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          if (lista.length) void enviar(lista);
        }}
      />
      {icone ? (
        <span className="inline-flex items-center gap-1.5">
          {progresso && <span className="text-sm text-suave">{progresso}</span>}
          <Dica texto={rotulo}>
            <button
              type="button"
              disabled={progresso !== null}
              onClick={() => entrada.current?.click()}
              aria-label={rotulo}
              className={`${botaoIconeLista} ${progresso ? "animate-pulse" : ""}`}
            >
              <Icone d={ICONES.enviar} />
            </button>
          </Dica>
        </span>
      ) : (
        <button
          type="button"
          disabled={progresso !== null}
          onClick={() => entrada.current?.click()}
          className="rounded-lg px-2.5 py-1.5 font-semibold text-azul hover:bg-azul-claro disabled:text-suave"
        >
          {progresso ? `Enviando ${progresso}` : rotulo}
        </button>
      )}
      {erro && (
        <span role="alert" className="max-w-xs text-right text-sm font-semibold text-perigo">
          {erro}
        </span>
      )}
    </span>
  );
}

// Exigência que aceita mais de um documento (ex.: CPF, RG ou CNH): escolhe qual e envia pelo ícone.
export function AnexarEscolhendo({ alunoId, tipos }: { alunoId: string; tipos: { id: string; nome: string }[] }) {
  const [tipoId, setTipoId] = useState(tipos[0]?.id ?? "");
  const nome = tipos.find((t) => t.id === tipoId)?.nome ?? "documento";
  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        aria-label="Qual documento"
        value={tipoId}
        onChange={(e) => setTipoId(e.target.value)}
        className="h-9 rounded-lg border border-borda bg-white px-2 text-sm"
      >
        {tipos.map((t) => (
          <option key={t.id} value={t.id}>
            {t.nome}
          </option>
        ))}
      </select>
      <EnviarDrive key={tipoId} alunoId={alunoId} destino="documento" tipoId={tipoId} rotulo={`Enviar ${nome}`} varios icone />
    </span>
  );
}

export function BotaoSincronizar({ alunoId, rotulo, icone }: { alunoId: string; rotulo: string; icone?: boolean }) {
  const [pendente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      {(() => {
        const sincronizar = () =>
          iniciar(async () => {
            const r = await sincronizarDrive(alunoId);
            if (r.ok) avisar("Pasta e ficha.pdf atualizadas");
            setResultado(r.ok ? null : { ok: false, texto: r.erro });
          });
        return icone ? (
          <Dica texto={pendente ? "Atualizando…" : rotulo} lado="esquerda">
            <button
              type="button"
              disabled={pendente}
              onClick={sincronizar}
              aria-label={rotulo}
              className={`${botaoIconeLista} ${pendente ? "animate-spin" : ""}`}
            >
              <Icone d={ICONES.atualizar} />
            </button>
          </Dica>
        ) : (
          <button type="button" disabled={pendente} onClick={sincronizar} className="font-semibold text-azul hover:underline disabled:text-suave">
            {pendente ? "Atualizando…" : rotulo}
          </button>
        );
      })()}
      {resultado && (
        <span role={resultado.ok ? "status" : "alert"} className={`text-sm ${resultado.ok ? "text-suave" : "font-semibold text-perigo"}`}>
          {resultado.texto}
        </span>
      )}
    </span>
  );
}

// Lixeira ao lado do arquivo: pede confirmação, tira da ficha e manda para a lixeira do Drive.
export function RemoverArquivo({ alunoId, origem, id, nome }: { alunoId: string; origem: "documento" | "entrega"; id: string; nome: string }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end">
      <Dica texto="Tirar arquivo">
        <button
          type="button"
          disabled={pendente}
          aria-label={`Tirar ${nome}`}
          onClick={() => {
            if (!window.confirm(`Tirar "${nome}" da ficha? O arquivo vai para a lixeira do Drive.`)) return;
            setErro(null);
            iniciar(async () => {
              const r = await removerArquivo(alunoId, origem, id);
              if (!r.ok) setErro(r.erro);
              else avisar("Arquivo tirado");
            });
          }}
          className={`${botaoIconeLista} text-suave hover:bg-perigo-claro hover:text-perigo ${pendente ? "animate-pulse" : ""}`}
        >
          <Icone d={ICONES.lixeira} />
        </button>
      </Dica>
      {erro && (
        <span role="alert" className="text-sm font-semibold text-perigo">
          {erro}
        </span>
      )}
    </span>
  );
}
