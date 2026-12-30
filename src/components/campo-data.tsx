"use client";

import { useEffect, useId, useRef, useState } from "react";

// Campo de data no lugar do calendário do navegador: digita-se dd/mm/aaaa (a máscara põe as barras)
// ou escolhe-se no calendário, com mês e ano em listas para pular direto (ex.: nascimento).
// O formulário recebe a data em aaaa-mm-dd num campo escondido, como no input type="date".

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

function hojeIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function isoParaTexto(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

function textoParaIso(texto: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(a, mes - 1, d));
  if (a < 1900 || data.getUTCFullYear() !== a || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== d) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function mascara(valor: string) {
  const n = valor.replace(/\D/g, "").slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

/** Recusa, já na digitação, o que não pode virar uma data: dia 32, mês 13, 31/04, 29/02 fora do bissexto, ano antes de 1900. */
function podeSer(t: string) {
  const n = t.replace(/\D/g, "");
  if (n.length >= 1 && n[0] > "3") return false;
  const dia = Number(n.slice(0, 2));
  if (n.length >= 2 && (dia < 1 || dia > 31)) return false;
  if (n.length >= 3 && n[2] > "1") return false;
  const mes = Number(n.slice(2, 4));
  if (n.length >= 4) {
    if (mes < 1 || mes > 12) return false;
    if (dia > new Date(Date.UTC(2000, mes, 0)).getUTCDate()) return false; // 2000 é bissexto: 29/02 espera o ano
  }
  if (n.length >= 5 && n[4] !== "1" && n[4] !== "2") return false;
  if (n.length === 8) return textoParaIso(t) !== null;
  return true;
}

const dois = (n: number) => String(n).padStart(2, "0");

export function CampoData({
  name,
  defaultValue,
  valor,
  aoMudar,
  required,
  disabled,
  min,
  max,
  className = "",
}: {
  name: string;
  defaultValue?: string | null;
  /** Modo controlado (aaaa-mm-dd). */
  valor?: string;
  aoMudar?: (iso: string) => void;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
}) {
  const controlado = valor !== undefined;
  const [isoInterno, setIsoInterno] = useState(defaultValue ?? "");
  const iso = controlado ? valor : isoInterno;
  const [texto, setTexto] = useState(isoParaTexto(iso));
  const [aberto, setAberto] = useState(false);
  const [recusado, setRecusado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const idCalendario = useId();

  // Valor controlado mudou por fora (ex.: outra linha do pagamento): atualiza o texto.
  const [isoVisto, setIsoVisto] = useState(iso);
  if (iso !== isoVisto) {
    setIsoVisto(iso);
    setTexto(isoParaTexto(iso));
  }

  function definir(novo: string) {
    if (!controlado) setIsoInterno(novo);
    setIsoVisto(novo);
    aoMudar?.(novo);
  }

  function validar(t: string) {
    const el = entrada.current;
    if (!el) return;
    if (t === "") return el.setCustomValidity("");
    const i = textoParaIso(t);
    if (!i) return el.setCustomValidity("Data inválida. Use dd/mm/aaaa.");
    if (min && i < min) return el.setCustomValidity(`A data não pode ser antes de ${isoParaTexto(min)}.`);
    if (max && i > max) return el.setCustomValidity(`A data não pode ser depois de ${isoParaTexto(max)}.`);
    el.setCustomValidity("");
  }

  useEffect(() => {
    validar(texto);
  });

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  // Aviso visível (os formulários usam noValidate, então a validação do navegador não aparece sozinha).
  const isoDigitado = textoParaIso(texto);
  const mensagem = recusado
    ? "Essa data não existe."
    : isoDigitado && min && isoDigitado < min
      ? `A data não pode ser antes de ${isoParaTexto(min)}.`
      : isoDigitado && max && isoDigitado > max
        ? `A data não pode ser depois de ${isoParaTexto(max)}.`
        : null;

  return (
    <div ref={caixa} className="relative">
      <input type="hidden" name={name} value={iso} disabled={disabled} />
      <div className="relative">
        <input
          ref={entrada}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          maxLength={10}
          required={required}
          disabled={disabled}
          value={texto}
          onChange={(e) => {
            const t = mascara(e.target.value);
            if (!podeSer(t)) {
              setRecusado(true);
              return;
            }
            setRecusado(false);
            setTexto(t);
            const i = textoParaIso(t);
            if (i) definir(i);
            else if (t === "") definir("");
            else if (iso) definir("");
          }}
          onBlur={() => setRecusado(false)}
          aria-invalid={!!mensagem || undefined}
          className={`${className} pr-11`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setAberto((a) => !a)}
          aria-label="Abrir calendário"
          aria-expanded={aberto}
          aria-controls={idCalendario}
          className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-azul hover:bg-azul-claro disabled:text-suave"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16 3v4M8 3v4M3 11h18" />
          </svg>
        </button>
      </div>
      {mensagem && (
        <p role="alert" className="mt-1 text-sm font-semibold text-perigo">
          {mensagem}
        </p>
      )}
      {aberto && (
        <Calendario
          id={idCalendario}
          iso={iso}
          min={min}
          max={max}
          escolher={(i) => {
            setTexto(isoParaTexto(i));
            definir(i);
            setAberto(false);
            entrada.current?.focus();
          }}
          limpar={() => {
            setTexto("");
            definir("");
            setAberto(false);
          }}
        />
      )}
    </div>
  );
}

function Calendario({
  id,
  iso,
  min,
  max,
  escolher,
  limpar,
}: {
  id: string;
  iso: string;
  min?: string;
  max?: string;
  escolher: (iso: string) => void;
  limpar: () => void;
}) {
  const hoje = hojeIso();
  const base = iso || (max && max < hoje ? max : hoje);
  const [ano, setAno] = useState(Number(base.slice(0, 4)));
  const [mes, setMes] = useState(Number(base.slice(5, 7)) - 1);

  const anoAtual = Number(hoje.slice(0, 4));
  const anoMin = min ? Number(min.slice(0, 4)) : 1930;
  const anoMax = max ? Number(max.slice(0, 4)) : anoAtual + 10;
  const anos: number[] = [];
  for (let a = anoMax; a >= anoMin; a--) anos.push(a);

  const primeiroDia = new Date(Date.UTC(ano, mes, 1)).getUTCDay();
  const diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const celulas: (number | null)[] = [...Array(primeiroDia).fill(null), ...Array.from({ length: diasNoMes }, (_, i) => i + 1)];

  function andar(passo: number) {
    const m = mes + passo;
    const novoAno = ano + Math.floor(m / 12);
    if (novoAno < anoMin || novoAno > anoMax) return;
    setAno(novoAno);
    setMes(((m % 12) + 12) % 12);
  }

  const seta = "flex h-9 w-9 items-center justify-center rounded-full text-marinho hover:bg-fundo";
  const lista = "h-9 rounded-lg border border-borda bg-white px-2 text-[15px] font-semibold text-tinta";
  const hojeValido = (!min || hoje >= min) && (!max || hoje <= max);

  return (
    <div id={id} role="dialog" aria-label="Calendário" className="absolute top-full left-0 z-40 mt-1.5 w-[19rem] rounded-2xl border border-borda bg-white p-3 shadow-xl">
      <div className="mb-2 flex items-center gap-1">
        <button type="button" onClick={() => andar(-1)} aria-label="Mês anterior" className={seta}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <select aria-label="Mês" value={mes} onChange={(e) => setMes(Number(e.target.value))} className={`${lista} min-w-0 flex-1 capitalize`}>
          {MESES.map((nome, i) => (
            <option key={nome} value={i}>
              {nome}
            </option>
          ))}
        </select>
        <select aria-label="Ano" value={ano} onChange={(e) => setAno(Number(e.target.value))} className={lista}>
          {anos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => andar(1)} aria-label="Próximo mês" className={seta}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {SEMANA.map((d, i) => (
          <span key={i} className="py-1 text-xs font-bold text-suave">
            {d}
          </span>
        ))}
        {celulas.map((dia, i) => {
          if (dia === null) return <span key={`v${i}`} />;
          const esta = `${ano}-${dois(mes + 1)}-${dois(dia)}`;
          const fora = (min && esta < min) || (max && esta > max);
          const escolhido = esta === iso;
          const ehHoje = esta === hoje;
          return (
            <button
              key={esta}
              type="button"
              disabled={!!fora}
              onClick={() => escolher(esta)}
              aria-label={isoParaTexto(esta)}
              aria-pressed={escolhido}
              className={`flex h-9 items-center justify-center rounded-full text-[15px] ${
                escolhido
                  ? "bg-marinho font-bold text-white"
                  : ehHoje
                    ? "font-bold text-azul ring-1 ring-azul ring-inset hover:bg-azul-claro"
                    : "text-tinta hover:bg-fundo"
              } disabled:cursor-not-allowed disabled:text-[#c3cad6] disabled:hover:bg-transparent`}
            >
              {dia}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-[#eef1f6] pt-2 text-sm font-semibold">
        <button type="button" onClick={limpar} className="rounded-lg px-2.5 py-1.5 text-suave hover:bg-fundo">
          Limpar
        </button>
        {hojeValido && (
          <button type="button" onClick={() => escolher(hoje)} className="rounded-lg px-2.5 py-1.5 text-azul hover:bg-azul-claro">
            Hoje
          </button>
        )}
      </div>
    </div>
  );
}
