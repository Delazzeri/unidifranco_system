-- Fase 3: vendedores como lista editável (igual a polos) e cadastro atômico.
-- matriculas.vendedor (texto, vazia) fica obsoleta: o sistema usa vendedor_id.
-- Acesso do aluno à plataforma de ensino: e-mail e senha opcionais. A senha é
-- cifrada no servidor (AES-256-GCM, chave PLATAFORMA_CHAVE) antes de chegar aqui.

create table vendedores (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ativo boolean not null default true
);

alter table vendedores enable row level security;
revoke all on vendedores from anon, authenticated;
grant select, insert, update on vendedores to authenticated;
create policy equipe on vendedores for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());

comment on column matriculas.vendedor is 'obsoleta: usar vendedor_id';
alter table matriculas
  add column vendedor_id uuid references vendedores(id),
  add column plataforma_email text,
  add column plataforma_senha_cifrada text;
create index on matriculas (vendedor_id);

-- Cria aluno e primeira matrícula numa só transação.
-- security invoker: roda com as permissões de quem chama, então o RLS vale.
create function cadastrar_aluno(aluno jsonb, matricula jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  a public.alunos;
  m public.matriculas;
  novo uuid;
begin
  if not public.usuario_ativo() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  a := jsonb_populate_record(null::public.alunos, aluno);
  insert into public.alunos (
    nome, cpf, nascimento, genero, telefone, email, uf, cidade, cidade_ibge,
    bairro, escolaridade, como_conheceu, interesse_outro_curso,
    consentimento_marketing_em
  ) values (
    a.nome, a.cpf, a.nascimento, a.genero, a.telefone, a.email, a.uf, a.cidade,
    a.cidade_ibge, a.bairro, a.escolaridade, a.como_conheceu,
    a.interesse_outro_curso, a.consentimento_marketing_em
  ) returning id into novo;

  m := jsonb_populate_record(null::public.matriculas, matricula);
  insert into public.matriculas (
    aluno_id, curso_id, data_inicio, polo_id, instituicao_id, vendedor_id,
    nivelamento, provas, prazo_min_conclusao, prazo_max_conclusao,
    liberacao_login, periodo_plataforma_meses, preco, forma_pagamento,
    boleto_condicoes, boleto_primeira_parcela, boleto_ultima_parcela,
    boleto_cobranca, plataforma_email, plataforma_senha_cifrada
  ) values (
    novo, m.curso_id, coalesce(m.data_inicio, current_date), m.polo_id,
    m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
    m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
    m.periodo_plataforma_meses, m.preco, m.forma_pagamento, m.boleto_condicoes,
    m.boleto_primeira_parcela, m.boleto_ultima_parcela, m.boleto_cobranca,
    m.plataforma_email, m.plataforma_senha_cifrada
  );

  return novo;
end $$;

revoke execute on function cadastrar_aluno(jsonb, jsonb) from public, anon;
grant execute on function cadastrar_aluno(jsonb, jsonb) to authenticated;
