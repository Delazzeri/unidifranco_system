// Tipos de arquivo aceitos nos envios ao Drive. Documentos do aluno: PDF, imagem ou Word (.doc/.docx).
// Entrega do certificado (fotos, certificado, termo): só PDF ou imagem.

const WORD = ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

/** Valor do `accept` dos campos de arquivo. */
export const ACEITA_DOCUMENTO = `application/pdf,image/*,.doc,.docx,${WORD.join(",")}`;
export const ACEITA_ENTREGA = "application/pdf,image/*";

const DOCUMENTO = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif)|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/;
const ENTREGA = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;

const POR_EXTENSAO: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  doc: WORD[0],
  docx: WORD[1],
};

/** Tipo do arquivo; quando o navegador não informa (comum com .doc e .heic no Windows), vem pela extensão. */
export function tipoDoArquivo(arquivo: { name: string; type: string }): string {
  if (arquivo.type) return arquivo.type;
  const ext = arquivo.name.split(".").pop()?.toLowerCase() ?? "";
  return POR_EXTENSAO[ext] ?? "";
}

export function tipoAceito(tipo: string, destino: "documento" | "entrega" = "documento"): boolean {
  return (destino === "documento" ? DOCUMENTO : ENTREGA).test(tipo);
}
