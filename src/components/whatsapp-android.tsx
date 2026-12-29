"use client";

import { useEffect } from "react";
import { ehAndroid, ehLinkWhatsApp, linkWhatsAppBusiness } from "@/lib/whatsapp-business";

// No Android, qualquer toque num link de WhatsApp do sistema (ficha, sino, Interessados, Ex-alunos...) vai para o
// WhatsApp Business. Um ouvinte só, no layout, em vez de mexer em cada link.
export function WhatsAppAndroid() {
  useEffect(() => {
    if (!ehAndroid()) return;
    const desviar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const href = a?.getAttribute("href");
      if (!href || !ehLinkWhatsApp(href)) return;
      e.preventDefault();
      window.location.href = linkWhatsAppBusiness(href);
    };
    document.addEventListener("click", desviar);
    return () => document.removeEventListener("click", desviar);
  }, []);
  return null;
}
