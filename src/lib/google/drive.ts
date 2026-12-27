import "server-only";

// Acesso ao Google Drive da escola, somente no servidor.
// Escopo drive.file: o app só enxerga o que ele mesmo criou (pasta ALUNOS e filhos).

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const UPLOAD_URL =
  "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,webViewLink";

let cache: { token: string; expiraEm: number } | null = null;

function variavel(nome: string) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Variável ${nome} não configurada.`);
  return valor;
}

export function driveConfigurado() {
  return [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "GOOGLE_DRIVE_ROOT_FOLDER_ID",
  ].every((nome) => Boolean(process.env[nome]));
}

async function obterAccessToken() {
  if (cache && cache.expiraEm > Date.now() + 60_000) return cache.token;

  const resposta = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: variavel("GOOGLE_CLIENT_ID"),
      client_secret: variavel("GOOGLE_CLIENT_SECRET"),
      refresh_token: variavel("GOOGLE_REFRESH_TOKEN"),
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  const dados = (await resposta.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
  };
  if (!resposta.ok || !dados.access_token) {
    // Não registra o corpo da resposta: pode conter dados sensíveis.
    throw new Error(`Falha ao renovar o acesso ao Drive (${dados.error ?? resposta.status}).`);
  }
  cache = {
    token: dados.access_token,
    expiraEm: Date.now() + (dados.expires_in ?? 3600) * 1000,
  };
  return cache.token;
}

type NovaSessao = {
  nome: string;
  mimeType: string;
  tamanho: number;
  // Origem do navegador que fará o envio (necessária para o CORS do Drive).
  origem: string;
  pastaId?: string;
};

// Cria uma sessão de upload resumível. O navegador envia o arquivo direto
// para a URL devolvida (PUT), sem passar pelo servidor.
export async function criarSessaoUpload({
  nome,
  mimeType,
  tamanho,
  origem,
  pastaId,
}: NovaSessao): Promise<string> {
  const accessToken = await obterAccessToken();
  const resposta = await fetch(UPLOAD_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": mimeType,
      "X-Upload-Content-Length": String(tamanho),
      Origin: origem,
    },
    body: JSON.stringify({
      name: nome,
      mimeType,
      parents: [pastaId ?? variavel("GOOGLE_DRIVE_ROOT_FOLDER_ID")],
    }),
    cache: "no-store",
  });
  const sessao = resposta.headers.get("location");
  if (!resposta.ok || !sessao) {
    throw new Error(`Falha ao criar sessão de upload no Drive (${resposta.status}).`);
  }
  return sessao;
}

// Manda um arquivo ou pasta criado pelo app para a lixeira do Drive
// (files.update com trashed=true; recuperável por 30 dias na lixeira).
export async function moverParaLixeira(arquivoId: string): Promise<void> {
  const token = await obterAccessToken();
  const resposta = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(arquivoId)}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    },
  );
  if (!resposta.ok) throw new Error(`Drive recusou a lixeira (${resposta.status})`);
}

const API = "https://www.googleapis.com/drive/v3";
const PASTA = "application/vnd.google-apps.folder";

async function chamar<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await obterAccessToken();
  const resposta = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!resposta.ok) {
    // Só o status: o corpo pode trazer dados do arquivo.
    const erro = new Error(`Drive respondeu ${resposta.status}`) as Error & { status?: number };
    erro.status = resposta.status;
    throw erro;
  }
  return (await resposta.json()) as T;
}

export type ArquivoDrive = {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
  trashed?: boolean;
  size?: string;
};

/** Cria uma pasta (por padrão dentro de ALUNOS) e devolve o id. */
export async function criarPasta(nome: string, paiId?: string): Promise<string> {
  const pasta = await chamar<{ id: string }>(`${API}/files?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({
      name: nome,
      mimeType: PASTA,
      parents: [paiId ?? variavel("GOOGLE_DRIVE_ROOT_FOLDER_ID")],
    }),
  });
  return pasta.id;
}

export async function renomear(id: string, nome: string): Promise<void> {
  await chamar(`${API}/files/${encodeURIComponent(id)}?fields=id`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({ name: nome }),
  });
}

/** Dados de um arquivo criado pelo app; null se não existir mais. */
export async function obterArquivo(id: string): Promise<ArquivoDrive | null> {
  try {
    return await chamar<ArquivoDrive>(
      `${API}/files/${encodeURIComponent(id)}?fields=id,name,mimeType,parents,trashed,size`,
    );
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}

/**
 * Envia um arquivo pequeno gerado no servidor (ex.: ficha.pdf). Com substituirId,
 * troca o conteúdo do arquivo existente (mantém o mesmo link); se ele sumiu, cria outro.
 */
export async function enviarArquivo({
  nome,
  mimeType,
  conteudo,
  pastaId,
  substituirId,
}: {
  nome: string;
  mimeType: string;
  conteudo: Uint8Array;
  pastaId: string;
  substituirId?: string | null;
}): Promise<string> {
  if (substituirId) {
    try {
      const atual = await chamar<{ id: string }>(
        `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(substituirId)}?uploadType=media&fields=id`,
        { method: "PATCH", headers: { "Content-Type": mimeType }, body: conteudo as BodyInit },
      );
      return atual.id;
    } catch (e) {
      if ((e as { status?: number }).status !== 404) throw e;
    }
  }
  const limite = `unidifranco${Date.now()}`;
  const meta = JSON.stringify({ name: nome, mimeType, parents: [pastaId] });
  const corpo = new Blob([
    `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
    `--${limite}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    conteudo as BlobPart,
    `\r\n--${limite}--`,
  ]);
  const novo = await chamar<{ id: string }>(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${limite}` }, body: corpo },
  );
  return novo.id;
}

/** Lista arquivos criados pelo app que atendem à busca do Drive (q), do mais novo ao mais antigo. */
export async function listarArquivos(q: string): Promise<(ArquivoDrive & { createdTime?: string })[]> {
  const params = new URLSearchParams({
    q,
    orderBy: "createdTime desc",
    pageSize: "100",
    fields: "files(id,name,mimeType,createdTime)",
  });
  const r = await chamar<{ files?: (ArquivoDrive & { createdTime?: string })[] }>(`${API}/files?${params}`);
  return r.files ?? [];
}

/**
 * Miniatura (largura em px) ou o arquivo original, para a galeria. Lido pelo servidor com o token do app;
 * o navegador nunca recebe link do Drive nem o token.
 */
export async function baixarImagem(id: string, largura?: number): Promise<{ corpo: ArrayBuffer; tipo: string; nome: string } | null> {
  const token = await obterAccessToken();
  const cab = { Authorization: `Bearer ${token}` };
  const meta = await fetch(`${API}/files/${encodeURIComponent(id)}?fields=name,mimeType,thumbnailLink,trashed`, { headers: cab, cache: "no-store" });
  if (!meta.ok) return null;
  const m = (await meta.json()) as { name: string; mimeType: string; thumbnailLink?: string; trashed?: boolean };
  if (m.trashed) return null;
  if (largura && m.thumbnailLink) {
    const r = await fetch(m.thumbnailLink.replace(/=s\d+$/, `=w${largura}`), { headers: cab, cache: "no-store" });
    if (r.ok) return { corpo: await r.arrayBuffer(), tipo: r.headers.get("content-type") ?? "image/jpeg", nome: m.name };
  }
  const r = await fetch(`${API}/files/${encodeURIComponent(id)}?alt=media`, { headers: cab, cache: "no-store" });
  if (!r.ok) return null;
  return { corpo: await r.arrayBuffer(), tipo: m.mimeType, nome: m.name };
}
