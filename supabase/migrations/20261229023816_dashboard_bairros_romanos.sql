-- Bairros no Dashboard: números romanos em maiúsculas (ex.: "Morada do Vale II"), ligações da/de/do/das/dos/e em minúsculas.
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
