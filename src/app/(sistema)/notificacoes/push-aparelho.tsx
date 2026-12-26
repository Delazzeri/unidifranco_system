"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatarData } from "@/lib/formatos";
import { painel, tituloPainel } from "@/components/estilos";
import { enviarTeste, inscreverAparelho, removerAparelho, type Resultado } from "./push-actions";

export type Aparelho = {
  id: string;
  usuario_id: string;
  dono: string;
  endpoint: string;
  aparelho: string | null;
  criado_em: string;
  ultimo_envio_em: string | null;
};

type Estado = "verificando" | "sem-suporte" | "iphone-instalar" | "bloqueado" | "pronto";

const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

// Chave VAPID (base64 url) → bytes, como pede o PushManager.
function chaveEmBytes(base64: string) {
  const preenchido = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bruto = atob(preenchido);
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
}

function ehIphone() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function instalado() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Nome curto do aparelho para a lista ("iPhone · Safari", "Windows · Chrome"). */
function nomeDoAparelho() {
  const ua = navigator.userAgent;
  const sistema = ehIphone() ? (/iPad/.test(ua) ? "iPad" : "iPhone") : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : "Computador";
  const navegador = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "navegador";
  return `${sistema} · ${navegador}${instalado() ? " (app)" : ""}`;
}

async function registrar() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

// Notificações no aparelho (Web Push): ativar neste aparelho, testar e ver/remover os aparelhos da conta.
export function PushAparelho({ aparelhos, usuarioId }: { aparelhos: Aparelho[]; usuarioId: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>("verificando");
  const [meuEndpoint, setMeuEndpoint] = useState<string | null>(null);
  const [msg, setMsg] = useState<Resultado | null>(null);
  const [ocupado, iniciar] = useTransition();

  useEffect(() => {
    let ativo = true;
    (async () => {
      await Promise.resolve();
      let novo: Estado = "pronto";
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        novo = ehIphone() && !instalado() ? "iphone-instalar" : "sem-suporte";
      } else if (Notification.permission === "denied") {
        novo = "bloqueado";
      }
      if (!ativo) return;
      setEstado(novo);
      if (novo !== "pronto") return;
      // A inscrição deste aparelho chega depois, sem segurar a tela.
      const reg = await registrar();
      const endpoint = (await reg.pushManager.getSubscription())?.endpoint ?? null;
      if (ativo) setMeuEndpoint(endpoint);
    })().catch(() => undefined);
    return () => {
      ativo = false;
    };
  }, []);

  const esteAtivo = meuEndpoint !== null && aparelhos.some((a) => a.endpoint === meuEndpoint);

  function executar(acao: () => Promise<Resultado>) {
    setMsg(null);
    iniciar(async () => {
      try {
        const r = await acao();
        setMsg(r);
        if (!r.erro) router.refresh();
      } catch (e) {
        // Falha do navegador (permissão, inscrição, service worker): mostra em vez de calar.
        const detalhe = e instanceof Error ? `${e.name}: ${e.message}` : "erro desconhecido";
        setMsg({ erro: `Não foi possível concluir neste aparelho (${detalhe}).` });
      }
    });
  }

  function ativar() {
    executar(async () => {
      if (!CHAVE_PUBLICA) return { erro: "Notificações no aparelho ainda não configuradas no servidor." };
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        if (permissao === "denied") setEstado("bloqueado");
        return { erro: "Sem permissão para notificar neste aparelho." };
      }
      const reg = await registrar();
      await navigator.serviceWorker.ready;
      const atual = await reg.pushManager.getSubscription();
      const inscricao =
        atual ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(CHAVE_PUBLICA) }));
      setMeuEndpoint(inscricao.endpoint);
      return inscreverAparelho(JSON.parse(JSON.stringify(inscricao)), nomeDoAparelho());
    });
  }

  function desativar() {
    executar(async () => {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const inscricao = await reg?.pushManager.getSubscription();
      const endpoint = inscricao?.endpoint ?? meuEndpoint;
      await inscricao?.unsubscribe();
      setMeuEndpoint(null);
      return endpoint ? removerAparelho({ endpoint }) : { erro: null, ok: "Desativado neste aparelho." };
    });
  }

  return (
    <section data-tour="push" className={`${painel} flex flex-col gap-4`}>
      <div>
        <h2 className={tituloPainel}>Notificações no aparelho</h2>
        <p className="text-suave">
          Um resumo por dia, às 9h, com quantos avisos novos e atrasados há no sino (sem nomes de alunos). Chega mesmo com
          o sistema fechado. Ative em cada celular ou computador onde quiser receber.
        </p>
      </div>

      {estado === "verificando" && <p className="text-suave">Verificando este aparelho…</p>}

      {estado === "iphone-instalar" && (
        <div className="rounded-xl bg-azul-claro p-4 text-[15px] text-marinho">
          <p className="font-semibold">No iPhone, instale o sistema primeiro:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Abra este endereço no <b>Safari</b>.</li>
            <li>
              Toque em <b>Compartilhar</b> (quadrado com a seta para cima).
            </li>
            <li>
              Escolha <b>Adicionar à Tela de Início</b> e confirme.
            </li>
            <li>Abra o UniDiFranco pelo ícone novo e volte aqui para ativar.</li>
          </ol>
        </div>
      )}

      {estado === "sem-suporte" && <p className="text-suave">Este navegador não aceita notificações. Use Chrome, Edge, Firefox ou Safari atualizados.</p>}

      {estado === "bloqueado" && (
        <p className="rounded-xl bg-alerta-claro p-4 text-[15px] text-alerta">
          As notificações estão bloqueadas para este site. Libere nas configurações do navegador (ícone de cadeado ao lado do
          endereço → Notificações → Permitir) e recarregue a página.
        </p>
      )}

      {estado === "pronto" && (
        <div className="flex flex-wrap items-center gap-2">
          {esteAtivo ? (
            <>
              <span className="mr-1 rounded-md bg-sucesso-claro px-2.5 py-1 text-sm font-semibold text-sucesso">Ativado neste aparelho</span>
              <button type="button" onClick={() => executar(enviarTeste)} disabled={ocupado} className="inline-flex h-10 items-center rounded-lg bg-marinho px-4 font-semibold text-white hover:bg-azul disabled:opacity-60">
                Enviar teste
              </button>
              <button type="button" onClick={desativar} disabled={ocupado} className="inline-flex h-10 items-center rounded-lg px-3 font-semibold text-suave hover:bg-fundo disabled:opacity-60">
                Desativar neste aparelho
              </button>
            </>
          ) : (
            <button type="button" onClick={ativar} disabled={ocupado} className="inline-flex h-10 items-center rounded-lg bg-marinho px-4 font-semibold text-white hover:bg-azul disabled:opacity-60">
              {ocupado ? "Ativando…" : "Ativar neste aparelho"}
            </button>
          )}
        </div>
      )}

      {msg && (
        <p role="status" className={`text-sm font-semibold ${msg.erro ? "text-perigo" : "text-sucesso"}`}>
          {msg.erro ?? msg.ok}
        </p>
      )}

      {aparelhos.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-bold tracking-wider text-suave uppercase">Aparelhos ativados na equipe</h3>
          <ul className="flex flex-col divide-y divide-[#eef1f6]">
            {aparelhos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0">
                  <b className="font-semibold">{a.dono}</b>
                  <span className="text-suave"> · {a.aparelho ?? "Aparelho"}</span>
                  {a.endpoint === meuEndpoint && <span className="ml-2 text-sm font-semibold text-azul">(este aparelho)</span>}
                  <span className="block text-sm text-suave">
                    Ativado em {formatarData(a.criado_em)}
                    {a.ultimo_envio_em ? ` · último envio ${formatarData(a.ultimo_envio_em)}` : ""}
                  </span>
                </span>
                {a.usuario_id === usuarioId && a.endpoint !== meuEndpoint && (
                  <button type="button" onClick={() => executar(() => removerAparelho({ id: a.id }))} disabled={ocupado} className="text-sm font-semibold text-perigo hover:underline disabled:opacity-60">
                    Remover
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
