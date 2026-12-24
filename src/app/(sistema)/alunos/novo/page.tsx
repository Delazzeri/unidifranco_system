import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { hojeISO } from "@/lib/formatos";
import { FormCadastro } from "./form-cadastro";

export const metadata: Metadata = { title: "Novo aluno" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-suave">Carregando…</p>}>
      <Carregar />
    </Suspense>
  );
}

async function Carregar() {
  const supabase = await createClient();
  const ordem = { ascending: true } as const;
  const [cursos, polos, instituicoes, vendedores] = await Promise.all([
    supabase.from("cursos").select("id, nome, modalidade").eq("ativo", true).order("nome", ordem),
    supabase.from("polos").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("instituicoes_certificadoras").select("id, nome").eq("ativo", true).order("nome", ordem),
    supabase.from("vendedores").select("id, nome").eq("ativo", true).order("nome", ordem),
  ]);

  return (
    <FormCadastro
      hoje={hojeISO()}
      cursos={cursos.data ?? []}
      polos={polos.data ?? []}
      instituicoes={instituicoes.data ?? []}
      vendedores={vendedores.data ?? []}
    />
  );
}
