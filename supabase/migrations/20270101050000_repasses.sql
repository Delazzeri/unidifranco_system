-- Repasse às instituições intermediadoras: valor fixo por matrícula (instituição, curso e modalidade), pago na matrícula.
-- Fica fora de `matriculas` de propósito: a ficha impressa e o ficha.pdf (que o aluno recebe) nunca leem estas tabelas.
create table public.repasse_valores (
  id uuid primary key default gen_random_uuid(),
  instituicao_id uuid not null references public.instituicoes_certificadoras(id) on delete cascade,
  curso_id uuid not null references public.cursos(id) on delete cascade,
  prova_unica boolean not null default false,
  valor numeric(10,2) not null check (valor >= 0),
  unique (instituicao_id, curso_id, prova_unica)
);
create index repasse_valores_curso on public.repasse_valores (curso_id);

-- Valor do dia em que a matrícula entrou. valor nulo = a instituição não tem valor definido para o curso.
-- devolvido = cancelada antes de 7 dias do contrato: não conta.
create table public.repasses (
  matricula_id uuid primary key references public.matriculas(id) on delete cascade,
  valor numeric(10,2) check (valor >= 0),
  devolvido boolean not null default false
);

-- Dia do cancelamento (decide se o repasse volta). Pode ser corrigido em "Atualizar situação".
alter table public.matriculas add column cancelado_em date;
update public.matriculas m set cancelado_em = (
  select min((h.criado_em at time zone 'America/Sao_Paulo')::date) from public.historico h
  where h.tabela = 'matriculas' and h.depois->>'id' = m.id::text and h.depois->>'status' = 'cancelado')
where m.status = 'cancelado';

create function public.marcar_cancelamento() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.cancelado_em := case when new.status = 'cancelado' then coalesce(new.cancelado_em, public.hoje_br()) end;
  return new;
end $$;
revoke execute on function public.marcar_cancelamento() from public, anon, authenticated;
create trigger marcar_cancelamento before insert or update on public.matriculas
  for each row execute function public.marcar_cancelamento();

-- Calcula o repasse das matrículas de um mesmo contrato (aluno, instituição, modalidade e data). Fundamental e Médio
-- separados no mesmo contrato pagam juntos o valor de "Médio e fundamental", metade em cada um.
create function public.calcular_repasses(p_aluno uuid, p_instituicao uuid, p_prova_unica boolean, p_inicio date, so_vazios boolean)
returns void language sql security definer set search_path = '' as $$
  with g as (
    select m.id, m.curso_id, translate(lower(btrim(c.nome)), 'é', 'e') as curso,
      coalesce(m.status = 'cancelado' and m.cancelado_em - m.data_inicio < 7, false) as devolvido
    from public.matriculas m join public.cursos c on c.id = m.curso_id
    where m.aluno_id = p_aluno and m.instituicao_id = p_instituicao and m.prova_unica = p_prova_unica and m.data_inicio = p_inicio
  ),
  n as (select g.*, row_number() over (partition by curso, devolvido order by id) as ordem from g),
  junto as (
    select v.valor from public.repasse_valores v join public.cursos c on c.id = v.curso_id
    where v.instituicao_id = p_instituicao and v.prova_unica = p_prova_unica
      and translate(lower(btrim(c.nome)), 'é', 'e') = 'medio e fundamental'
  )
  insert into public.repasses (matricula_id, valor, devolvido)
  select n.id,
    case when not n.devolvido and n.curso in ('fundamental', 'medio') and exists (
        select 1 from n o where not o.devolvido and o.ordem = n.ordem and o.curso in ('fundamental', 'medio') and o.curso <> n.curso)
      then (select case when n.curso = 'medio' then round(j.valor / 2, 2) else j.valor - round(j.valor / 2, 2) end from junto j)
      else (select v.valor from public.repasse_valores v
            where v.instituicao_id = p_instituicao and v.curso_id = n.curso_id and v.prova_unica = p_prova_unica) end,
    n.devolvido
  from n
  on conflict (matricula_id) do update set valor = excluded.valor, devolvido = excluded.devolvido
  where not so_vazios or repasses.valor is null;
$$;
revoke execute on function public.calcular_repasses(uuid, uuid, boolean, date, boolean) from public, anon, authenticated;

create function public.repasse_da_matricula() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.instituicao_id is null then
    delete from public.repasses where matricula_id = new.id;
  else
    perform public.calcular_repasses(new.aluno_id, new.instituicao_id, new.prova_unica, new.data_inicio, false);
  end if;
  -- Saiu de um contrato com outros cursos: os que ficaram são refeitos.
  if tg_op = 'UPDATE' and old.instituicao_id is not null
    and (old.instituicao_id, old.prova_unica, old.data_inicio) is distinct from (new.instituicao_id, new.prova_unica, new.data_inicio) then
    perform public.calcular_repasses(old.aluno_id, old.instituicao_id, old.prova_unica, old.data_inicio, false);
  end if;
  return null;
end $$;
revoke execute on function public.repasse_da_matricula() from public, anon, authenticated;
create trigger repasse_ao_incluir after insert on public.matriculas
  for each row execute function public.repasse_da_matricula();
-- Só quando muda algo que mexe no repasse: salvar outra coisa não troca o valor antigo pelo da tabela de hoje.
create trigger repasse_ao_alterar after update on public.matriculas
  for each row when (
    (old.instituicao_id, old.curso_id, old.prova_unica, old.data_inicio) is distinct from (new.instituicao_id, new.curso_id, new.prova_unica, new.data_inicio)
    or coalesce(old.status = 'cancelado' and old.cancelado_em - old.data_inicio < 7, false)
      <> coalesce(new.status = 'cancelado' and new.cancelado_em - new.data_inicio < 7, false))
  execute function public.repasse_da_matricula();

-- Valor novo vale daqui para a frente; nas matrículas que já existem, só preenche as que estavam sem valor.
create function public.preencher_repasses() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g record;
begin
  for g in select distinct m.aluno_id, m.data_inicio from public.matriculas m left join public.repasses r on r.matricula_id = m.id
    where m.instituicao_id = new.instituicao_id and m.prova_unica = new.prova_unica and r.valor is null
  loop
    perform public.calcular_repasses(g.aluno_id, new.instituicao_id, new.prova_unica, g.data_inicio, true);
  end loop;
  return null;
end $$;
revoke execute on function public.preencher_repasses() from public, anon, authenticated;
create trigger preencher_repasses after insert or update on public.repasse_valores
  for each row execute function public.preencher_repasses();

-- Tela de Ajustes: valor nulo = sem valor definido.
create function public.salvar_repasse_valores(instituicao uuid, itens jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not public.usuario_ativo() then raise exception 'acesso negado' using errcode = '42501'; end if;
  delete from public.repasse_valores v using jsonb_to_recordset(itens) as i(curso_id uuid, prova_unica boolean, valor numeric)
  where v.instituicao_id = instituicao and v.curso_id = i.curso_id and v.prova_unica = i.prova_unica and i.valor is null;
  insert into public.repasse_valores as v (instituicao_id, curso_id, prova_unica, valor)
  select instituicao, i.curso_id, i.prova_unica, i.valor
  from jsonb_to_recordset(itens) as i(curso_id uuid, prova_unica boolean, valor numeric) where i.valor is not null
  on conflict (instituicao_id, curso_id, prova_unica) do update set valor = excluded.valor where v.valor <> excluded.valor;
end $$;
revoke execute on function public.salvar_repasse_valores(uuid, jsonb) from public, anon;
grant execute on function public.salvar_repasse_valores(uuid, jsonb) to authenticated;

alter table public.repasse_valores enable row level security;
alter table public.repasses enable row level security;
revoke all on public.repasse_valores, public.repasses from anon, authenticated;
grant select, insert, update, delete on public.repasse_valores to authenticated;
grant select on public.repasses to authenticated;
-- Servidor: backup e relatório do mês (painel_dashboard).
grant select on public.repasse_valores, public.repasses to service_role;
create policy equipe on public.repasse_valores for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy ler on public.repasses for select to authenticated using (usuario_ativo());
create trigger ativ_repasse_valores after insert or update or delete on public.repasse_valores
  for each row execute function public.registrar_atividade();

-- Valores informados por Frank e Glores em 01/01/2027.
insert into public.repasse_valores (instituicao_id, curso_id, prova_unica, valor)
select i.id, c.id, x.prova_unica, x.valor
from (values
  ('LA Educação', 'Técnico', false, 300), ('LA Educação', 'Fundamental', false, 240),
  ('LA Educação', 'Médio', false, 240), ('LA Educação', 'Médio e fundamental', false, 300),
  ('CETU - Ronilson', 'Médio e fundamental', true, 300), ('CETU - Ronilson', 'Médio', true, 300),
  ('Uniapar Educação', 'Técnico', false, 350), ('Uniapar Educação', 'Médio', false, 300),
  ('Uniapar Educação', 'Médio e fundamental', false, 350), ('Uniapar Educação', 'Médio e fundamental', true, 380),
  ('Multipla', 'Médio e fundamental', false, 300), ('Multipla', 'Médio', false, 300),
  ('Unicorp', 'Médio e fundamental', false, 240), ('Unicorp', 'Médio', false, 240), ('Unicorp', 'Técnico', false, 300),
  ('Ftec', 'Médio e fundamental', true, 150), ('Ftec', 'Médio e fundamental', false, 150)
) as x(instituicao, curso, prova_unica, valor)
join public.instituicoes_certificadoras i on i.nome = x.instituicao
join public.cursos c on c.nome = x.curso;

-- Matrículas que já existiam (inclusive as de instituição sem valor definido).
do $$ declare g record; begin
  for g in select distinct aluno_id, instituicao_id, prova_unica, data_inicio from public.matriculas where instituicao_id is not null loop
    perform public.calcular_repasses(g.aluno_id, g.instituicao_id, g.prova_unica, g.data_inicio, true);
  end loop;
end $$;

-- Dashboard: repasse do período, para mostrar embaixo do faturamento.
create or replace function public.painel_dashboard(de date default null, ate date default null, polo uuid default null)
returns jsonb language sql stable set search_path = '' as $function$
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
      'cancelados', (select count(*) from m where not vale),
      -- Cancelada depois do prazo também conta: o repasse se perdeu.
      'repasse', (select coalesce(sum(r.valor), 0) from m join public.repasses r on r.matricula_id = m.id where not r.devolvido),
      'repasse_sem_valor', (select count(*) from v left join public.repasses r on r.matricula_id = v.id where r.valor is null)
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
  'origem_detalhe', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select o.nome || ' · ' || d.nome as nome, count(*) n
      from al join public.origens d on d.id = al.origem_detalhe_id join public.origens o on o.id = al.origem_id
      group by 1) s),
  'por_cidade', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select coalesce(nullif(trim(cidade), '') || coalesce('/' || uf, ''), 'Não informada') nome, count(*) n from al group by 1) s),
  'por_bairro', (select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'n', n) order by n desc, nome), '[]') from (
      select (select string_agg(case
                when w ~ '^[ivx]+$' then upper(w)
                when o > 1 and w in ('da', 'de', 'do', 'das', 'dos', 'e') then w
                else initcap(w) end, ' ' order by o)
              from regexp_split_to_table(b, ' ') with ordinality t(w, o)) || coalesce(' · ' || c, '') nome, count(*) n from (
        select nullif(lower(regexp_replace(trim(bairro), '\s+', ' ', 'g')), '') b,
               nullif(trim(cidade), '') || coalesce('/' || uf, '') c
        from al) x
      where b is not null group by b, c) s),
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
$function$;

-- Financeiro: o repasse sai no mês da matrícula.
create or replace function public.resumo_financeiro(mes date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with lim as (select date_trunc('month', mes)::date de, (date_trunc('month', mes) + interval '1 month')::date ate),
  rec as (select l.* from public.parcelas_lista l),
  pagas as (select r.* from rec r, lim where r.situacao = 'paga' and r.pago_em >= lim.de and r.pago_em < lim.ate),
  venc as (select d.* from public.despesas d, lim where d.vencimento >= lim.de and d.vencimento < lim.ate),
  dpag as (select d.* from public.despesas d, lim where d.pago_em >= lim.de and d.pago_em < lim.ate)
  select jsonb_build_object(
    'recebido', (select coalesce(sum(valor), 0) from pagas),
    'liquido', (select coalesce(sum(valor_liquido), 0) from pagas),
    'cartao_sem_taxa', (select count(*) from pagas where forma in ('credito', 'debito') and taxa is null),
    'a_receber', (select coalesce(sum(r.valor), 0) from rec r, lim where r.situacao = 'aberta' and r.vencimento >= lim.de and r.vencimento < lim.ate),
    'atrasado', (select coalesce(sum(valor), 0) from rec where situacao = 'atrasada'),
    'atrasado_n', (select count(*) from rec where situacao = 'atrasada'),
    'conferir', (select coalesce(sum(valor), 0) from rec where situacao = 'conferir'),
    'conferir_n', (select count(*) from rec where situacao = 'conferir'),
    'sem_data_n', (select count(*) from rec where situacao = 'sem_data'),
    'despesas_pagas', (select coalesce(sum(valor), 0) from dpag),
    'repasses', (select coalesce(sum(r.valor), 0) from public.repasses r join public.matriculas m on m.id = r.matricula_id, lim
      where not r.devolvido and m.data_inicio >= lim.de and m.data_inicio < lim.ate),
    'despesas_abertas', (select coalesce(sum(valor), 0) from venc where pago_em is null),
    'despesas_vencidas_n', (select count(*) from public.despesas where pago_em is null and vencimento < public.hoje_br()),
    'categorias', (select coalesce(jsonb_agg(jsonb_build_object('nome', c.nome, 'previsto', c.previsto, 'pago', c.pago) order by greatest(c.previsto, c.pago) desc, c.nome), '[]')
      from (select k.nome,
          (select coalesce(sum(v.valor_previsto), 0) from venc v where v.categoria_id = k.id) previsto,
          (select coalesce(sum(g.valor), 0) from dpag g where g.categoria_id = k.id) pago
        from public.categorias_despesa k) c where c.previsto > 0 or c.pago > 0));
$$;
