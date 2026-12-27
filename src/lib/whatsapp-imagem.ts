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

// Celular e computador: "Compartilhar" do sistema com a imagem anexada e o texto (a pessoa escolhe WhatsApp e o aluno).
// O arquivo é preparado antes do toque, porque o navegador só deixa compartilhar logo após o clique.
let arquivoPronto: Promise<File | null> | null = null;

export function prepararImagem(url: string, nome: string): Promise<File | null> {
  arquivoPronto ??= fetch(url, { cache: "force-cache" })
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
    .then((b) => new File([b], nome, { type: "image/png" }))
    .catch(() => {
      arquivoPronto = null;
      return null;
    });
  return arquivoPronto;
}

/**
 * Navegador que compartilha arquivo: celular e também computador (Chrome/Edge no Windows e Safari no Mac abrem o
 * "Compartilhar" do sistema, onde aparece o WhatsApp instalado). Sem isso (ex.: Firefox), segue o copiar e colar.
 */
export function podeCompartilharImagem(arquivo: File | null): arquivo is File {
  return (
    !!arquivo &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [arquivo] })
  );
}

export type ResultadoCompartilhar = "compartilhado" | "cancelado" | "falhou";

export async function compartilharImagem(arquivo: File, texto: string): Promise<ResultadoCompartilhar> {
  // Alguns WhatsApp (iPhone) ignoram o texto quando vai imagem: deixa o texto copiado para colar.
  // Sem esperar: no iPhone, qualquer espera antes do share faz o navegador recusar.
  void navigator.clipboard?.writeText(texto).catch(() => undefined);
  try {
    await navigator.share({ files: [arquivo], text: texto });
    return "compartilhado";
  } catch (e) {
    return e instanceof DOMException && e.name === "AbortError" ? "cancelado" : "falhou";
  }
}
