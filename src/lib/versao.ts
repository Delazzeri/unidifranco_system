// Sistema atualizado (novo deploy) com uma tela aberta desde antes: as funções do servidor mudam de endereço e a tela
// antiga recebe "Server Action ... was not found". Em vez da mensagem técnica, pede para recarregar.

export const MENSAGEM_VERSAO_NOVA = "O sistema foi atualizado enquanto esta tela estava aberta. Recarregue a página e tente de novo.";

export function ehVersaoAntiga(e: unknown) {
  const texto = e instanceof Error ? e.message : String(e ?? "");
  return /Server Action .* was not found|Failed to find Server Action/i.test(texto);
}

/** Mensagem para mostrar ao usuário a partir de um erro qualquer. */
export function mensagemDoErro(e: unknown, padrao: string) {
  if (ehVersaoAntiga(e)) return MENSAGEM_VERSAO_NOVA;
  return e instanceof Error && e.message ? e.message : padrao;
}
