import {
  concluirDocumento,
  concluirFoto,
  iniciarEnvio,
  type Destino,
} from "@/app/(sistema)/alunos/[id]/drive-actions";
import { reduzirPdf } from "@/lib/reduzir-pdf";
import { tipoDoArquivo } from "@/lib/tipos-arquivo";
import { ehVersaoAntiga, MENSAGEM_VERSAO_NOVA } from "@/lib/versao";

// Envio de arquivo pelo navegador: o servidor cria a sessão no Drive, o navegador manda o arquivo
// direto para ela e o servidor registra o arquivo (conferindo que ficou na pasta do aluno).

function enviarParaSessao(url: string, arquivo: File, aoProgredir: (p: number) => void) {
  return new Promise<{ id?: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) aoProgredir(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 201) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve({});
        }
      } else reject(new Error(`o Drive respondeu ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("falha de rede"));
    xhr.send(arquivo);
  });
}

export async function enviarAoDrive(
  pedido: { alunoId: string; destino: Destino; tipoId?: string; arquivo: File },
  aoProgredir: (etapa: string) => void = () => {},
): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    return await enviar(pedido, aoProgredir);
  } catch (e) {
    // Tela aberta desde antes de uma atualização do sistema: as funções do servidor mudaram.
    if (ehVersaoAntiga(e)) return { ok: false, erro: MENSAGEM_VERSAO_NOVA };
    return { ok: false, erro: "envio não concluído." };
  }
}

async function enviar(
  pedido: { alunoId: string; destino: Destino; tipoId?: string; arquivo: File },
  aoProgredir: (etapa: string) => void = () => {},
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const { alunoId, destino, tipoId } = pedido;
  // PDF acima de 3 MB é reduzido no aparelho antes de subir (falhou, vai o original).
  const arquivo = await reduzirPdf(pedido.arquivo, aoProgredir);
  aoProgredir("preparando…");
  const sessao = await iniciarEnvio({
    alunoId,
    destino,
    tipoId,
    nome: arquivo.name,
    tipo: tipoDoArquivo(arquivo),
    tamanho: arquivo.size,
  });
  if (!sessao.ok) return { ok: false, erro: sessao.erro };
  try {
    const enviado = await enviarParaSessao(sessao.url, arquivo, (p) => aoProgredir(`${p}%`));
    if (!enviado.id) return { ok: false, erro: "o Drive não devolveu o arquivo." };
    aoProgredir("registrando…");
    return destino === "documento"
      ? await concluirDocumento(alunoId, tipoId ?? "", enviado.id)
      : await concluirFoto(alunoId, enviado.id, destino);
  } catch (e) {
    return { ok: false, erro: `envio não concluído (${e instanceof Error ? e.message : "erro"}).` };
  }
}
