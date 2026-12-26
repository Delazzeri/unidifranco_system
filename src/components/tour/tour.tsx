"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { marcarTourVisto } from "@/lib/tour-actions";
import { tourCompleto, tourDaTela, type Passo } from "./passos";

// Tour guiado (Fase 8): um passo por vez, letra grande, o que está sendo explicado fica em destaque.
// Abre sozinho no 1º acesso da conta. O botão "?" mostra o tour da tela; "Ver o tour de novo" (perfil), o completo.

const EVENTO = "tour:iniciar";
type Modo = "completo" | "tela";

export function iniciarTour(modo: Modo) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: modo }));
}

function visivel(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}

function acharAlvo(seletor?: string): Element | null {
  if (!seletor) return null;
  return Array.from(document.querySelectorAll(seletor)).find(visivel) ?? null;
}

type Caixa = { top: number; left: number; width: number; height: number };

export function Tour({ nome, primeiraVez }: { nome: string; primeiraVez: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [passos, setPassos] = useState<Passo[] | null>(null);
  const [modo, setModo] = useState<Modo>("tela");
  const [i, setI] = useState(0);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [celular, setCelular] = useState(false);
  const [procurando, setProcurando] = useState(false);
  const proximoRef = useRef<HTMLButtonElement>(null);
  const jaAbriu = useRef(false);

  const fechar = useCallback(() => {
    if (modo === "completo") void marcarTourVisto().catch(() => undefined);
    setPassos(null);
    setCaixa(null);
  }, [modo]);

  // Pedidos de início (botão "?" e botão do perfil).
  useEffect(() => {
    const aoIniciar = (e: Event) => {
      const m = (e as CustomEvent<Modo>).detail;
      setModo(m);
      setI(0);
      setPassos(m === "completo" ? tourCompleto(nome) : tourDaTela(window.location.pathname));
    };
    window.addEventListener(EVENTO, aoIniciar);
    return () => window.removeEventListener(EVENTO, aoIniciar);
  }, [nome]);

  // 1º acesso: abre sozinho uma vez.
  useEffect(() => {
    if (!primeiraVez || jaAbriu.current) return;
    jaAbriu.current = true;
    const t = setTimeout(() => iniciarTour("completo"), 600);
    return () => clearTimeout(t);
  }, [primeiraVez]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const atualizar = () => setCelular(mq.matches);
    atualizar();
    mq.addEventListener("change", atualizar);
    return () => mq.removeEventListener("change", atualizar);
  }, []);

  const passo = passos?.[i];

  // Passo em outra página (tour completo): navega e espera o destaque aparecer.
  useEffect(() => {
    if (passo?.pagina && passo.pagina !== pathname) router.push(passo.pagina);
  }, [passo, pathname, router]);

  // Acompanha a posição do destaque (rolagem, mudança de tamanho, página carregando).
  useLayoutEffect(() => {
    if (!passo) return;
    let quadro = 0;
    let rolou = false;
    const inicio = Date.now();
    const medir = () => {
      const naPagina = !passo.pagina || passo.pagina === window.location.pathname;
      const el = naPagina ? acharAlvo(passo.alvo) : null;
      if (el) {
        if (!rolou) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          rolou = true;
        }
        const r = el.getBoundingClientRect();
        setCaixa((c) =>
          c && c.top === r.top && c.left === r.left && c.width === r.width && c.height === r.height
            ? c
            : { top: r.top, left: r.left, width: r.width, height: r.height },
        );
        setProcurando(false);
      } else {
        setCaixa(null);
        // Espera a outra página carregar (até 5 s) ou o elemento aparecer (1 s); depois mostra o texto no meio.
        setProcurando(!naPagina ? Date.now() - inicio < 5000 : Boolean(passo.alvo) && Date.now() - inicio < 1000);
      }
      quadro = requestAnimationFrame(medir);
    };
    medir();
    return () => cancelAnimationFrame(quadro);
  }, [passo]);

  useEffect(() => {
    if (passo && !procurando) proximoRef.current?.focus();
  }, [passo, procurando]);

  useEffect(() => {
    if (!passos) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, passos.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [passos, fechar]);

  if (!passos || !passo) return null;

  const ultimo = i === passos.length - 1;
  const texto = celular && passo.celular ? passo.celular : passo.texto;
  const folga = 8;
  // A janela fica do lado oposto ao destaque (em cima ou embaixo); sem destaque, no meio.
  const destaqueEmBaixo = caixa ? caixa.top + caixa.height / 2 > window.innerHeight / 2 : false;
  const posicao = !caixa
    ? "inset-x-3 top-1/2 -translate-y-1/2"
    : destaqueEmBaixo
      ? "inset-x-3 top-4 md:top-20"
      : "inset-x-3 bottom-4 max-md:bottom-24";

  return (
    <div className="fixed inset-0 z-[100] print:hidden" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      {/* Fundo escurecido; o destaque é um "furo" com sombra grande em volta. */}
      {caixa ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-2xl"
          style={{
            top: caixa.top - folga,
            left: caixa.left - folga,
            width: caixa.width + folga * 2,
            height: caixa.height + folga * 2,
            boxShadow: "0 0 0 4px #ffd166, 0 0 0 9999px rgb(0 10 60 / 0.6)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgb(0_10_60/0.6)]" />
      )}

      <div
        className={`fixed mx-auto flex max-w-xl flex-col gap-4 rounded-3xl bg-white p-6 shadow-2xl md:p-7 ${posicao}`}
        aria-live="polite"
      >
        <p className="text-base font-semibold text-suave">
          Passo {i + 1} de {passos.length}
        </p>
        <h2 id="tour-titulo" className="font-titulo text-2xl font-bold text-marinho md:text-3xl">
          {passo.titulo}
        </h2>
        {procurando ? (
          <p className="text-lg text-suave">Abrindo a tela…</p>
        ) : (
          texto.split("\n\n").map((p) => (
            <p key={p} className="text-lg leading-relaxed text-tinta md:text-xl">
              {p}
            </p>
          ))
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setI((n) => Math.max(n - 1, 0))}
            disabled={i === 0}
            className="h-14 rounded-2xl border-2 border-borda px-6 text-lg font-semibold text-marinho disabled:opacity-40"
          >
            Voltar
          </button>
          <button
            ref={proximoRef}
            type="button"
            onClick={() => (ultimo ? fechar() : setI((n) => n + 1))}
            className="h-14 flex-1 rounded-2xl bg-marinho px-6 text-lg font-bold text-white hover:bg-azul"
          >
            {ultimo ? "Terminar" : "Próximo"}
          </button>
          {!ultimo && (
            <button
              type="button"
              onClick={fechar}
              className="h-14 basis-full rounded-2xl px-4 text-lg font-semibold text-suave underline-offset-4 hover:underline sm:basis-auto"
            >
              Sair do tour
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Botão "?" do topo: tour da tela aberta. */
export function BotaoAjuda() {
  return (
    <button
      type="button"
      data-tour="ajuda"
      onClick={() => iniciarTour("tela")}
      aria-label="Ajuda desta tela"
      title="Ajuda desta tela"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-borda text-lg font-bold text-marinho hover:bg-fundo"
    >
      ?
    </button>
  );
}

/** Botão do perfil: tour completo de novo. */
export function BotaoReverTour() {
  return (
    <button
      type="button"
      data-tour="rever-tour"
      onClick={() => iniciarTour("completo")}
      className="h-12 self-start rounded-xl bg-marinho px-5 text-base font-semibold text-white hover:bg-azul"
    >
      Ver o tour de novo
    </button>
  );
}
