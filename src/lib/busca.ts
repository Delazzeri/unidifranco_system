// Busca por nome sem diferenciar acentos nem maiúsculas ("joao" acha "João").

export function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Todas as palavras digitadas aparecem no texto, em qualquer ordem ("joao silva" acha "João da Silva"). */
export function contemPalavras(texto: string, busca: string): boolean {
  const alvo = semAcento(texto);
  return semAcento(busca).split(/\s+/).filter(Boolean).every((p) => alvo.includes(p));
}

/** Padrão do ilike para uma palavra: letras que podem ter acento viram "_" (uma letra qualquer). O banco só reduz a
 *  lista; quem decide é `contemPalavras`. */
export function padraoIlike(palavra: string): string {
  return `%${semAcento(palavra).replace(/[%_\\]/g, "").replace(/[aeioucny]/g, "_")}%`;
}
