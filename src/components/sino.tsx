"use client";

import { avisar } from "@/components/avisos-tela";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { TIPOS_AVISO, type Aviso } from "@/lib/notificacoes";
import { criarLembrete, marcarFeito } from "@/app/(sistema)/notificacoes/actions";
import { CampoData } from "@/components/campo-data";
import {
  IMAGEM_ANIVERSARIO,
  baixarImagem,
  compartilharImagem,
  copiarImagem,
  podeCompartilharImagem,
  prepararImagem,
} from "@/lib/whatsapp-imagem";
import { IconeWhatsApp } from "@/components/icone-whatsapp";

const NOME_IMAGEM = "feliz-aniversario-unidifranco.png";

// Avisos já vistos (sino aberto) ficam no navegador, por usuário. Só servem para o balão.
const EVENTO = "avisos-vistos";
function chaveVistos(usuarioId: string) {
  return `avisos-vistos:${usuarioId}`;
}
function assinar(aoMudar: () => void) {
  window.addEventListener("storage", aoMudar);
  window.addEventListener(EVENTO, aoMudar);
  return () => {
    window.removeEventListener("storage", aoMudar);
    window.removeEventListener(EVENTO, aoMudar);
  };
}
function guardarVistos(usuarioId: string, chaves: string[]) {
  // Guarda só os atuais (não cresce para sempre).
  localStorage.setItem(chaveVistos(usuarioId), JSON.stringify(chaves.slice(0, 200)));
  window.dispatchEvent(new Event(EVENTO));
}

// Atrasado ganha um "visto" por dia de atraso: o balão volta a lembrar a cada dia até ser feito.
function idVisto(a: Aviso) {
  return a.atraso > 0 ? `${a.chave}@${a.atraso}` : a.chave;
}

function textoAtraso(dias: number) {
  return `Atrasado há ${dias} ${dias === 1 ? "dia" : "dias"}`;
}

const botaoIcone = "flex h-10 w-10 items-center justify-center rounded-full text-azul hover:bg-fundo";
const ATALHOS = [
  { href: "/acompanhamento", rotulo: "Acompanhamento", icone: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" },
  {
    href: "/registros",
    rotulo: "Registros",
    icone: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 14l2 2 4-4",
  },
  {
    href: "/notificacoes",
    rotulo: "Configurar notificações",
    icone:
      "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  },
];

const ICONE_SINO = "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0";

// Sino do cabeçalho: contador, balão com o resumo do aviso novo e lista com as ações.
export function Sino({ avisos, total, usuarioId }: { avisos: Aviso[]; total: number; usuarioId: string }) {
  const [aberto, setAberto] = useState(false);
  const [expandido, setExpandido] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  // null no servidor e antes de ler o navegador: sem balão até saber o que já foi visto.
  const bruto = useSyncExternalStore(
    assinar,
    () => localStorage.getItem(chaveVistos(usuarioId)) ?? "[]",
    () => null,
  );
  const vistos = bruto === null ? null : new Set<string>(JSON.parse(bruto));
  const novos = vistos ? avisos.filter((a) => !vistos.has(idVisto(a))) : [];
  const balao = !aberto ? novos[0] : undefined;
  const atrasados = avisos.filter((a) => a.atraso > 0).length;

  function abrir(chave?: string) {
    setAberto(true);
    setExpandido(chave ?? null);
    guardarVistos(usuarioId, avisos.map(idVisto));
  }

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => caixa.current && !caixa.current.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative flex items-center">
      {balao && (
        // Celular: preso às bordas da tela, logo abaixo do cabeçalho (o sino não fica no canto, então ancorado nele o
        // texto longo saía pela esquerda). Computador: à esquerda do sino.
        <div className="fixed inset-x-3 top-[4.5rem] z-40 flex justify-end md:absolute md:inset-x-auto md:top-1/2 md:right-12 md:-translate-y-1/2">
          <div className="relative flex min-w-0 max-w-full items-center">
          <button
            type="button"
            onClick={() => abrir(balao.chave)}
            className={`flex min-w-0 max-w-full md:max-w-[22rem] items-center gap-2 rounded-full py-2 ${balao.atraso > 0 ? "bg-perigo hover:bg-[#962020]" : "bg-marinho hover:bg-azul"} pr-3 pl-3.5 text-left text-sm font-bold tracking-wide text-white uppercase shadow-[0_8px_24px_rgb(0_23_128/0.3)]`}
          >
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#ffcf5c]" />
            <span className="truncate">{balao.atraso > 0 ? `Atrasado: ${balao.titulo}` : balao.titulo}</span>
            {novos.length > 1 && <span className="shrink-0 rounded-full bg-white/20 px-1.5 text-xs">+{novos.length - 1}</span>}
          </button>
          <button
            type="button"
            onClick={() => guardarVistos(usuarioId, avisos.map(idVisto))}
            aria-label="Dispensar aviso"
            className="absolute -top-2 -left-2 flex h-5 w-5 items-center justify-center rounded-full border border-borda bg-white text-xs text-suave shadow hover:text-marinho"
          >
            ×
          </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => (aberto ? setAberto(false) : abrir())}
        aria-expanded={aberto}
        aria-label={total ? `Notificações: ${total} para ver` : "Notificações: nada pendente"}
        title="Notificações"
        data-tour="sino"
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border ${
          aberto ? "border-marinho bg-marinho text-white" : "border-borda text-marinho hover:bg-fundo"
        }`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d={ICONE_SINO} />
        </svg>
        {total > 0 && (
          <span className={`absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white ring-2 ring-white ${atrasados > 0 ? "bg-perigo" : "bg-marinho"}`}>
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>

      {aberto && (
        <div className="fixed inset-x-3 top-[4.5rem] z-50 flex md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-[26rem] flex-col rounded-2xl border border-borda bg-white shadow-[0_16px_40px_rgb(0_23_128/0.18)]">
          <div className="flex items-center justify-between gap-2 border-b border-[#eef1f6] py-2 pr-2 pl-4">
            <div className="min-w-0">
              <h2 className="font-bold">Notificações</h2>
              {total > 0 && (
                <p className="text-sm text-suave">
                  {total} para ver
                  {atrasados > 0 && <b className="text-perigo"> · {atrasados} {atrasados === 1 ? "atrasado" : "atrasados"}</b>}
                </p>
              )}
            </div>
            <nav aria-label="Atalhos das notificações" className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setCriando((c) => !c)}
                aria-label="Novo lembrete"
                aria-expanded={criando}
                title="Novo lembrete"
                className={`${botaoIcone} ${criando ? "bg-fundo" : ""}`}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
              {ATALHOS.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setAberto(false)} aria-label={l.rotulo} title={l.rotulo} className={botaoIcone}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d={l.icone} />
                  </svg>
                </Link>
              ))}
            </nav>
          </div>
          {criando && <NovoLembrete aoTerminar={() => setCriando(false)} />}
          {avisos.length === 0 ? (
            <p className="px-4 py-6 text-center text-suave">Nada precisando de ação por enquanto.</p>
          ) : (
            <ul className="max-h-[60dvh] overflow-y-auto rounded-b-2xl">
              {avisos.map((a) => (
                <ItemAviso
                  key={a.chave}
                  aviso={a}
                  aberto={expandido === a.chave}
                  alternar={() => setExpandido((e) => (e === a.chave ? null : a.chave))}
                  fechar={() => setAberto(false)}
                />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// Lembrete sem aluno, criado pelo "+" do sino (com aluno, cria-se pela ficha).
function NovoLembrete({ aoTerminar }: { aoTerminar: () => void }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()));
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setErro(null);
        iniciar(async () => {
          const r = await criarLembrete({ texto, data, alunoId: null });
          if (r.erro) return setErro(r.erro);
          avisar("Lembrete criado");
          aoTerminar();
          router.refresh();
        });
      }}
      className="flex flex-col gap-2 border-b border-[#eef1f6] bg-fundo/60 px-4 py-3"
    >
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={300}
        placeholder="Ex.: pagar a LA Educação"
        aria-label="Lembrete"
        className="h-10 rounded-lg border border-borda bg-white px-3 outline-none focus:border-azul"
      />
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <CampoData name="lembrete_data" valor={data} aoMudar={setData} className="h-10 w-full rounded-lg border border-borda bg-white px-3 outline-none focus:border-azul" />
        </div>
        <button type="submit" disabled={salvando || !texto.trim() || !data} className="h-10 rounded-lg bg-marinho px-4 font-semibold text-white disabled:opacity-50">
          {salvando ? "Criando…" : "Criar"}
        </button>
      </div>
      {erro && (
        <p role="alert" className="text-sm font-semibold text-perigo">
          {erro}
        </p>
      )}
    </form>
  );
}

function ItemAviso({ aviso: a, aberto, alternar, fechar }: { aviso: Aviso; aberto: boolean; alternar: () => void; fechar: () => void }) {
  const router = useRouter();
  const [usouWhats, setUsouWhats] = useState(false);
  // Aniversário: a imagem vai junto (copiada para colar na conversa).
  const arquivo = useRef<File | null>(null);
  useEffect(() => {
    if (a.tipo !== "aniversario") return;
    let ativo = true;
    void prepararImagem(IMAGEM_ANIVERSARIO, NOME_IMAGEM).then((f) => {
      if (ativo) arquivo.current = f;
    });
    return () => {
      ativo = false;
    };
  }, [a.tipo]);
  const comImagem = a.tipo === "aniversario";

  async function enviarWhats(e: React.MouseEvent) {
    if (!a.whatsapp) return;
    setUsouWhats(true);
    if (!comImagem) return; // segue o link normal
    e.preventDefault();
    // Celular e computador: "Compartilhar" com a imagem já anexada; a pessoa escolhe WhatsApp e o aluno.
    const texto = new URL(a.whatsapp).searchParams.get("text") ?? "";
    if (podeCompartilharImagem(arquivo.current)) {
      const r = await compartilharImagem(arquivo.current, texto);
      if (r === "compartilhado") return;
      if (r === "cancelado") {
        setUsouWhats(false);
        return;
      }
      // falhou: segue para copiar e abrir a conversa
    }
    const copiou = await copiarImagem(IMAGEM_ANIVERSARIO);
    if (!copiou) baixarImagem(IMAGEM_ANIVERSARIO, NOME_IMAGEM);
    const aba = window.open(a.whatsapp, "_blank", "noopener,noreferrer");
    // Alguns navegadores barram abrir a conversa depois de copiar: abre na mesma aba.
    if (!aba) window.location.assign(a.whatsapp);
  }
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const info = TIPOS_AVISO[a.tipo];

  function feito() {
    setErro(null);
    iniciar(async () => {
      const r = await marcarFeito({
        chave: a.chave,
        tipo: a.tipo,
        alunoId: a.alunoId,
        matriculaId: a.matriculaId,
        titulo: a.titulo,
        detalhe: a.detalhe,
        desde: a.desde,
        whatsapp: usouWhats,
      });
      if (r.erro) setErro(r.erro);
      else {
        avisar("Feito");
        router.refresh();
      }
    });
  }

  return (
    <li className={`border-b border-l-4 border-b-[#eef1f6] ${a.atraso > 0 ? "border-l-perigo" : "border-l-transparent"} ${aberto ? "bg-fundo/60" : ""}`}>
      <div className="flex items-stretch">
      <button type="button" onClick={alternar} aria-expanded={aberto} className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3 text-left hover:bg-fundo">
        <span className="flex items-center justify-between gap-2">
          <b className="truncate">{a.nome}</b>
          <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold ${info.cor}`}>{info.rotulo}</span>
        </span>
        <span className={`text-sm text-suave ${aberto ? "" : "truncate"}`}>{a.detalhe}</span>
        {a.atraso > 0 && <span className="text-xs font-bold text-perigo uppercase">{textoAtraso(a.atraso)}</span>}
      </button>
      {comImagem && a.whatsapp && !aberto && (
        <a
          href={a.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          onClick={enviarWhats}
          aria-label={`Enviar parabéns por WhatsApp para ${a.nome}`}
          title="Enviar parabéns por WhatsApp (com a imagem)"
          className="mr-3 flex shrink-0 items-center self-center rounded-full transition-transform hover:scale-110"
        >
          <IconeWhatsApp className="h-8 w-8" />
        </a>
      )}
      </div>
      {aberto && (
        <div className="flex flex-col gap-2 px-4 pb-3">
          <div className="flex items-center gap-2">
            {a.whatsapp ? (
              <a
                href={a.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                onClick={enviarWhats}
                aria-label={comImagem ? `Enviar parabéns por WhatsApp para ${a.nome}` : `Enviar WhatsApp para ${a.nome}`}
                title={comImagem ? "Enviar parabéns" : "Enviar WhatsApp"}
                className="flex h-8 w-8 items-center justify-center rounded-full transition-transform hover:scale-110"
              >
                <IconeWhatsApp className="h-8 w-8" />
              </a>
            ) : (
              a.tipo === "aniversario" && <span className="text-sm text-suave">Sem WhatsApp cadastrado.</span>
            )}
            <button
              type="button"
              onClick={feito}
              disabled={salvando}
              aria-label={salvando ? "Registrando" : "Marcar como feito"}
              title="Feito"
              className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-azul text-azul hover:bg-azul hover:text-white disabled:animate-pulse disabled:opacity-60"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </button>
            {(a.link || a.alunoId) && (
            <Link
              href={a.link ?? `/alunos/${a.alunoId}`}
              onClick={fechar}
              aria-label={a.link ? `Abrir ${a.nome}` : `Abrir a ficha de ${a.nome}`}
              title={a.link ? "Abrir" : "Abrir ficha"}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eceefb] text-marinho hover:bg-marinho hover:text-white"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 14h8M8 18h5" />
              </svg>
            </Link>
            )}
          </div>
          {erro && (
            <p role="alert" className="text-sm font-semibold text-perigo">
              {erro}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

