"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ehTopicoPlacas } from "@/lib/placas";

export type Resultado = { erro: string | null };

const UUID = /^[0-9a-f-]{36}$/i;

function texto(fd: FormData, nome: string, max: number): string | null {
  const v = String(fd.get(nome) ?? "").trim().replace(/[^\S\n]+/g, " ");
  return v ? v.slice(0, max) : null;
}

function coordenada(fd: FormData, nome: string, limite: number): number | null {
  const v = String(fd.get(nome) ?? "").trim();
  const n = Number(v);
  return v && Number.isFinite(n) && Math.abs(n) <= limite ? n : null;
}

/**
 * Inclui ou altera uma placa (com id, altera). A permissão é conferida pela RLS.
 * origem_id: opção de "Como conheceu" ligada à placa; vazio = sem vínculo; "nova" = cria a opção com o nome da placa.
 */
export async function salvarPlaca(fd: FormData): Promise<Resultado> {
  const id = String(fd.get("id") ?? "");
  if (id && !UUID.test(id)) return { erro: "Placa inválida." };
  const nome = texto(fd, "nome", 120);
  if (!nome) return { erro: "Dê um nome para a placa." };
  const cidade = texto(fd, "cidade", 80);
  if (!cidade) return { erro: "Informe a cidade." };
  const latitude = coordenada(fd, "latitude", 90);
  const longitude = coordenada(fd, "longitude", 180);
  if (latitude === null || longitude === null) return { erro: "Marque no mapa onde fica a placa." };

  const origemLida = String(fd.get("origem_id") ?? "");
  const criarOpcao = origemLida === "nova";
  if (origemLida && !criarOpcao && !UUID.test(origemLida)) return { erro: "Opção de Como conheceu inválida." };

  const supabase = await createClient();
  let origem_id: string | null = origemLida || null;
  if (origemLida) {
    const { data: origens } = await supabase.from("origens").select("id, nome, pai_id");
    const topico = origens?.find(ehTopicoPlacas);
    if (!topico) return { erro: "Não achei o tópico Placas em Como conheceu (Configurações)." };
    if (criarOpcao) {
      const { data: nova, error } = await supabase.from("origens").insert({ nome, pai_id: topico.id }).select("id").single();
      if (error) return { erro: error.code === "23505" ? "Já existe uma opção com esse nome em Como conheceu: escolha na lista." : "Não foi possível criar a opção em Como conheceu." };
      origem_id = nova.id;
    } else if (!origens?.some((o) => o.id === origemLida && o.pai_id === topico.id)) {
      return { erro: "Essa opção não existe mais em Como conheceu. Recarregue a página." };
    }
  }

  const dados = { nome, cidade, latitude, longitude, endereco: texto(fd, "endereco", 300), observacao: texto(fd, "observacao", 1000), origem_id };
  const { data, error } = id
    ? await supabase.from("placas").update(dados).eq("id", id).select("id").maybeSingle()
    : await supabase.from("placas").insert(dados).select("id").maybeSingle();
  if (error || !data) {
    // A opção criada agora não fica sobrando na lista do cadastro.
    if (criarOpcao && origem_id) await supabase.from("origens").delete().eq("id", origem_id);
    return { erro: error?.code === "23505" ? "Essa opção já está ligada a outra placa." : "Não foi possível salvar. Tente de novo." };
  }
  if (criarOpcao) revalidatePath("/", "layout");
  else revalidatePath("/placas");
  return { erro: null };
}

export async function apagarPlaca(id: string): Promise<Resultado> {
  if (!UUID.test(id)) return { erro: "Placa inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("placas").delete().eq("id", id).select("id").maybeSingle();
  if (error || !data) return { erro: "Não foi possível excluir. Tente de novo." };
  revalidatePath("/placas");
  return { erro: null };
}
