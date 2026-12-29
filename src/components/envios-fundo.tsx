"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { avisar } from "@/components/avisos-tela";
import { enviarAoDrive } from "@/lib/drive-cliente";
import type { Destino } from "@/app/(sistema)/alunos/[id]/drive-actions";

// Envio ao Drive em segundo plano: o cadastro salva, entrega os arquivos aqui e já abre a ficha; na ficha, escolher o
// arquivo também entrega aqui (PDF grande é reduzido no aparelho antes, sem prender a tela).
// O envio continua enquanto a pessoa navega pelo sistema (o layout não é recarregado); só fechar ou recarregar a
// aba interrompe, e o navegador pergunta antes. Um cartão no canto mostra o andamento e o que falhou.

type Item = { destino?: Destino; tipoId?: string; nomeTipo: string; arquivo: File };
type Lote = {
  id: number;
  alunoId: string;
  nome: string;
  total: number;
  feitos: number;
  etapa: string | null;
  falhas: string[];
  terminado: boolean;
};

let lotes: Lote[] = [];
let proximoId = 0;
const ouvintes = new Set<() => void>();
const EVENTO_ATUALIZAR = "unidifranco:envio-concluido";

function mudar(id: number, parcial: Partial<Lote>) {
  lotes = lotes.map((l) => (l.id === id ? { ...l, ...parcial } : l));
  ouvintes.forEach((f) => f());
}

function remover(id: number) {
  lotes = lotes.filter((l) => l.id !== id);
  ouvintes.forEach((f) => f());
}

export function enviarEmSegundoPlano(alunoId: string, nome: string, itens: Item[]) {
  if (!itens.length) return;
  const id = ++proximoId;
  lotes = [...lotes, { id, alunoId, nome, total: itens.length, feitos: 0, etapa: null, falhas: [], terminado: false }];
  ouvintes.forEach((f) => f());
  void (async () => {
    const falhas: string[] = [];
    for (const [k, item] of itens.entries()) {
      try {
        const r = await enviarAoDrive({ alunoId, destino: item.destino ?? "documento", tipoId: item.tipoId, arquivo: item.arquivo }, (passo) =>
          mudar(id, { etapa: passo }),
        );
        if (!r.ok) falhas.push(`${item.nomeTipo}: ${r.erro}`);
      } catch {
        falhas.push(`${item.nomeTipo}: falha no envio`);
      }
      mudar(id, { feitos: k + 1, etapa: null, falhas: [...falhas] });
      // A ficha aberta mostra cada documento assim que ele chega.
      window.dispatchEvent(new Event(EVENTO_ATUALIZAR));
    }
    if (falhas.length) {
      mudar(id, { terminado: true });
    } else {
      remover(id);
      avisar(itens.length > 1 ? "Arquivos enviados ao Drive" : "Arquivo enviado ao Drive");
    }
  })();
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

const nenhum: Lote[] = [];

export function EnviosEmSegundoPlano() {
  const router = useRouter();
  const lista = useSyncExternalStore(assinar, () => lotes, () => nenhum);
  const enviando = lista.some((l) => !l.terminado);

  useEffect(() => {
    const atualizar = () => router.refresh();
    window.addEventListener(EVENTO_ATUALIZAR, atualizar);
    return () => window.removeEventListener(EVENTO_ATUALIZAR, atualizar);
  }, [router]);

  // Fechar ou recarregar a aba no meio do envio perderia os arquivos: o navegador pergunta antes.
  useEffect(() => {
    if (!enviando) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => window.removeEventListener("beforeunload", segurar);
  }, [enviando]);

  if (!lista.length) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-40 flex flex-col gap-2 md:inset-x-auto md:right-6 md:bottom-6 md:w-80 print:hidden">
      {lista.map((l) => (
        <div key={l.id} role="status" aria-live="polite" className="rounded-2xl border border-borda bg-white p-4 shadow-[0_12px_32px_rgb(0_23_128/0.18)]">
          {l.terminado ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-perigo">Alguns arquivos não foram enviados</p>
                <button
                  type="button"
                  onClick={() => remover(l.id)}
                  aria-label="Fechar aviso"
                  className="-mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-suave hover:bg-fundo"
                >
                  ×
                </button>
              </div>
              <p className="text-sm text-suave">{l.nome}: anexe pela ficha.</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-perigo">
                {l.falhas.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <Link href={`/alunos/${l.alunoId}?aba=documentos`} onClick={() => remover(l.id)} className="mt-2 inline-block text-sm font-semibold text-azul hover:underline">
                Abrir a ficha
              </Link>
            </>
          ) : (
            <>
              <p className="truncate font-semibold text-marinho">Enviando ao Drive</p>
              <p className="truncate text-sm text-suave">
                {l.nome} · {Math.min(l.feitos + 1, l.total)} de {l.total}
                {l.etapa ? ` · ${l.etapa}` : ""}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fundo">
                <div className="h-full rounded-full bg-azul transition-[width] duration-300" style={{ width: `${(l.feitos / l.total) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-suave">Pode continuar usando o sistema. Não feche esta aba até terminar.</p>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
