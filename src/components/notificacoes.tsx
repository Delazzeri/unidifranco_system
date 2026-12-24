import { createClient } from "@/lib/supabase/server";
import { TIPOS } from "@/lib/acompanhamento";
import { carregarAcompanhamento } from "@/lib/acompanhamento-dados";
import { Sino } from "./sino";

// O que precisa de ação, pela mesma regra do Acompanhamento. "Aguardando certificado" não entra:
// é só espera, não há o que fazer.
export async function Notificacoes() {
  const supabase = await createClient();
  const itens = (await carregarAcompanhamento(supabase)).filter((i) => i.tipo !== "aguardando_certificado");

  return (
    <Sino
      total={itens.length}
      avisos={itens.slice(0, 15).map((i) => ({
        chave: i.chave,
        alunoId: i.matricula.aluno_id,
        nome: i.matricula.aluno_nome,
        tipo: TIPOS[i.tipo].rotulo,
        cor: TIPOS[i.tipo].cor,
        detalhe: `${i.matricula.curso} · ${i.detalhe}`,
      }))}
    />
  );
}
