// Mapa das placas: região, busca de endereço (OpenStreetMap/Nominatim) e contagem por cidade.
// Regras do Nominatim gratuito: no máximo 1 consulta por segundo, só quando a pessoa pede (nunca a cada letra
// digitada) e resultado guardado para não repetir. https://operations.osmfoundation.org/policies/nominatim/

export type Placa = {
  id: string;
  nome: string;
  endereco: string | null;
  cidade: string;
  latitude: number;
  longitude: number;
  observacao: string | null;
  /** Opção de "Como conheceu" desta placa; sem ela, não há como contar os alunos. */
  origem_id: string | null;
};
/** Opção do tópico Placas em "Como conheceu" e quantos alunos vieram por ela. */
export type Opcao = { id: string; nome: string; alunos: number };
export type Local = { latitude: number; longitude: number; endereco: string; cidade: string };

/** Porto Alegre, Cachoeirinha e cidades em volta: [sul, oeste] e [norte, leste]. */
export const REGIAO: [[number, number], [number, number]] = [
  [-30.27, -51.38],
  [-29.72, -50.9],
];
// Busca numa área um pouco maior (de Guaíba e Viamão até Novo Hamburgo e Taquara): oeste, norte, leste, sul.
const AREA_BUSCA = "-51.9,-29.4,-50.4,-30.6";
const SERVICO = "https://nominatim.openstreetmap.org";

type Resposta = { lat: string; lon: string; display_name: string; address?: Record<string, string> };

export function lerLocal(r: Resposta): Local {
  const a = r.address ?? {};
  const cidade = a.city ?? a.town ?? a.municipality ?? a.village ?? "";
  const rua = a.road ? [a.road, a.house_number].filter(Boolean).join(", ") : (r.display_name.split(",")[0] ?? "");
  const bairro = a.suburb ?? a.neighbourhood ?? a.city_district;
  return {
    latitude: Number(r.lat),
    longitude: Number(r.lon),
    endereco: [rua, bairro].filter(Boolean).join(" - "),
    cidade,
  };
}

/** O tópico das placas em "Como conheceu" (a lista é editável: vale qualquer nome com "placa"). */
export const ehTopicoPlacas = (o: { nome: string; pai_id: string | null }) => !o.pai_id && /placa/i.test(o.nome);

/** Quantas placas em cada cidade, da que tem mais para a que tem menos. */
export function porCidade(placas: Placa[]): { cidade: string; placas: Placa[] }[] {
  const grupos = new Map<string, { cidade: string; placas: Placa[] }>();
  for (const p of placas) {
    const chave = p.cidade.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
    const g = grupos.get(chave) ?? { cidade: p.cidade, placas: [] };
    g.placas.push(p);
    grupos.set(chave, g);
  }
  return [...grupos.values()].sort((a, b) => b.placas.length - a.placas.length || a.cidade.localeCompare(b.cidade, "pt-BR"));
}

const guardados = new Map<string, unknown>();
let livreEm = 0;

async function consultar<T>(caminho: string): Promise<T> {
  if (guardados.has(caminho)) return guardados.get(caminho) as T;
  const agora = Date.now();
  const espera = Math.max(0, livreEm - agora);
  livreEm = agora + espera + 1100;
  if (espera) await new Promise((r) => setTimeout(r, espera));
  const r = await fetch(`${SERVICO}${caminho}`, { signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`busca de endereço ${r.status}`);
  const dados = (await r.json()) as T;
  guardados.set(caminho, dados);
  return dados;
}

export async function buscarEndereco(texto: string): Promise<Local[]> {
  const q = new URLSearchParams({
    q: texto.trim().replace(/\s+/g, " "),
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "br",
    viewbox: AREA_BUSCA,
    bounded: "1",
    "accept-language": "pt-BR",
  });
  return (await consultar<Resposta[]>(`/search?${q}`)).map(lerLocal);
}

/** Endereço do ponto tocado no mapa. */
export async function enderecoDoPonto(latitude: number, longitude: number): Promise<Local | null> {
  const q = new URLSearchParams({ lat: latitude.toFixed(6), lon: longitude.toFixed(6), format: "jsonv2", addressdetails: "1", zoom: "18", "accept-language": "pt-BR" });
  const r = await consultar<Resposta & { error?: string }>(`/reverse?${q}`);
  return r.error ? null : { ...lerLocal(r), latitude, longitude };
}
