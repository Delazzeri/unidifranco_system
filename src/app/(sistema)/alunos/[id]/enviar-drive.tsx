"use client";

import { ACEITA_DOCUMENTO, ACEITA_ENTREGA, tipoAceito, tipoDoArquivo } from "@/lib/tipos-arquivo";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Soltar } from "@/components/soltar-arquivos";
import { useRouter } from "next/navigation";
import { removerArquivo, sincronizarDrive, type Destino } from "./drive-actions";
import { enviarAoDrive } from "@/lib/drive-cliente";
import { fotosParaPdf } from "@/lib/fotos-para-pdf";
import { Dica, ICONES, Icone, botaoIconeLista } from "@/components/dica";
import { avisar } from "@/components/avisos-tela";
import { enviarEmSegundoPlano } from "@/components/envios-fundo";
import { MENSAGEM_VERSAO_NOVA, mensagemDoErro } from "@/lib/versao";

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

  // O envio (com a redução de PDF grande) segue em segundo plano, no cartão do canto: a tela fica livre.
  function enviar(arquivos: File[]) {
    enviarEmSegundoPlano(
      alunoId,
      nome ?? rotulo,
      arquivos.map((arquivo) => ({ destino, tipoId, nomeTipo: arquivo.name, arquivo })),
    );
    if (entrada.current) entrada.current.value = "";
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <input
        ref={entrada}
        type="file"
        hidden
        multiple={varios}
        accept={destino === "documento" ? ACEITA_DOCUMENTO : ACEITA_ENTREGA}
        onChange={(e) => {
          const lista = Array.from(e.target.files ?? []);
          if (lista.length) enviar(lista);
        }}
      />
      {icone ? (
        <span className="inline-flex items-center gap-1">
          {nome && destino === "documento" && tipoId && <FotografarDocumento alunoId={alunoId} tipoId={tipoId} nome={nome} />}
          <Dica texto={rotulo}>
            <button type="button" onClick={() => entrada.current?.click()} aria-label={rotulo} className={botaoIconeLista}>
              <Icone d={ICONES.enviar} />
            </button>
          </Dica>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          className="rounded-lg px-2.5 py-1.5 font-semibold text-azul hover:bg-azul-claro"
        >
          {rotulo}
        </button>
      )}
    </span>
  );
}

/** Documento arrastado do computador para a ficha: confere o tipo e envia em segundo plano, como pela seta. */
export function enviarSoltos(alunoId: string, tipoId: string, nome: string, arquivos: File[]) {
  const ruim = arquivos.find((a) => !tipoAceito(tipoDoArquivo(a)));
  if (ruim) {
    avisar(`${ruim.name}: envie PDF, foto (JPG, PNG, WEBP ou HEIC) ou Word (DOC, DOCX).`);
    return;
  }
  enviarEmSegundoPlano(alunoId, nome, arquivos.map((arquivo) => ({ destino: "documento" as const, tipoId, nomeTipo: arquivo.name, arquivo })));
}

/** Linha de documento da ficha que aceita arquivos soltos (sem o Drive configurado, é uma linha comum). */
export function LinhaDocumento({
  alunoId,
  tipoId,
  nome,
  ativo,
  className,
  tabIndex,
  children,
}: {
  alunoId: string;
  tipoId: string;
  nome: string;
  ativo: boolean;
  className?: string;
  tabIndex?: number;
  children: ReactNode;
}) {
  return (
    <Soltar
      as="li"
      ativo={ativo}
      tabIndex={tabIndex}
      aoSoltar={(l) => enviarSoltos(alunoId, tipoId, nome, l)}
      texto={`Solte para enviar: ${nome}`}
      className={className}
    >
      {children}
    </Soltar>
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
export function FotografarDocumento({
  alunoId,
  tipoId,
  nome,
  gatilho,
}: {
  alunoId: string;
  tipoId: string;
  nome: string;
  /** Botão próprio para abrir a câmera (ex.: cartão do Contrato); sem ele, o ícone de câmera (só no celular). */
  gatilho?: (abrirCamera: () => void) => React.ReactNode;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [fotos, setFotos] = useState<{ arquivo: File; url: string }[]>([]);
  const [aberto, setAberto] = useState(false);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // Pelo id (não pela ref): o botão próprio do gatilho é montado durante o desenho da tela.
  const idCamera = useId();
  function abrirCamera() {
    (document.getElementById(idCamera) as HTMLInputElement | null)?.click();
  }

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
      setErro(mensagemDoErro(e, "Não foi possível preparar as fotos."));
    } finally {
      setProgresso(null);
    }
  }

  return (
    <>
      <input
        ref={camera}
        id={idCamera}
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
      {gatilho ? (
        gatilho(abrirCamera)
      ) : (
        <span className="hidden pointer-coarse:inline-flex">
          <Dica texto="Fotografar">
            <button type="button" onClick={() => camera.current?.click()} aria-label={`Fotografar ${nome}`} className={botaoIconeLista}>
              <Icone d={ICONES.camera} />
            </button>
          </Dica>
        </span>
      )}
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
                {erro === MENSAGEM_VERSAO_NOVA && (
                  <button type="button" onClick={() => window.location.reload()} className="mt-2 block h-11 w-full rounded-xl bg-azul font-semibold text-white">
                    Recarregar a página
                  </button>
                )}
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
