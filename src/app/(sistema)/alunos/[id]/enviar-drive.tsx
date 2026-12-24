"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  concluirDocumento,
  concluirFoto,
  iniciarEnvio,
  marcarConferido,
  sincronizarDrive,
  type Destino,
} from "./drive-actions";

// O arquivo vai do navegador direto para a sessão de upload criada no servidor.
function enviarParaSessao(url: string, arquivo: File, aoProgredir: (p: number) => void) {
  return new Promise<{ id?: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) aoProgredir(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 201) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve({});
        }
      } else reject(new Error(`o Drive respondeu ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("falha de rede"));
    xhr.send(arquivo);
  });
}

export function EnviarDrive({
  alunoId,
  destino,
  tipoId,
  rotulo,
  varios,
}: {
  alunoId: string;
  destino: Destino;
  tipoId?: string;
  rotulo: string;
  varios?: boolean;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [progresso, setProgresso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(arquivos: File[]) {
    setErro(null);
    for (const [i, arquivo] of arquivos.entries()) {
      const prefixo = arquivos.length > 1 ? `${i + 1}/${arquivos.length} · ` : "";
      setProgresso(`${prefixo}preparando…`);
      const sessao = await iniciarEnvio({
        alunoId,
        destino,
        tipoId,
        nome: arquivo.name,
        tipo: arquivo.type,
        tamanho: arquivo.size,
      });
      if (!sessao.ok) {
        setErro(`${arquivo.name}: ${sessao.erro}`);
        break;
      }
      try {
        const enviado = await enviarParaSessao(sessao.url, arquivo, (p) => setProgresso(`${prefixo}${p}%`));
        if (!enviado.id) throw new Error("resposta sem arquivo");
        setProgresso(`${prefixo}registrando…`);
        const fim =
          destino === "foto"
            ? await concluirFoto(alunoId, enviado.id)
            : await concluirDocumento(alunoId, tipoId ?? "", enviado.id);
        if (!fim.ok) {
          setErro(`${arquivo.name}: ${fim.erro}`);
          break;
        }
      } catch (e) {
        setErro(`${arquivo.name}: envio não concluído (${e instanceof Error ? e.message : "erro"}).`);
        break;
      }
    }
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
        accept={destino === "foto" ? "image/*" : "application/pdf,image/*"}
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          if (lista.length) void enviar(lista);
        }}
      />
      <button
        type="button"
        disabled={progresso !== null}
        onClick={() => entrada.current?.click()}
        className="rounded-lg px-2.5 py-1.5 font-semibold text-azul hover:bg-azul-claro disabled:text-suave"
      >
        {progresso ? `Enviando ${progresso}` : rotulo}
      </button>
      {erro && (
        <span role="alert" className="max-w-xs text-right text-sm font-semibold text-perigo">
          {erro}
        </span>
      )}
    </span>
  );
}

export function BotaoConferido({ alunoId, documentoId, conferido }: { alunoId: string; documentoId: string; conferido: boolean }) {
  const [pendente, iniciar] = useTransition();
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-suave">
      <input
        type="checkbox"
        defaultChecked={conferido}
        disabled={pendente}
        onChange={(e) => {
          const marcado = e.target.checked;
          iniciar(async () => {
            await marcarConferido(alunoId, documentoId, marcado);
          });
        }}
        className="h-4 w-4 accent-azul"
      />
      Conferido
    </label>
  );
}

export function BotaoSincronizar({ alunoId, rotulo }: { alunoId: string; rotulo: string }) {
  const [pendente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const r = await sincronizarDrive(alunoId);
            setResultado(r.ok ? { ok: true, texto: "Pasta e ficha.pdf atualizadas no Drive." } : { ok: false, texto: r.erro });
          })
        }
        className="font-semibold text-azul hover:underline disabled:text-suave"
      >
        {pendente ? "Atualizando…" : rotulo}
      </button>
      {resultado && (
        <span role={resultado.ok ? "status" : "alert"} className={`text-sm ${resultado.ok ? "text-suave" : "font-semibold text-perigo"}`}>
          {resultado.texto}
        </span>
      )}
    </span>
  );
}
