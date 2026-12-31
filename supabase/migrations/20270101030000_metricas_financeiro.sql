-- Etapa 6 (31/12/2026): métricas do Financeiro, contadas a partir de 01/01/2027. Só números, sem nome de aluno.
update public.categorias_despesa set nome = 'Placas' where nome = 'Marketing';

-- Período [de, ate). Aluno novo = primeira matrícula (não cancelada) começou no período.
create function public.metricas_financeiro(de date, ate date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with novos as (
    select m.aluno_id from public.matriculas m where m.status <> 'cancelado'
    group by m.aluno_id having min(m.data_inicio) >= de and min(m.data_inicio) < ate),
  deles as (select l.* from public.parcelas_lista l join novos n on n.aluno_id = l.aluno_id),
  leads as (
    select i.situacao, i.ex_aluno_id is not null as ex, case when i.ex_aluno_id is not null then 'Ex-aluno' else coalesce(o.nome, 'Sem informação') end as origem
    from public.interessados i left join public.origens o on o.id = i.origem_id
    where (i.criado_em at time zone 'America/Sao_Paulo')::date >= de and (i.criado_em at time zone 'America/Sao_Paulo')::date < ate)
  select jsonb_build_object(
    'alunos_novos', (select count(*) from novos),
    'sem_pagamento', (select count(*) from novos n where not exists (select 1 from public.pagamentos p where p.aluno_id = n.aluno_id)),
    'aquisicao', (select coalesce(sum(d.valor), 0) from public.despesas d join public.categorias_despesa c on c.id = d.categoria_id
                  where c.aquisicao and d.pago_em >= de and d.pago_em < ate),
    'recebido_novos', (select coalesce(sum(valor_liquido), 0) from deles where situacao = 'paga'),
    'a_receber_novos', (select coalesce(sum(valor), 0) from deles where situacao in ('aberta', 'atrasada', 'conferir', 'sem_data')),
    'cartao_sem_taxa', (select count(*) from public.parcelas_lista where situacao = 'paga' and pago_em >= de and pago_em < ate
                        and forma in ('credito', 'debito') and taxa is null),
    -- Ex-aluno entra em Leads sozinho: aparece por origem, fora do total.
    'leads', (select count(*) from leads where not ex),
    'leads_matriculados', (select count(*) from leads where not ex and situacao = 'matriculou'),
    'origens', (select coalesce(jsonb_agg(jsonb_build_object('nome', x.origem, 'leads', x.n, 'matriculados', x.m) order by x.n desc, x.origem), '[]')
                from (select origem, count(*) n, count(*) filter (where situacao = 'matriculou') m from leads group by origem) x),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object('mes', to_char(s.m, 'YYYY-MM'),
        'entrou', (select coalesce(sum(l.valor_liquido), 0) from public.parcelas_lista l where l.situacao = 'paga' and l.pago_em >= s.m and l.pago_em < s.m + interval '1 month'),
        'saiu', (select coalesce(sum(d.valor), 0) from public.despesas d where d.pago_em >= s.m and d.pago_em < s.m + interval '1 month')) order by s.m), '[]')
      from (select g::date m from generate_series(de::timestamp, ate::timestamp - interval '1 day', interval '1 month') g) s));
$$;
revoke execute on function public.metricas_financeiro(date, date) from public, anon;
grant execute on function public.metricas_financeiro(date, date) to authenticated;
