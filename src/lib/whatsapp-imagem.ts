// WhatsApp com imagem: o link do WhatsApp (wa.me) só leva texto. Por isso a imagem vai para a área de
// transferência antes de abrir a conversa, e a pessoa só cola (Ctrl+V) e envia. Só no navegador.

export const IMAGEM_ANIVERSARIO = "/whatsapp/aniversario.png";

/** Copia a imagem (PNG) para a área de transferência. Devolve false se o navegador não deixar. */
export async function copiarImagem(url: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") return false;
    // Com a promessa direto no ClipboardItem, o Safari (iPhone) também aceita.
    const blob = fetch(url, { cache: "force-cache" }).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.blob();
    });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

/** Plano B: baixa a imagem para anexar pelo clipe do WhatsApp. */
export function baixarImagem(url: string, nome: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
