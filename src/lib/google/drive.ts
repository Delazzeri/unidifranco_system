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
