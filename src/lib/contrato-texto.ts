// Tira o texto do contrato no próprio aparelho (nada vai para fora): PDF pelo pdfjs, Word (.docx) abrindo o arquivo
// (é um .zip) e lendo o word/document.xml. Contrato escaneado ou foto não tem texto: volta vazio.

/** PDF: junta os pedaços de cada linha pela altura na página, da esquerda para a direita. */
async function textoDoPdf(arquivo: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
  try {
    const doc = await tarefa.promise;
    const paginas: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const conteudo = await (await doc.getPage(n)).getTextContent();
      const linhas = new Map<number, [number, string][]>();
      for (const item of conteudo.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 3) * 3;
        const linha = linhas.get(y) ?? [];
        linha.push([item.transform[4], item.str]);
        linhas.set(y, linha);
      }
      paginas.push(
        [...linhas.entries()]
          .sort((a, b) => b[0] - a[0])
          .map(([, itens]) => itens.sort((a, b) => a[0] - b[0]).map((i) => i[1]).join(" ").replace(/\s+/g, " "))
          .join("\n"),
      );
    }
    return paginas.join("\n");
  } finally {
    await tarefa.destroy();
  }
}

async function descompactar(dados: Uint8Array): Promise<Uint8Array> {
  const fluxo = new Blob([dados as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

/** Word (.docx): acha o word/document.xml dentro do zip e transforma parágrafos e células em linhas de texto. */
async function textoDoDocx(arquivo: File): Promise<string> {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const v = new DataView(bytes.buffer);
  // Fim do diretório central do zip: assinatura 0x06054b50 nos últimos ~64 KB.
  let fim = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      fim = i;
      break;
    }
  }
  if (fim < 0) return "";
  const total = v.getUint16(fim + 10, true);
  let p = v.getUint32(fim + 16, true);
  const decodificar = new TextDecoder();
  for (let n = 0; n < total && v.getUint32(p, true) === 0x02014b50; n++) {
    const metodo = v.getUint16(p + 10, true);
    const tamanho = v.getUint32(p + 20, true);
    const nomeTam = v.getUint16(p + 28, true);
    const extraTam = v.getUint16(p + 30, true);
    const comentarioTam = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nome = decodificar.decode(bytes.subarray(p + 46, p + 46 + nomeTam));
    if (nome === "word/document.xml") {
      const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const cru = bytes.subarray(inicio, inicio + tamanho);
      const xml = decodificar.decode(metodo === 8 ? await descompactar(cru) : cru);
      return xml
        .replace(/<w:tab\/>/g, " ")
        .replace(/<\/w:tc>/g, " ")
        .replace(/<\/w:p>|<w:br\/>/g, "\n")
        .replace(/<[^>]+>/g, "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/[ \t]+/g, " ");
    }
    p += 46 + nomeTam + extraTam + comentarioTam;
  }
  return "";
}

/** Texto do contrato; "" quando não há texto (escaneado, foto, .doc antigo) ou o arquivo não abre. */
export async function textoDoContrato(arquivo: File): Promise<string> {
  const nome = arquivo.name.toLowerCase();
  try {
    if (arquivo.type === "application/pdf" || nome.endsWith(".pdf")) return await textoDoPdf(arquivo);
    if (nome.endsWith(".docx")) return await textoDoDocx(arquivo);
  } catch {
    return "";
  }
  return "";
}
