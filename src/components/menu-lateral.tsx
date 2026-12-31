"use client";

import Image from "next/image";
import { Avatar } from "@/components/avatar";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sair } from "@/lib/auth/actions";
import { GRUPOS, SISTEMA, grupoAtivo, hrefAtivo, type Grupo, type Item } from "./menu-itens";
import chapeu from "../../public/marca/chapeu.png";

const SAIR = "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9";

function Icone({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

// Nome da seção ao lado do ícone, quando o menu está recolhido.
function Dica({ texto, acima = false }: { texto: string; acima?: boolean }) {
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute z-50 hidden whitespace-nowrap ${acima ? "bottom-full left-1/2 mb-2 -translate-x-1/2" : "left-full top-1/2 ml-3 -translate-y-1/2"} rounded-lg bg-[#0b1033] px-3 py-1.5 text-sm font-semibold text-white opacity-0 shadow-lg transition-opacity md:block md:group-hover:opacity-100 md:group-focus-visible:opacity-100`}
    >
      {texto}
    </span>
  );
}


// Computador: cartão escuro que recolhe para só ícones (nome aparece ao passar o mouse) e,
// expandido, fica por cima da página. Celular: barra inferior com ícone e nome.
export function MenuLateral({ nome, foto }: { nome: string; foto: string | null }) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [grupoAberto, setGrupoAberto] = useState<string | null>(null);
  const alvo = hrefAtivo(pathname);
  const grupoDaTela = grupoAtivo(pathname)?.id ?? null;

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  // Alturas e espaços crescem com a tela; em tela baixa ficam no mínimo, para o menu não rolar.
  const classeLinha = "relative flex h-[clamp(2.25rem,calc(10dvh-1.9rem),3rem)] w-full items-center gap-3.5 rounded-xl text-[15px] font-medium";
  const cor = (ativo: boolean) => (ativo ? "bg-white/12 text-white" : "text-[#aeb9e3] hover:bg-white/8 hover:text-white");

  // Menu aberto: o grupo abre e fecha no lugar, um por vez. Recolhido: o ícone leva à primeira tela e as outras aparecem
  // num quadro ao lado (mouse ou teclado; em tela de toque, as abas no topo da página fazem esse papel).
  function grupo(g: Grupo) {
    const ativo = g.id === grupoDaTela;
    const unica = g.telas.length === 1;
    if (aberto && !unica) {
      const expandido = grupoAberto === g.id;
      return (
        <div key={g.id}>
          <button
            type="button"
            aria-expanded={expandido}
            aria-controls={`menu-${g.id}`}
            onClick={() => setGrupoAberto(expandido ? null : g.id)}
            className={`${classeLinha} px-3.5 ${cor(ativo && !expandido)} ${ativo ? "text-white" : ""}`}
          >
            <Icone d={g.icone} />
            <span className="flex-1 truncate text-left">{g.rotulo}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${expandido ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <ul id={`menu-${g.id}`} hidden={!expandido} className="mt-1 mb-1.5 ml-6 border-l border-white/15 pl-3">
            {g.telas.map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  onClick={() => setAberto(false)}
                  aria-current={t.href === alvo ? "page" : undefined}
                  className={`flex h-[clamp(2rem,calc(9dvh-1.75rem),2.75rem)] items-center rounded-lg px-3.5 text-[15px] ${cor(t.href === alvo)}`}
                >
                  <span className="truncate">{t.rotulo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      );
    }
    return (
      <div key={g.id} className="group relative">
        <Link
          href={g.telas[0].href}
          onClick={() => setAberto(false)}
          aria-current={g.telas[0].href === alvo ? "page" : undefined}
          aria-label={aberto ? undefined : g.rotulo}
          className={`${classeLinha} ${aberto ? "px-3.5" : "justify-center"} ${cor(ativo)}`}
        >
          <Icone d={g.icone} />
          {aberto && <span className="truncate">{g.rotulo}</span>}
        </Link>
        {!aberto && unica && <Dica texto={g.rotulo} />}
        {!aberto && !unica && (
          <div className="absolute top-0 left-full z-50 hidden pl-3 group-focus-within:block group-hover:block pointer-coarse:!hidden">
            <div className="w-56 rounded-xl bg-[#0b1033] p-2 shadow-lg">
              <p className="px-3 pt-1 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8f9bd0]">{g.rotulo}</p>
              {g.telas.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  // Tira o foco para o quadro fechar depois da escolha.
                  onClick={(e) => e.currentTarget.blur()}
                  aria-current={t.href === alvo ? "page" : undefined}
                  className={`flex h-10 items-center rounded-lg px-3 text-[15px] font-medium ${cor(t.href === alvo)}`}
                >
                  {t.rotulo}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Rodapé (Configurações, Notificações, Sair): só ícones. Recolhido, um abaixo do outro como os demais; aberto, lado a
  // lado no pé do menu, com o nome no balão acima.
  const classeRodape = `group relative flex h-[clamp(2.25rem,5.5dvh,2.75rem)] items-center justify-center rounded-xl ${aberto ? "flex-1" : "w-full"}`;
  function linkRodape({ href, rotulo, icone }: Item) {
    const ativo = alvo === href;
    return (
      <Link
        key={href}
        href={href}
        onClick={() => setAberto(false)}
        aria-current={ativo ? "page" : undefined}
        aria-label={rotulo}
        className={`${classeRodape} ${ativo ? "bg-white/12 text-white" : "text-[#aeb9e3] hover:bg-white/8 hover:text-white"}`}
      >
        <Icone d={icone} />
        <Dica texto={rotulo} acima={aberto} />
      </Link>
    );
  }

  // Recolhido, o título vira só espaço (a linha divisória separa as seções).
  const titulo = (texto: string) =>
    aberto ? (
      <p className="hidden px-1 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7f8cc4] md:block">{texto}</p>
    ) : (
      <span aria-hidden="true" className="hidden pt-2 md:block" />
    );

  return (
    <>
    <BarraCelular pathname={pathname} />
    <div className="relative hidden w-[5.75rem] shrink-0 p-3 pr-0 md:block print:hidden">
      {aberto && <div aria-hidden="true" onClick={() => setAberto(false)} className="fixed inset-0 z-30 hidden bg-marinho/20 md:block" />}
      <nav
        aria-label="Seções"
        className={`flex items-center bg-marinho md:absolute md:inset-y-3 md:left-3 md:z-40 md:h-auto md:flex-col md:items-stretch md:justify-start md:rounded-2xl md:px-3 md:py-4 md:shadow-[0_10px_30px_rgb(0_23_128/0.25)] md:transition-[width] md:duration-200 ${
          aberto ? "md:w-64" : "md:w-[4.75rem]"
        }`}
      >
        {/* Chapéu da marca, apagado, ao fundo */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden rounded-2xl md:block">
          <Image
            src={chapeu}
            alt=""
            sizes="320px"
            className="absolute -bottom-6 -left-10 w-80 max-w-none -rotate-12 opacity-[0.07] blur-[1.5px] brightness-0 invert"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setGrupoAberto(grupoDaTela);
            setAberto(!aberto);
          }}
          aria-expanded={aberto}
          aria-label={aberto ? "Recolher menu" : "Expandir menu"}
          className="absolute -right-3.5 top-7 z-10 hidden h-7 w-7 items-center justify-center rounded-full border border-borda bg-white text-marinho shadow-md hover:bg-fundo md:flex"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d={aberto ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
          </svg>
        </button>

        {/* Perfil */}
        <div className="relative hidden border-b border-white/10 pb-4 md:block">
          <Link
            href="/perfil"
            onClick={() => setAberto(false)}
            aria-label={aberto ? undefined : "Meu perfil"}
            aria-current={pathname === "/perfil" ? "page" : undefined}
            className={`group relative flex items-center gap-3 rounded-xl p-1 hover:bg-white/8 ${aberto ? "" : "justify-center"}`}
          >
            <Avatar nome={nome} foto={foto} tamanho={44} className="ring-2 ring-white/15" />
            {aberto ? (
              <span className="min-w-0 leading-tight">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7f8cc4]">Meu perfil</span>
                <span className="block truncate font-semibold text-white">{nome}</span>
              </span>
            ) : (
              <Dica texto="Meu perfil" />
            )}
          </Link>
        </div>

        <div className="relative flex flex-col gap-[clamp(0.125rem,calc(3dvh-1.1rem),0.5rem)]">
          {titulo("Principal")}
          {GRUPOS.map(grupo)}
        </div>
        <div
          className={`relative mt-2 flex gap-0.5 border-t border-white/10 pt-2 ${aberto ? "mt-auto flex-row" : "flex-col"}`}
        >
          {SISTEMA.map(linkRodape)}
          <form action={sair} className={aberto ? "flex flex-1" : ""}>
            <button
              type="submit"
              aria-label="Sair"
              className={`${classeRodape} w-full text-[#aeb9e3] hover:bg-white/8 hover:text-white`}
            >
              <Icone d={SAIR} />
              <Dica texto="Sair" acima={aberto} />
            </button>
          </form>
        </div>
      </nav>
    </div>
    </>
  );
}

// Abas com as telas do grupo, no topo da página: celular e telas de toque (no computador, o menu já mostra).
// Só nas telas do próprio menu; na ficha e no cadastro não aparecem.
export function AbasDoGrupo() {
  const pathname = usePathname();
  const g = grupoAtivo(pathname);
  if (!g || g.telas.length < 2 || !g.telas.some((t) => t.href === pathname)) return null;
  return (
    <nav aria-label={`Telas de ${g.rotulo}`} className="mb-4 flex gap-1 rounded-2xl bg-white p-1.5 md:hidden md:pointer-coarse:flex print:hidden">
      {g.telas.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === pathname ? "page" : undefined}
          className={`flex h-11 min-w-0 flex-1 items-center justify-center rounded-xl px-1 text-sm font-semibold ${
            t.href === pathname ? "bg-marinho text-white" : "text-[#2a3352] active:bg-fundo"
          }`}
        >
          {t.curto}
        </Link>
      ))}
    </nav>
  );
}

// Celular: a barra leva à primeira tela de cada grupo (as outras ficam nas abas no topo); o resto fica no painel "Mais".
const NA_BARRA: Item[] = GRUPOS.filter((g) => !g.noMais).map((g) => ({ href: g.telas[0].href, rotulo: g.rotulo, curto: g.rotulo, icone: g.icone }));
const NO_MAIS: Item[] = [
  ...GRUPOS.filter((g) => g.noMais).flatMap((g) => g.telas.map((t, i) => (i === 0 ? { ...t, rotulo: g.rotulo } : t))),
  ...SISTEMA,
];
const ICONE_MAIS = "M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z";
const COLUNAS = NA_BARRA.length + 1;

// Celular: barra branca flutuante (afastada das bordas e da área de gesto), só com ícones; o item ativo sobe num círculo encaixado num recorte da barra.
// O último botão, "Mais", abre o painel com as outras telas e fica marcado quando uma delas está aberta.
// Também dá para segurar a barra e arrastar o dedo para o lado: o círculo acompanha e, ao soltar, abre a tela daquela posição.
export function BarraCelular({ pathname }: { pathname: string }) {
  const painel = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [maisAberto, setMaisAberto] = useState(false);
  const alvo = hrefAtivo(pathname);
  const grupo = grupoAtivo(pathname);
  const maisAtivo = NO_MAIS.some((i) => i.href === alvo);
  const ativoTela = maisAtivo ? NA_BARRA.length : NA_BARRA.findIndex((i) => i.href === grupo?.telas[0].href);

  // Arrasto: dedo = posição do dedo na barra (0 a 1); destino = coluna escolhida ao soltar, até a tela nova abrir.
  const [dedo, setDedo] = useState<number | null>(null);
  const [destino, setDestino] = useState<number | null>(null);
  const [telaVista, setTelaVista] = useState(pathname);
  if (pathname !== telaVista) {
    setTelaVista(pathname);
    setDestino(null);
  }
  const toque = useRef<{ id: number; x0: number; arrastando: boolean } | null>(null);
  const engoleClique = useRef(false);
  const colunaDe = (fracao: number) => Math.min(COLUNAS - 1, Math.max(0, Math.floor(fracao * COLUNAS)));
  const fracaoDo = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  };

  const ativo = dedo !== null ? colunaDe(dedo) : (destino ?? ativoTela);
  const meia = 0.5 / COLUNAS;
  const x =
    dedo !== null
      ? `${Math.min(1 - meia, Math.max(meia, dedo)) * 100}%`
      : `${((ativo < 0 ? 0 : ativo) + 0.5) * (100 / COLUNAS)}%`;
  const iconeCirculo = ativo === NA_BARRA.length ? ICONE_MAIS : NA_BARRA[ativo]?.icone;

  function soltar(e: React.PointerEvent<HTMLElement>) {
    const t = toque.current;
    toque.current = null;
    if (!t || t.id !== e.pointerId || !t.arrastando) return;
    engoleClique.current = true;
    setTimeout(() => (engoleClique.current = false), 400);
    const col = colunaDe(fracaoDo(e));
    setDedo(null);
    if (col === NA_BARRA.length) {
      painel.current?.showModal();
      setMaisAberto(true);
    } else if (col !== ativoTela) {
      setDestino(col);
      router.push(NA_BARRA[col].href);
    }
  }
  const recorte = "radial-gradient(circle at var(--entalhe) 0, transparent 37px, #000 38px)";
  const estilo = {
    ...(ativo >= 0 ? { maskImage: recorte, WebkitMaskImage: recorte } : {}),
  } as CSSProperties;

  // Fecha ao mudar de tela (inclusive pelo voltar do aparelho) e se a janela passar para o tamanho de computador.
  useEffect(() => {
    painel.current?.close();
  }, [pathname]);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const fechar = () => painel.current?.close();
    mq.addEventListener("change", fechar);
    return () => mq.removeEventListener("change", fechar);
  }, []);

  return (
    <>
    {/* Desfoque embaixo e dos lados da barra, até a borda da tela: o texto da página não aparece legível por baixo dela. */}
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(env(safe-area-inset-bottom)+4.75rem)] mask-[linear-gradient(to_top,#000_55%,transparent)] backdrop-blur-[6px] md:hidden print:hidden"
    />
    <nav
      aria-label="Seções"
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-1/2 z-30 w-[calc(100%-2.5rem)] max-w-sm -translate-x-1/2 touch-none select-none md:hidden print:hidden"
      style={{ "--entalhe": x, transition: dedo !== null ? "none" : "--entalhe 300ms ease" } as CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        toque.current = { id: e.pointerId, x0: e.clientX, arrastando: false };
      }}
      onPointerMove={(e) => {
        const t = toque.current;
        if (!t || t.id !== e.pointerId) return;
        if (!t.arrastando) {
          if (Math.abs(e.clientX - t.x0) < 10) return;
          t.arrastando = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        const f = fracaoDo(e);
        // Vibra de leve ao passar para outra aba (Android; o iPhone não deixa).
        if (dedo === null || colunaDe(f) !== colunaDe(dedo)) navigator.vibrate?.(8);
        setDedo(f);
      }}
      onPointerUp={soltar}
      onPointerCancel={() => {
        toque.current = null;
        setDedo(null);
      }}
      onClickCapture={(e) => {
        // O dedo que arrastou não conta como toque no ícone onde parou.
        if (engoleClique.current) {
          engoleClique.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* Desfoque sem cor no recorte, atrás do círculo, com a borda sumindo aos poucos. Fica fora da sombra da barra: dentro de um elemento com filter ou mask o
          desfoque não enxerga a página. */}
      {ativo >= 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 size-[92px] -translate-x-1/2 -translate-y-1/2 rounded-full mask-[radial-gradient(circle,#000_36px,transparent_46px)] backdrop-blur-[6px]"
          style={{ left: "var(--entalhe)" }}
        />
      )}
      <div className="relative drop-shadow-[0_-6px_18px_rgb(0_23_128/0.12)]">
      <div className="rounded-[1.75rem] bg-white" style={estilo}>
        <div className="grid h-16" style={{ gridTemplateColumns: `repeat(${COLUNAS}, minmax(0, 1fr))` }}>
          {NA_BARRA.map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.rotulo}
              aria-current={i === ativo ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[#9aa3b8] active:text-marinho ${i === ativo ? "justify-end pb-2.5" : ""}`}
            >
              {i === ativo ? (
                <span className="text-[11px] font-bold text-marinho">{item.curto}</span>
              ) : (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d={item.icone} />
                </svg>
              )}
            </Link>
          ))}
          <button
            type="button"
            aria-label="Mais telas"
            aria-haspopup="dialog"
            aria-expanded={maisAberto}
            onClick={() => {
              painel.current?.showModal();
              setMaisAberto(true);
            }}
            className={`flex flex-col items-center justify-center gap-1 text-[#9aa3b8] active:text-marinho ${ativo === NA_BARRA.length ? "justify-end pb-2.5" : ""}`}
          >
            {ativo === NA_BARRA.length ? (
              <span className="text-[11px] font-bold text-marinho">Mais</span>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d={ICONE_MAIS} />
              </svg>
            )}
          </button>
        </div>
      </div>
      </div>
      {ativo >= 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-marinho text-white shadow-[0_3px_8px_rgb(0_23_128/0.18)]"
          style={{ left: "var(--entalhe)" }}
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d={iconeCirculo} />
          </svg>
        </span>
      )}
    </nav>

    <dialog
      ref={painel}
      aria-labelledby="mais-titulo"
      onClose={() => setMaisAberto(false)}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none translate-y-0 overscroll-contain rounded-t-3xl bg-white transition-transform duration-200 backdrop:bg-marinho/30 starting:open:translate-y-full motion-reduce:transition-none md:hidden print:hidden"
    >
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="mais-titulo" className="font-titulo text-xl font-bold text-marinho">Mais</h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => painel.current?.close()}
            className="-mr-2 flex size-11 items-center justify-center rounded-full text-suave active:bg-fundo"
          >
            <Icone d="M6 6l12 12M18 6 6 18" />
          </button>
        </div>
        <nav aria-label="Mais telas" className="grid grid-cols-2 gap-3">
          {NO_MAIS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => painel.current?.close()}
              aria-current={item.href === alvo ? "page" : undefined}
              className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl px-1 py-3 text-center text-sm font-semibold leading-tight ${
                item.href === alvo ? "bg-marinho text-white" : "bg-fundo text-marinho active:bg-borda"
              }`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d={item.icone} />
              </svg>
              {item.rotulo}
            </Link>
          ))}
        </nav>
      </div>
    </dialog>
    </>
  );
}
