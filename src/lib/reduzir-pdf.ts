// PDF grande (acima de 3 MB, quase sempre documento escaneado) é refeito no próprio aparelho antes de ir ao Drive:
// cada página vira imagem com o lado maior até 1800 px, JPEG 80% (mesma qualidade da câmera, aprovada em 29/12/2026).
// Qualquer falha, ou resultado que não fique bem menor, envia o arquivo original: reduzir nunca impede o envio.

export const LIMITE_PDF = 3 * 1024 * 1024;
const LADO_MAXIMO = 1800;

export async function reduzirPdf(arquivo: File, aoProgredir: (etapa: string) => void = () => {}): Promise<File> {
  if (arquivo.type !== "application/pdf" || arquivo.size <= LIMITE_PDF) return arquivo;
  try {
    const [pdfjs, { PDFDocument }] = await Promise.all([import("pdfjs-dist"), import("pdf-lib")]);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
    const doc = await tarefa.promise;
    const novo = await PDFDocument.create();
    try {
      for (let p = 1; p <= doc.numPages; p++) {
        aoProgredir(`reduzindo ${p}/${doc.numPages}…`);
        const pagina = await doc.getPage(p);
        const tamanho = pagina.getViewport({ scale: 1 });
        const vista = pagina.getViewport({ scale: LADO_MAXIMO / Math.max(tamanho.width, tamanho.height) });
        const tela = document.createElement("canvas");
        tela.width = Math.round(vista.width);
        tela.height = Math.round(vista.height);
        const ctx = tela.getContext("2d");
        if (!ctx) return arquivo;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, tela.width, tela.height);
        await pagina.render({ canvas: tela, canvasContext: ctx, viewport: vista }).promise;
        const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.8));
        tela.width = tela.height = 0; // libera a memória da página (celular)
        if (!blob) return arquivo;
        const imagem = await novo.embedJpg(await blob.arrayBuffer());
        novo.addPage([tamanho.width, tamanho.height]).drawImage(imagem, { x: 0, y: 0, width: tamanho.width, height: tamanho.height });
      }
    } finally {
      await tarefa.destroy();
    }
    const dados = await novo.save();
    if (dados.byteLength > arquivo.size * 0.8) return arquivo;
    return new File([dados as BlobPart], arquivo.name, { type: "application/pdf" });
  } catch {
    return arquivo;
  }
}
