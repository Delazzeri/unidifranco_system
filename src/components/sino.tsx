"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { TIPOS_AVISO, type Aviso } from "@/lib/notificacoes";
import { marcarFeito } from "@/app/(sistema)/notificacoes/actions";
import {
  IMAGEM_ANIVERSARIO,
  baixarImagem,
  compartilharImagem,
  copiarImagem,
  podeCompartilharImagem,
  prepararImagem,
} from "@/lib/whatsapp-imagem";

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

const ICONE_SINO = "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0";

// Sino do cabeçalho: contador, balão com o resumo do aviso novo e lista com as ações.
export function Sino({ avisos, total, usuarioId }: { avisos: Aviso[]; total: number; usuarioId: string }) {
  const [aberto, setAberto] = useState(false);
  const [expandido, setExpandido] = useState<string | null>(null);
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
        <div className="absolute right-12 top-1/2 z-40 flex -translate-y-1/2 items-center">
          <button
            type="button"
            onClick={() => abrir(balao.chave)}
            className={`flex max-w-[min(22rem,calc(100vw-12rem))] items-center gap-2 rounded-full py-2 ${balao.atraso > 0 ? "bg-perigo hover:bg-[#962020]" : "bg-marinho hover:bg-azul"} pr-3 pl-3.5 text-left text-sm font-bold tracking-wide text-white uppercase shadow-[0_8px_24px_rgb(0_23_128/0.3)]`}
          >
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#ffcf5c]" />
            <span className="truncate">{balao.atraso > 0 ? `Atrasado: ${balao.titulo}` : balao.titulo}</span>
            {novos.length > 1 && <span className="shrink-0 rounded-full bg-white/20 px-1.5 text-xs">+{novos.length - 1}</span>}
          </button>
          {/* setinha apontando para o sino */}
          <span aria-hidden="true" className={`-ml-1.5 h-3 w-3 rotate-45 ${balao.atraso > 0 ? "bg-perigo" : "bg-marinho"}`} />
          <button
            type="button"
            onClick={() => guardarVistos(usuarioId, avisos.map(idVisto))}
            aria-label="Dispensar aviso"
            className="absolute -top-2 -left-2 flex h-5 w-5 items-center justify-center rounded-full border border-borda bg-white text-xs text-suave shadow hover:text-marinho"
          >
            ×
          </button>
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
        <div className="fixed inset-x-3 top-[4.5rem] z-50 flex md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-[26rem] flex-col overflow-hidden rounded-2xl border border-borda bg-white shadow-[0_16px_40px_rgb(0_23_128/0.18)]">
          <div className="flex items-baseline justify-between border-b border-[#eef1f6] px-4 py-3">
            <h2 className="font-bold">Notificações</h2>
            {total > 0 && (
              <span className="text-sm text-suave">
                {total} para ver
                {atrasados > 0 && <b className="text-perigo"> · {atrasados} {atrasados === 1 ? "atrasado" : "atrasados"}</b>}
              </span>
            )}
          </div>
          {avisos.length === 0 ? (
            <p className="px-4 py-6 text-center text-suave">Nada precisando de ação por enquanto.</p>
          ) : (
            <ul className="max-h-[60dvh] overflow-y-auto">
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
          <div className="grid grid-cols-3 border-t border-[#eef1f6] text-center text-sm font-semibold text-azul">
            <Link href="/acompanhamento" onClick={() => setAberto(false)} className="px-2 py-3 hover:bg-fundo">
              Acompanhamento
            </Link>
            <Link href="/registros" onClick={() => setAberto(false)} className="border-x border-[#eef1f6] px-2 py-3 hover:bg-fundo">
              Registros
            </Link>
            <Link href="/notificacoes" onClick={() => setAberto(false)} className="px-2 py-3 hover:bg-fundo">
              Configurar
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function ItemAviso({ aviso: a, aberto, alternar, fechar }: { aviso: Aviso; aberto: boolean; alternar: () => void; fechar: () => void }) {
  const router = useRouter();
  const [usouWhats, setUsouWhats] = useState(false);
  // Aniversário: a imagem vai junto (copiada para colar na conversa).
  const [dicaWhats, setDicaWhats] = useState<"copiada" | "baixada" | "compartilhada" | null>(null);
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
  const [linkBloqueado, setLinkBloqueado] = useState(false);
  const comImagem = a.tipo === "aniversario";

  async function enviarWhats(e: React.MouseEvent) {
    if (!a.whatsapp) return;
    setUsouWhats(true);
    if (!comImagem) return; // segue o link normal
    e.preventDefault();
    // Celular: compartilhar com a imagem já anexada; a pessoa escolhe WhatsApp e o aluno.
    const texto = new URL(a.whatsapp).searchParams.get("text") ?? "";
    if (podeCompartilharImagem(arquivo.current)) {
      const r = await compartilharImagem(arquivo.current, texto);
      if (r === "compartilhado") {
        setDicaWhats("compartilhada");
        return;
      }
      if (r === "cancelado") {
        setUsouWhats(false);
        return;
      }
      // falhou: segue para copiar e abrir a conversa
    }
    const copiou = await copiarImagem(IMAGEM_ANIVERSARIO);
    if (!copiou) baixarImagem(IMAGEM_ANIVERSARIO, NOME_IMAGEM);
    setDicaWhats(copiou ? "copiada" : "baixada");
    const aba = window.open(a.whatsapp, "_blank", "noopener,noreferrer");
    // Alguns navegadores barram abrir a conversa depois de copiar: mostra o link para tocar.
    setLinkBloqueado(!aba);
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
      else router.refresh();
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
          className="my-3 mr-3 flex w-11 shrink-0 items-center justify-center rounded-xl bg-[#1f9d55] text-white hover:bg-[#178246]"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
          </svg>
        </a>
      )}
      </div>
      {dicaWhats && !aberto && <DicaWhats dica={dicaWhats} link={linkBloqueado ? a.whatsapp : null} />}
      {aberto && (
        <div className="flex flex-col gap-2 px-4 pb-3">
          <div className="flex flex-wrap gap-2">
            {a.whatsapp ? (
              <a
                href={a.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                onClick={enviarWhats}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1f9d55] px-3 text-sm font-semibold text-white hover:bg-[#178246]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z" />
                </svg>
                {comImagem ? "Enviar parabéns" : "Enviar WhatsApp"}
              </a>
            ) : (
              a.tipo === "aniversario" && <span className="self-center text-sm text-suave">Sem WhatsApp cadastrado.</span>
            )}
            <button
              type="button"
              onClick={feito}
              disabled={salvando}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-azul px-3 text-sm font-semibold text-azul hover:bg-azul hover:text-white disabled:opacity-60"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              {salvando ? "Registrando…" : "Feito"}
            </button>
            <Link href={`/alunos/${a.alunoId}`} onClick={fechar} className="inline-flex h-9 items-center px-2 text-sm font-semibold text-azul hover:underline">
              Abrir ficha
            </Link>
          </div>
          {dicaWhats && <DicaWhats dica={dicaWhats} link={linkBloqueado ? a.whatsapp : null} />}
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

// Depois de copiar (ou baixar) a imagem: como colocar na conversa.
function DicaWhats({ dica, link }: { dica: "copiada" | "baixada" | "compartilhada"; link: string | null }) {
  return (
    <div role="status" className="mx-4 mb-3 flex flex-col gap-1 rounded-lg bg-sucesso-claro px-3 py-2 text-sm text-tinta">
      {dica === "compartilhada" ? (
        <p>
          <b className="text-sucesso">✓ Enviado para o compartilhamento.</b> Se o texto não apareceu junto da imagem, ele
          está copiado: segure o dedo no campo de mensagem e toque em <b>Colar</b>. Depois, toque em <b>Feito</b>.
        </p>
      ) : dica === "copiada" ? (
        <p>
          <b className="text-sucesso">✓ Imagem copiada.</b> Na conversa, cole a imagem (no computador: <b>Ctrl+V</b>; no
          celular: segure o dedo no campo de mensagem e toque em <b>Colar</b>) e envie. O texto já está escrito.
        </p>
      ) : (
        <p>
          <b className="text-sucesso">✓ Imagem baixada.</b> Na conversa, toque no clipe 📎, escolha a imagem
          “feliz-aniversario-unidifranco” e envie. O texto já está escrito.
        </p>
      )}
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-azul underline">
          Abrir a conversa no WhatsApp
        </a>
      )}
    </div>
  );
}
