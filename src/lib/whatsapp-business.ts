// Android: os links de WhatsApp do sistema abrem direto no WhatsApp Business (pedido de 29/12/2026), com número e
// texto prontos. Usa o link de "intent" do Chrome com o pacote do Business; sem o Business instalado, o próprio Chrome
// abre o link normal (WhatsApp comum). iPhone e computador seguem com o link normal: lá não há como escolher o app.

const PACOTE_BUSINESS = "com.whatsapp.w4b";

export function ehAndroid() {
  return typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
}

export function ehLinkWhatsApp(href: string) {
  return href.startsWith("https://api.whatsapp.com/send");
}

/** Link que abre o WhatsApp Business no Android; volta ao link original se não for um link do WhatsApp. */
export function linkWhatsAppBusiness(href: string) {
  if (!ehLinkWhatsApp(href)) return href;
  const original = new URL(href);
  const partes = ["phone", "text"]
    .map((k) => [k, original.searchParams.get(k)] as const)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`);
  return `intent://send?${partes.join("&")}#Intent;scheme=whatsapp;package=${PACOTE_BUSINESS};S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

/** Abre a conversa: no Android pelo Business, nos outros pelo link normal. */
export function abrirWhatsApp(href: string) {
  if (ehAndroid()) {
    window.location.href = linkWhatsAppBusiness(href);
    return;
  }
  const aba = window.open(href, "_blank", "noopener,noreferrer");
  // Alguns navegadores barram abrir a conversa depois de copiar: abre na mesma aba.
  if (!aba) window.location.assign(href);
}
