"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removerArquivo, sincronizarDrive, type Destino } from "./drive-actions";
import { enviarAoDrive } from "@/lib/drive-cliente";
import { fotosParaPdf } from "@/lib/fotos-para-pdf";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { avisar } from "@/components/avisos-tela";

export function EnviarDrive({
  alunoId,
  destino,
  tipoId,
  rotulo,
  varios,
  icone,
  nome,
}: {
  alunoId: string;
  destino: Destino;
  tipoId?: string;
  rotulo: string;
  varios?: boolean;
  /** Nome do documento: liga a câmera (celular) e dá nome ao PDF das fotos. */
  nome?: string;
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
        <span className="inline-flex items-center gap-1">
          {progresso && <span className="text-sm text-suave">{progresso}</span>}
          {nome && destino === "documento" && tipoId && !progresso && <FotografarDocumento alunoId={alunoId} tipoId={tipoId} nome={nome} />}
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
      <EnviarDrive key={tipoId} alunoId={alunoId} destino="documento" tipoId={tipoId} rotulo={`Enviar ${nome}`} nome={nome} varios icone />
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

// Celular: tira uma ou mais fotos (ex.: frente e verso), junta num PDF no aparelho e envia como um arquivo só.
export function FotografarDocumento({ alunoId, tipoId, nome }: { alunoId: string; tipoId: string; nome: string }) {
  const camera = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [fotos, setFotos] = useState<{ arquivo: File; url: string }[]>([]);
  const [aberto, setAberto] = useState(false);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  function fechar() {
    fotos.forEach((f) => URL.revokeObjectURL(f.url));
    setFotos([]);
    setAberto(false);
    setErro(null);
  }

  async function enviar() {
    setErro(null);
    try {
      setProgresso("montando o PDF…");
      const pdf = await fotosParaPdf(
        fotos.map((f) => f.arquivo),
        nome,
      );
      const r = await enviarAoDrive({ alunoId, destino: "documento", tipoId, arquivo: pdf }, setProgresso);
      if (!r.ok) {
        setErro(r.erro);
        return;
      }
      avisar(`${nome} enviado`);
      fechar();
      router.refresh();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível preparar as fotos.");
    } finally {
      setProgresso(null);
    }
  }

  return (
    <>
      <input
        ref={camera}
        type="file"
        hidden
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          if (lista.length) {
            setFotos((f) => [...f, ...lista.map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) }))]);
            setAberto(true);
          }
          e.target.value = "";
        }}
      />
      <span className="hidden pointer-coarse:inline-flex">
        <Dica texto="Fotografar">
          <button type="button" onClick={() => camera.current?.click()} aria-label={`Fotografar ${nome}`} className={botaoIconeLista}>
            <Icone d={ICONES.camera} />
          </button>
        </Dica>
      </span>
      {aberto && (
        <div className="fixed inset-0 z-50 flex items-end bg-tinta/40" role="dialog" aria-label={`Fotografar ${nome}`}>
          <div className="flex max-h-[85dvh] w-full flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-left">
            <div>
              <p className="font-titulo text-lg font-semibold text-marinho">{nome}</p>
              <p className="text-sm text-suave">
                {fotos.length} foto{fotos.length === 1 ? "" : "s"} · vira um PDF só
              </p>
            </div>
            <ul className="grid grid-cols-3 gap-2">
              {fotos.map((f, i) => (
                <li key={f.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt={`Foto ${i + 1}`} className="aspect-[3/4] w-full rounded-xl bg-fundo object-cover" />
                  <button
                    type="button"
                    disabled={progresso !== null}
                    onClick={() => {
                      URL.revokeObjectURL(f.url);
                      setFotos((lista) => lista.filter((x) => x.url !== f.url));
                    }}
                    aria-label={`Tirar a foto ${i + 1}`}
                    className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-tinta/70 text-white"
                  >
                    ×
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  disabled={progresso !== null}
                  onClick={() => camera.current?.click()}
                  className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-borda text-sm font-semibold text-azul"
                >
                  <Icone d={ICONES.camera} />
                  Outra foto
                </button>
              </li>
            </ul>
            {erro && (
              <p role="alert" className="text-sm font-semibold text-perigo">
                {erro}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={progresso !== null}
                onClick={fechar}
                className="h-12 flex-1 rounded-xl border border-borda font-semibold text-tinta disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={progresso !== null || fotos.length === 0}
                onClick={() => void enviar()}
                className="h-12 flex-[2] rounded-xl bg-marinho font-semibold text-white disabled:opacity-60"
              >
                {progresso ? `Enviando ${progresso}` : "Pronto, enviar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
