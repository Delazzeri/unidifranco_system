"use server";

import { revalidatePath } from "next/cache";
import { conferirSenhaDoUsuario } from "@/lib/auth/conferir-senha";
import { obterPerfil } from "@/lib/auth/sessao";
import { ErroAsaas, ambienteAsaas, buscarCobranca, cancelarCobranca, criarBoleto, listarClientes, listarCobrancas, obterCliente } from "@/lib/asaas";
import { casarCobrancas, estaPaga, itemDaCobranca, type Cobranca, type ItemAsaas, type ParcelaAsaas } from "@/lib/asaas-regras";
import { hojeISO } from "@/lib/formatos";
import { createClient } from "@/lib/supabase/server";

export type ResultadoBoletos = { erro: string | null; feitos: number };
type Cliente = Awaited<ReturnType<typeof createClient>>;

const UUID = /^[0-9a-f-]{36}$/i;
const mensagem = (e: unknown) => (e instanceof ErroAsaas ? e.message : "Não foi possível concluir. Tente de novo.");

async function aplicar(supabase: Cliente, itens: ItemAsaas[]) {
  if (itens.length === 0) return 0;
  const { data, error } = await supabase.rpc("aplicar_asaas", { itens });
  if (error) throw new Error(error.code);
  return data;
}

/** Gera no Asaas os boletos das parcelas que ainda vão vencer. Cada uma é gravada na hora: parar no meio não perde nada. */
export async function gerarBoletos(alunoId: string): Promise<ResultadoBoletos> {
  if (!UUID.test(alunoId)) return { erro: "Aluno inválido.", feitos: 0 };
  const perfil = await obterPerfil();
  if (!perfil.ativo) return { erro: "Acesso não liberado.", feitos: 0 };
  const supabase = await createClient();
  const [{ data: aluno }, { data: parcelas }] = await Promise.all([
    supabase.from("alunos").select("id, nome, cpf").eq("id", alunoId).maybeSingle(),
    supabase
      .from("parcelas_lista")
      .select("id, numero, total, valor, vencimento, pago_em, asaas_id")
      .eq("aluno_id", alunoId)
      .eq("forma", "boleto")
      .eq("situacao", "aberta")
      .is("asaas_id", null)
      .order("vencimento"),
  ]);
  if (!aluno) return { erro: "Aluno não encontrado.", feitos: 0 };
  if (!parcelas?.length) return { erro: "Não há parcela a vencer sem boleto.", feitos: 0 };

  let feitos = 0;
  let erro: string | null = null;
  try {
    const cliente = await obterCliente(aluno);
    for (const p of parcelas) {
      if (!p.id || p.valor === null || !p.vencimento) continue;
      const c = await criarBoleto({ cliente, parcelaId: p.id, valor: p.valor, vencimento: p.vencimento, descricao: `UniDiFranco - parcela ${p.numero}/${p.total}` });
      await aplicar(supabase, [itemDaCobranca({ id: p.id, valor: p.valor, vencimento: p.vencimento, pago_em: p.pago_em, asaas_id: p.asaas_id }, c, hojeISO())]);
      feitos++;
    }
  } catch (e) {
    erro = mensagem(e);
  }
  revalidatePath("/", "layout");
  return { erro, feitos };
}

/** Cancela no Asaas os boletos ainda não pagos do aluno, só com a senha de acesso de quem está usando. As parcelas
 *  continuam no sistema, sem boleto. `senhaRecusada`: nada foi feito. */
export async function cancelarBoletos(alunoId: string, senha: string): Promise<ResultadoBoletos & { senhaRecusada?: string }> {
  if (!UUID.test(alunoId)) return { erro: "Aluno inválido.", feitos: 0 };
  const perfil = await obterPerfil();
  if (!perfil.ativo) return { erro: "Acesso não liberado.", feitos: 0 };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const recusar = (senhaRecusada: string) => ({ erro: null, feitos: 0, senhaRecusada });
  if (!user?.email) return recusar("Sessão expirada. Entre de novo.");
  if (!user.identities?.some((i) => i.provider === "email")) return recusar("Sua conta entra só pelo Google e não tem senha. Crie uma senha em Meu perfil.");
  if (!(await conferirSenhaDoUsuario(user.id, user.email, senha))) return recusar("Senha incorreta.");
  const { data: parcelas } = await supabase
    .from("parcelas")
    .select("id, valor, vencimento, pago_em, asaas_id")
    .eq("aluno_id", alunoId)
    .not("asaas_id", "is", null)
    .is("pago_em", null);

  let feitos = 0;
  let erro: string | null = null;
  try {
    for (const p of parcelas ?? []) {
      const c = await buscarCobranca(p.asaas_id!);
      // Pago nesse meio-tempo: dá a baixa em vez de cancelar.
      if (c && estaPaga(c)) {
        await aplicar(supabase, [itemDaCobranca(p, c, hojeISO())]);
        continue;
      }
      if (c && !c.deleted) await cancelarCobranca(c.id);
      await aplicar(supabase, [{ id: p.id, asaas_id: null, asaas_link: null, tarifa: null, vencimento: null, pago_em: null }]);
      feitos++;
    }
  } catch (e) {
    erro = mensagem(e);
  }
  revalidatePath("/", "layout");
  return { erro, feitos };
}

export type Conferencia = {
  erro: string | null;
  /** Boletos do Asaas que serão ligados agora a parcelas do sistema. */
  novos: number;
  /** Desses e dos já ligados, quantas parcelas passam a recebidas. */
  baixas: number;
  /** Parcelas recebidas aqui, mas ainda abertas no Asaas. */
  divergentes: string[];
  /** Cobranças de alunos do sistema sem parcela correspondente. */
  semParcela: string[];
  aplicado: boolean;
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const descrever = (nome: string, c: Cobranca) => `${nome}: ${brl.format(c.value)}, vence ${c.dueDate.split("-").reverse().join("/")} · ${estaPaga(c) ? "paga" : "não paga"}`;

/** Compara o Asaas com as parcelas. aplicar = false só mostra o que mudaria. */
export async function conferirComAsaas(gravar: boolean): Promise<Conferencia> {
  const vazio: Conferencia = { erro: null, novos: 0, baixas: 0, divergentes: [], semParcela: [], aplicado: false };
  const perfil = await obterPerfil();
  if (!perfil.ativo) return { ...vazio, erro: "Acesso não liberado." };
  if (!ambienteAsaas()) return { ...vazio, erro: "O Asaas não está configurado no servidor." };
  try {
    const supabase = await createClient();
    const [clientes, cobrancas, { data: alunos, error }] = await Promise.all([
      listarClientes(),
      listarCobrancas(),
      supabase.from("alunos").select("id, nome, cpf").order("id").limit(1000),
    ]);
    if (error || !alunos) throw new Error("alunos");
    if (alunos.length === 1000) throw new ErroAsaas("Há alunos demais para conferir de uma vez.", 0);

    const parcelas: (ParcelaAsaas & { aluno_id: string })[] = [];
    for (let i = 0; ; i += 1000) {
      const { data, error: e2 } = await supabase
        .from("parcelas")
        .select("id, aluno_id, valor, vencimento, pago_em, asaas_id, pagamento:pagamentos!inner(forma)")
        .eq("pagamento.forma", "boleto")
        .order("id")
        .range(i, i + 999);
      if (e2) throw new Error(e2.code);
      parcelas.push(...data);
      if (data.length < 1000) break;
    }

    const cpfDoCliente = new Map(clientes.map((c) => [c.id, (c.cpfCnpj ?? "").replace(/\D/g, "")]));
    const porCpf = new Map<string, Cobranca[]>();
    for (const c of cobrancas) {
      const cpf = cpfDoCliente.get(c.customer);
      if (cpf) porCpf.set(cpf, [...(porCpf.get(cpf) ?? []), c]);
    }
    const r = { ...vazio };
    const itens: ItemAsaas[] = [];
    const hoje = hojeISO();
    for (const a of alunos) {
      const dele = porCpf.get(a.cpf);
      if (!dele) continue;
      const minhas = parcelas.filter((p) => p.aluno_id === a.id);
      const { pares, divergentes, semParcela } = casarCobrancas(minhas, dele);
      for (const { parcela, cobranca } of pares) {
        if (!parcela.asaas_id) r.novos++;
        if (!parcela.pago_em && estaPaga(cobranca)) r.baixas++;
        itens.push(itemDaCobranca(parcela, cobranca, hoje));
      }
      r.divergentes.push(...divergentes.map((d) => descrever(a.nome, d.cobranca)));
      if (minhas.length) r.semParcela.push(...semParcela.map((c) => descrever(a.nome, c)));
    }
    if (gravar) {
      await aplicar(supabase, itens);
      revalidatePath("/", "layout");
      r.aplicado = true;
    }
    return r;
  } catch (e) {
    return { ...vazio, erro: mensagem(e) };
  }
}
