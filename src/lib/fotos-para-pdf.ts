// Junta fotos tiradas pelo celular (ex.: frente e verso) num único PDF, no próprio aparelho.
// Cada foto é reduzida (lado maior até 1800 px, JPEG 80%) para o PDF não ficar pesado.

const LADO_MAXIMO = 1800;

async function reduzir(foto: File): Promise<{ bytes: ArrayBuffer; largura: number; altura: number }> {
  const imagem = await createImageBitmap(foto, { imageOrientation: "from-image" });
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const largura = Math.round(imagem.width * escala);
  const altura = Math.round(imagem.height * escala);
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext("2d");
  if (!ctx) throw new Error("Este aparelho não conseguiu preparar a foto.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, largura, altura);
  ctx.drawImage(imagem, 0, 0, largura, altura);
  imagem.close();
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.8));
  if (!blob) throw new Error("Este aparelho não conseguiu preparar a foto.");
  return { bytes: await blob.arrayBuffer(), largura, altura };
}

export async function fotosParaPdf(fotos: File[], nome: string): Promise<File> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (const foto of fotos) {
    const { bytes, largura, altura } = await reduzir(foto);
    const img = await pdf.embedJpg(bytes);
    // Página no tamanho A4 (pontos), na orientação da foto, com a foto inteira centralizada.
    const [pl, pa] = largura > altura ? [842, 595] : [595, 842];
    const escala = Math.min(pl / largura, pa / altura);
    const w = largura * escala;
    const h = altura * escala;
    pdf.addPage([pl, pa]).drawImage(img, { x: (pl - w) / 2, y: (pa - h) / 2, width: w, height: h });
  }
  const dados = await pdf.save();
  const limpo = nome.replace(/[\\/:*?"<>|]+/g, " ").trim() || "documento";
  return new File([dados as BlobPart], `${limpo}.pdf`, { type: "application/pdf" });
}
