-- "Como conheceu a escola" vira lista editável (como vendedores), obrigatória na tela.
-- alunos.como_conheceu (texto) fica obsoleto; valores já gravados viram itens da lista.
create table public.origens (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (char_length(nome) between 1 and 120),
  ativo boolean not null default true
);
alter table public.origens enable row level security;
revoke all on public.origens from anon, authenticated;
grant select, insert, update on public.origens to authenticated;
create policy equipe on public.origens for all to authenticated using (public.usuario_ativo()) with check (public.usuario_ativo());
create trigger ativ_origens after insert or delete or update on public.origens
  for each row execute function public.registrar_atividade();

insert into public.origens (nome) values
  ('Instagram'), ('Facebook'), ('Google'), ('WhatsApp'), ('Indicação'),
  ('Já foi aluno'), ('Panfleto ou cartaz'), ('Outro');
insert into public.origens (nome)
  select distinct initcap(lower(trim(como_conheceu))) from public.alunos
  where nullif(trim(como_conheceu), '') is not null
on conflict (nome) do nothing;

alter table public.alunos add column origem_id uuid references public.origens(id);
create index on public.alunos (origem_id);
update public.alunos a set origem_id = o.id from public.origens o
  where o.nome = initcap(lower(trim(a.como_conheceu)));
comment on column public.alunos.como_conheceu is 'Obsoleta: use origem_id.';

-- Cadastro grava a origem.
create or replace function public.cadastrar_aluno(aluno jsonb, matricula jsonb)
returns uuid language plpgsql set search_path = '' as $f$
declare
  a public.alunos;
  m public.matriculas;
  item jsonb;
  itens jsonb;
  novo uuid;
begin
  if not public.usuario_ativo() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  itens := case when jsonb_typeof(matricula) = 'array' then matricula
                else jsonb_build_array(matricula) end;
  if jsonb_array_length(itens) = 0 then
    raise exception 'informe ao menos um curso' using errcode = '23514';
  end if;

  a := jsonb_populate_record(null::public.alunos, aluno);
  insert into public.alunos (
    nome, cpf, nascimento, genero, telefone, email, uf, cidade, cidade_ibge,
    bairro, escolaridade, como_conheceu, origem_id, interesse_outro_curso,
    consentimento_marketing_em
  ) values (
    a.nome, a.cpf, a.nascimento, a.genero, a.telefone, a.email, a.uf, a.cidade,
    a.cidade_ibge, a.bairro, a.escolaridade, a.como_conheceu, a.origem_id,
    a.interesse_outro_curso, a.consentimento_marketing_em
  ) returning id into novo;

  for item in select value from jsonb_array_elements(itens) loop
    m := jsonb_populate_record(null::public.matriculas, item);
    insert into public.matriculas (
      aluno_id, curso_id, habilitacao_id, data_inicio, polo_id, instituicao_id, vendedor_id,
      nivelamento, provas, prazo_min_conclusao, prazo_max_conclusao,
      liberacao_login, periodo_plataforma_meses, preco, forma_pagamento,
      boleto_condicoes, boleto_primeira_parcela, boleto_ultima_parcela,
      boleto_cobranca, plataforma_email, plataforma_senha_cifrada
    ) values (
      novo, m.curso_id, m.habilitacao_id, coalesce(m.data_inicio, current_date), m.polo_id,
      m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
      m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
      m.periodo_plataforma_meses, m.preco, m.forma_pagamento, m.boleto_condicoes,
      m.boleto_primeira_parcela, m.boleto_ultima_parcela, m.boleto_cobranca,
      m.plataforma_email, m.plataforma_senha_cifrada
    );
  end loop;

  return novo;
end $f$;

-- Dashboard: "Como conheceu" pela lista.
create or replace function public.painel_dashboard(de date default null, ate date default null, polo uuid default null)
returns jsonb
language sql stable security invoker set search_path = '' as $$
with m as (
  select mt.*, (mt.status <> 'cancelado') as vale
  from public.matriculas mt
  where (de is null or mt.data_inicio >= de)
    and (ate is null or mt.data_inicio <= ate)
    and (polo is null or mt.polo_id = polo)
),
v as (select * from m where vale),
al as (
  select a.* from public.alunos a where a.id in (select aluno_id from v)
),
meses as (
  select generate_series(
    date_trunc('month', coalesce(de, (select min(data_inicio) from v), current_date)),
    date_trunc('month', coalesce(ate, (select max(data_inicio) from v), current_date)),
    interval '1 month')::date as mes
)
select jsonb_build_object(
  'totais', (select jsonb_build_object(
      'matriculas', count(*),
      'alunos', count(distinct aluno_id),
      'faturamento', coalesce(sum(preco), 0),
      'ticket_medio', coalesce(round(avg(preco), 2), 0),
      'cancelados', (select count(*) from m where not vale)
    ) from v),
  'por_situacao', (select coalesce(jsonb_object_agg(status, n), '{}') from (
      select status::text, count(*) n from m group by status) s),
  'por_mes', (select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(x.mes, 'YYYY-MM'), 'matriculas', coalesce(y.n, 0), 'faturamento', coalesce(y.total, 0)) order by x.mes), '[]')
      from meses x left join (
        select date_trunc('month', data_inicio)::date mes, count(*) n, sum(preco) total from v group by 1
      ) y on y.mes = x.mes),
  'por_curso', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select c.nome, count(*) n from v join public.cursos c on c.id = v.curso_id group by c.nome) s),
  'por_especifico', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select c.nome || ' · ' || h.nome as nome, count(*) n
      from v join public.habilitacoes h on h.id = v.habilitacao_id join public.cursos c on c.id = v.curso_id
      group by 1) s),
  'por_vendedor', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n, 'total', total) order by total desc, nome), '[]') from (
      select coalesce(ve.nome, 'Sem vendedor') nome, count(*) n, coalesce(sum(v.preco), 0) total
      from v left join public.vendedores ve on ve.id = v.vendedor_id group by 1) s),
  'por_polo', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n, 'total', total) order by total desc, nome), '[]') from (
      select coalesce(p.nome, 'Sem polo') nome, count(*) n, coalesce(sum(v.preco), 0) total
      from v left join public.polos p on p.id = v.polo_id group by 1) s),
  'por_forma', (select coalesce(jsonb_agg(jsonb_build_object('forma', forma, 'n', n, 'total', total) order by total desc), '[]') from (
      select pg.forma::text forma, count(*) n, sum(pg.valor) total
      from public.pagamentos pg where pg.aluno_id in (select id from al) group by 1) s),
  'como_conheceu', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select coalesce(o.nome, initcap(nullif(lower(trim(al.como_conheceu)), '')), 'Não informado') nome, count(*) n
      from al left join public.origens o on o.id = al.origem_id group by 1) s),
  'por_cidade', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select coalesce(nullif(trim(cidade), '') || coalesce('/' || uf, ''), 'Não informada') nome, count(*) n from al group by 1) s),
  'por_idade', (select coalesce(jsonb_agg(jsonb_build_object('nome', faixa, 'n', n) order by ordem), '[]') from (
      select faixa, min(ordem) ordem, count(*) n from (
        select case
          when idade < 18 then 'Até 17' when idade < 25 then '18 a 24' when idade < 35 then '25 a 34'
          when idade < 45 then '35 a 44' when idade < 60 then '45 a 59' else '60 ou mais' end faixa,
          case when idade < 18 then 1 when idade < 25 then 2 when idade < 35 then 3
          when idade < 45 then 4 when idade < 60 then 5 else 6 end ordem
        from (select extract(year from age(current_date, nascimento))::int idade from al) i
      ) f group by faixa) s),
  'por_genero', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select coalesce(nullif(trim(genero), ''), 'Não informado') nome, count(*) n from al group by 1) s)
);
$$;

revoke all on function public.painel_dashboard(date, date, uuid) from public, anon;
grant execute on function public.painel_dashboard(date, date, uuid) to authenticated;
