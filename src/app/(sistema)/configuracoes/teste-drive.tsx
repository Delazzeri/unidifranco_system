"use client";

import { useState } from "react";
import { iniciarUploadTeste } from "./actions";

type Estado =
  | { tipo: "parado" }
  | { tipo: "enviando"; progresso: number }
  | { tipo: "ok"; nome: string; link?: string }
  | { tipo: "erro"; mensagem: string };

// Envia o arquivo direto do navegador para a sessão resumível criada no servidor.
function enviarParaDrive(url: string, arquivo: File, aoProgredir: (p: number) => void) {
  return new Promise<{ name?: string; webViewLink?: string }>((resolve, reject) => {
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
      } else reject(new Error(`status ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("rede ou CORS"));
    xhr.send(arquivo);
  });
}

export function TesteDrive() {
  const [estado, setEstado] = useState<Estado>({ tipo: "parado" });

  async function enviar(formData: FormData) {
    const arquivo = formData.get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0) {
      setEstado({ tipo: "erro", mensagem: "Escolha um arquivo." });
      return;
    }
    setEstado({ tipo: "enviando", progresso: 0 });
    const sessao = await iniciarUploadTeste({
      nome: arquivo.name,
      tipo: arquivo.type,
      tamanho: arquivo.size,
    });
    if (!sessao.ok) {
      setEstado({ tipo: "erro", mensagem: sessao.erro });
      return;
    }
    try {
      const resultado = await enviarParaDrive(sessao.url, arquivo, (p) =>
        setEstado({ tipo: "enviando", progresso: p }),
      );
      setEstado({
        tipo: "ok",
        nome: resultado.name ?? arquivo.name,
        link: resultado.webViewLink,
      });
    } catch (e) {
      setEstado({
        tipo: "erro",
        mensagem: `Falha no envio ao Drive (${e instanceof Error ? e.message : "erro"}).`,
      });
    }
  }

  return (
    <section className="max-w-lg rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold text-slate-900">Google Drive (teste)</h2>
      <p className="mt-2 text-sm text-slate-600">
        Envia um arquivo para a pasta ALUNOS do Drive da escola. Use um arquivo
        sem dados de alunos.
      </p>
      <form action={enviar} className="mt-4 flex flex-col gap-3">
        <input
          type="file"
          name="arquivo"
          className="text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
        <button
          type="submit"
          disabled={estado.tipo === "enviando"}
          className="self-start rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {estado.tipo === "enviando" ? `Enviando… ${estado.progresso}%` : "Enviar teste"}
        </button>
      </form>
      {estado.tipo === "ok" && (
        <p className="mt-3 text-sm text-green-700">
          Enviado: <strong>{estado.nome}</strong>
          {estado.link && (
            <>
              {" · "}
              <a href={estado.link} target="_blank" rel="noreferrer" className="underline">
                abrir no Drive
              </a>
            </>
          )}
        </p>
      )}
      {estado.tipo === "erro" && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {estado.mensagem}
        </p>
      )}
    </section>
  );
}
