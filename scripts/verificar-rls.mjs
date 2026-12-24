// Verifica pela API (não pela tela) que o RLS bloqueia usuários inativos.
//
// Uso:
//   node --env-file=.env.local scripts/verificar-rls.mjs
//
// Variáveis extras (só no terminal, nunca em arquivo versionado):
//   RLS_INATIVO_EMAIL, RLS_INATIVO_SENHA  -> usuário com perfis.ativo = false
//   RLS_ATIVO_EMAIL,   RLS_ATIVO_SENHA    -> (opcional) usuário ativo
//
// Não imprime dados de alunos: apenas contagens e códigos de erro.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !chave) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  process.exit(2);
}

const TABELAS = [
  "cursos",
  "alunos",
  "matriculas",
  "tipos_documento",
  "documentos",
  "historico",
  "pendencias",
];

let falhas = 0;
const ok = (msg) => console.log(`  OK    ${msg}`);
const falha = (msg) => {
  falhas++;
  console.log(`  FALHA ${msg}`);
};

async function entrar(email, senha) {
  const sb = createClient(url, chave, { auth: { persistSession: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(`login falhou para ${email}: ${error.message}`);
  return { sb, id: data.user.id };
}

async function contar(sb, tabela) {
  const { count, error } = await sb.from(tabela).select("*", { count: "exact", head: true });
  return { count, error };
}

async function testarAnonimo() {
  console.log("\nVisitante (sem login):");
  const sb = createClient(url, chave, { auth: { persistSession: false } });
  for (const t of [...TABELAS, "perfis"]) {
    const { count, error } = await contar(sb, t);
    if (error || count === 0) ok(`${t}: sem acesso`);
    else falha(`${t}: visitante leu ${count} linha(s)`);
  }
}

async function testarInativo(email, senha) {
  console.log("\nUsuário inativo:");
  const { sb, id } = await entrar(email, senha);

  for (const t of TABELAS) {
    const { count, error } = await contar(sb, t);
    if (error || count === 0) ok(`${t}: leitura bloqueada`);
    else falha(`${t}: inativo leu ${count} linha(s)`);
  }

  const { data: perfis } = await sb.from("perfis").select("id");
  if ((perfis ?? []).every((p) => p.id === id)) ok("perfis: vê só o próprio perfil");
  else falha("perfis: vê perfis de outras pessoas");

  const { error: errUpdPerfil } = await sb.from("perfis").update({ ativo: true }).eq("id", id);
  if (errUpdPerfil) ok(`perfis: não consegue se autoliberar (${errUpdPerfil.code})`);
  else falha("perfis: update aceito");

  // Se este insert passar, o teste falhou. O registro deve ser removido pelo SQL Editor.
  const { error: errIns } = await sb
    .from("cursos")
    .insert({ nome: `TESTE RLS ${Date.now()} (remover)`, modalidade: "teste" });
  if (errIns) ok(`cursos: inserção bloqueada (${errIns.code})`);
  else falha("cursos: inativo conseguiu inserir (apague o curso 'TESTE RLS' no SQL Editor)");

  const { data: upd, error: errUpd } = await sb
    .from("alunos")
    .update({ cidade: "x" })
    .neq("id", "00000000-0000-0000-0000-000000000000")
    .select("id");
  if (errUpd || (upd ?? []).length === 0) ok("alunos: atualização bloqueada");
  else falha(`alunos: inativo alterou ${upd.length} linha(s)`);

  const { error: errHist } = await sb
    .from("historico")
    .insert({ aluno_id: id, tabela: "x", acao: "x" });
  if (errHist) ok(`historico: escrita direta bloqueada (${errHist.code})`);
  else falha("historico: escrita direta aceita");

  await sb.auth.signOut();
}

async function testarAtivo(email, senha) {
  console.log("\nUsuário ativo (somente leitura):");
  const { sb } = await entrar(email, senha);
  for (const t of TABELAS) {
    const { error } = await contar(sb, t);
    if (error) falha(`${t}: erro ao ler (${error.code})`);
    else ok(`${t}: leitura permitida`);
  }
  const { error: errHist } = await sb
    .from("historico")
    .insert({ aluno_id: "00000000-0000-0000-0000-000000000000", tabela: "x", acao: "x" });
  if (errHist) ok(`historico: escrita direta bloqueada (${errHist.code})`);
  else falha("historico: escrita direta aceita");
  await sb.auth.signOut();
}

await testarAnonimo();

const { RLS_INATIVO_EMAIL, RLS_INATIVO_SENHA, RLS_ATIVO_EMAIL, RLS_ATIVO_SENHA } = process.env;
if (RLS_INATIVO_EMAIL && RLS_INATIVO_SENHA) await testarInativo(RLS_INATIVO_EMAIL, RLS_INATIVO_SENHA);
else console.log("\n(pulei usuário inativo: defina RLS_INATIVO_EMAIL e RLS_INATIVO_SENHA)");
if (RLS_ATIVO_EMAIL && RLS_ATIVO_SENHA) await testarAtivo(RLS_ATIVO_EMAIL, RLS_ATIVO_SENHA);

console.log(falhas ? `\n${falhas} falha(s).` : "\nTudo certo.");
process.exit(falhas ? 1 : 0);
