"use client";

import { useTransition } from "react";
import { linkConversa } from "@/lib/leads";
import { registrarMensagem } from "./actions";
import type { Lead } from "./tipos";

/** WhatsApp do lead: escolhe a mensagem pronta ou, para ex-aluno, abre a conversa direto e sem texto. */
export function BotaoWhatsApp({ lead, mensagens, className, children, ...resto }: { lead: Lead; mensagens: (id: string) => void; className: string; children: React.ReactNode; "aria-label"?: string }) {
  const [, iniciar] = useTransition();
  const conversa = lead.situacao === "ex_aluno" ? linkConversa(lead.telefone) : null;
  if (!lead.telefone) return null;
  if (!conversa)
    return (
      <button type="button" onClick={() => mensagens(lead.id)} className={className} {...resto}>
        {children}
      </button>
    );
  return (
    <a
      href={conversa}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      onClick={() =>
        iniciar(async () => {
          await registrarMensagem(lead.id, null);
        })
      }
      className={className}
      {...resto}
    >
      {children}
    </a>
  );
}
