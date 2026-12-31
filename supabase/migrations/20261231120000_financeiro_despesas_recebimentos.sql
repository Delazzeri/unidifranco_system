-- Financeiro (etapa 2 da expansão): despesas da escola (avulsas e as que repetem todo mês) e recebimentos (parcelas dos
-- pagamentos dos alunos). Só acrescenta: `pagamentos` continua sendo o combinado; `parcelas` é o que entra de fato.
create function public.hoje_br() returns date language sql stable set search_path = '' as
$$ select (now() at time zone 'America/Sao_Paulo')::date $$;
revoke execute on function public.hoje_br() from public, anon;
grant execute on function public.hoje_br() to authenticated, service_role;

-- Dia do mês; dia que não existe vira o último do mês (31 → 30/04).
create function public.dia_no_mes(mes date, dia int) returns date language sql immutable set search_path = '' as
$$ select least(date_trunc('month', mes)::date + (dia - 1), (date_trunc('month', mes) + interval '1 month - 1 day')::date) $$;
revoke execute on function public.dia_no_mes(date, int) from public, anon;
grant execute on function public.dia_no_mes(date, int) to authenticated;

-- ===== Despesas =====
create table public.categorias_despesa (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (char_length(btrim(nome)) between 2 and 60),
  -- Gasto para conquistar aluno: entra no CAC (etapa 6).
  aquisicao boolean not null default false
);
insert into public.categorias_despesa (nome, aquisicao) values
  ('Aluguel', false), ('Água', false), ('Luz', false), ('Internet', false), ('Telefone', false), ('Salários', false),
  ('Marketing', true), ('Impostos', false), ('Sistemas', false), ('Repasse à instituição', false), ('Outros', false);

create table public.despesas_fixas (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (char_length(btrim(descricao)) between 2 and 150),
  categoria_id uuid not null references public.categorias_despesa(id),
  polo_id uuid references public.polos(id),
  valor numeric(10,2) not null check (valor > 0),
  dia int not null check (dia between 1 and 31),
  -- Último mês já lançado (dia 1). Mês apagado à mão não volta.
  gerado_ate date not null,
  ativa boolean not null default true,
  criado_por uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);

-- polo_id nulo = Geral
create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  fixa_id uuid references public.despesas_fixas(id) on delete set null,
  descricao text not null check (char_length(btrim(descricao)) between 2 and 150),
  categoria_id uuid not null references public.categorias_despesa(id),
  polo_id uuid references public.polos(id),
  valor numeric(10,2) not null check (valor > 0),
  valor_previsto numeric(10,2) not null check (valor_previsto > 0),
  vencimento date not null,
  pago_em date,
  observacao text check (char_length(observacao) <= 500),
  comprovante_path text,
  criado_por uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index despesas_vencimento on public.despesas (vencimento);
create index despesas_pago_em on public.despesas (pago_em);
create index despesas_fixa on public.despesas (fixa_id);
create index despesas_categoria on public.despesas (categoria_id);
create index despesas_polo on public.despesas (polo_id);
create index despesas_fixas_categoria on public.despesas_fixas (categoria_id);
create index despesas_fixas_polo on public.despesas_fixas (polo_id);

-- Lança as despesas que repetem até dois meses à frente. Roda ao criar a despesa e todo dia 1º (pg_cron).
create function public.gerar_despesas_fixas() returns void
language plpgsql security definer set search_path = '' as $$
declare f public.despesas_fixas; m date; limite date := (date_trunc('month', public.hoje_br()) + interval '2 months')::date;
begin
  for f in select * from public.despesas_fixas where ativa and gerado_ate < limite for update loop
    m := (f.gerado_ate + interval '1 month')::date;
    while m <= limite loop
      insert into public.despesas (fixa_id, descricao, categoria_id, polo_id, valor, valor_previsto, vencimento, criado_por)
      values (f.id, f.descricao, f.categoria_id, f.polo_id, f.valor, f.valor, public.dia_no_mes(m, f.dia), f.criado_por);
      m := (m + interval '1 month')::date;
    end loop;
    update public.despesas_fixas set gerado_ate = limite where id = f.id;
  end loop;
end $$;
create function public.ao_criar_despesa_fixa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin perform public.gerar_despesas_fixas(); return null; end $$;
revoke execute on function public.gerar_despesas_fixas() from public, anon, authenticated;
revoke execute on function public.ao_criar_despesa_fixa() from public, anon, authenticated;
create trigger gerar_ao_criar after insert on public.despesas_fixas
  for each row execute function public.ao_criar_despesa_fixa();

-- Inclui ou altera. repetir = cria a despesa que volta todo mês; proximas = muda também os próximos meses ainda não pagos.
create function public.salvar_despesa(dados jsonb, alvo uuid default null, repetir boolean default false, proximas boolean default false)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare d public.despesas; antiga public.despesas; novo uuid; fixa uuid; novo_dia int;
begin
  if not public.usuario_ativo() then raise exception 'acesso negado' using errcode = '42501'; end if;
  d := jsonb_populate_record(null::public.despesas, dados);
  if alvo is null then
    if repetir then
      insert into public.despesas_fixas (descricao, categoria_id, polo_id, valor, dia, gerado_ate)
      values (d.descricao, d.categoria_id, d.polo_id, d.valor, extract(day from d.vencimento)::int, date_trunc('month', d.vencimento)::date)
      returning id into fixa;
    end if;
    insert into public.despesas (fixa_id, descricao, categoria_id, polo_id, valor, valor_previsto, vencimento, pago_em, observacao, comprovante_path)
    values (fixa, d.descricao, d.categoria_id, d.polo_id, d.valor, d.valor, d.vencimento, d.pago_em, d.observacao, d.comprovante_path)
    returning id into novo;
    return novo;
  end if;

  select * into antiga from public.despesas where id = alvo;
  if not found then raise exception 'despesa não encontrada' using errcode = 'P0002'; end if;
  update public.despesas set descricao = d.descricao, categoria_id = d.categoria_id, polo_id = d.polo_id, valor = d.valor,
    vencimento = d.vencimento, pago_em = d.pago_em, observacao = d.observacao, comprovante_path = d.comprovante_path
  where id = alvo;
  if proximas and antiga.fixa_id is not null then
    -- Mesmo dia: mantém o da regra (31 continua 31 mesmo editando fevereiro, dia 28).
    select case when d.vencimento = antiga.vencimento then f.dia else extract(day from d.vencimento)::int end
      into novo_dia from public.despesas_fixas f where f.id = antiga.fixa_id;
    update public.despesas_fixas set descricao = d.descricao, categoria_id = d.categoria_id, polo_id = d.polo_id, valor = d.valor,
      dia = novo_dia where id = antiga.fixa_id;
    update public.despesas x set descricao = d.descricao, categoria_id = d.categoria_id, polo_id = d.polo_id, valor = d.valor,
      valor_previsto = d.valor, vencimento = public.dia_no_mes(x.vencimento, novo_dia)
    where x.fixa_id = antiga.fixa_id and x.id <> alvo and x.pago_em is null and x.vencimento > antiga.vencimento;
  end if;
  return alvo;
end $$;

-- proximas = para de repetir e apaga também os próximos meses ainda não pagos.
create function public.excluir_despesa(alvo uuid, proximas boolean default false)
returns void language plpgsql security invoker set search_path = '' as $$
declare antiga public.despesas;
begin
  if not public.usuario_ativo() then raise exception 'acesso negado' using errcode = '42501'; end if;
  select * into antiga from public.despesas where id = alvo;
  if not found then return; end if;
  if proximas and antiga.fixa_id is not null then
    update public.despesas_fixas set ativa = false where id = antiga.fixa_id;
    delete from public.despesas x where x.fixa_id = antiga.fixa_id and x.pago_em is null and x.vencimento > antiga.vencimento;
  end if;
  delete from public.despesas where id = alvo;
end $$;
revoke execute on function public.salvar_despesa(jsonb, uuid, boolean, boolean) from public, anon;
revoke execute on function public.excluir_despesa(uuid, boolean) from public, anon;
grant execute on function public.salvar_despesa(jsonb, uuid, boolean, boolean) to authenticated;
grant execute on function public.excluir_despesa(uuid, boolean) to authenticated;

-- ===== Recebimentos =====
-- Porcentagem que fica com o banco no cartão, por número de parcelas (o valor é adiantado). Nulo = ainda não informada.
create table public.taxas_cartao (
  forma public.forma_pagamento not null check (forma in ('debito', 'credito')),
  parcelas int not null check (parcelas between 1 and 12),
  taxa numeric(5,2) check (taxa >= 0 and taxa < 100),
  primary key (forma, parcelas),
  check (forma = 'credito' or parcelas = 1)
);
insert into public.taxas_cartao (forma, parcelas) select 'credito', n from generate_series(1, 12) n;
insert into public.taxas_cartao (forma, parcelas) values ('debito', 1);

-- Boleto: uma linha por parcela. Pix, dinheiro e cartão: uma linha já paga (cartão com a taxa do dia).
create table public.parcelas (
  id uuid primary key default gen_random_uuid(),
  pagamento_id uuid not null references public.pagamentos(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  numero int not null check (numero >= 1),
  valor numeric(10,2) not null check (valor > 0),
  vencimento date,
  pago_em date,
  -- Boleto que já estava vencido quando entrou no sistema: ninguém confirmou ainda se foi pago.
  conferir boolean not null default false,
  taxa numeric(5,2) check (taxa >= 0 and taxa < 100),
  valor_liquido numeric(10,2) generated always as (round(valor * (1 - coalesce(taxa, 0) / 100), 2)) stored,
  unique (pagamento_id, numero)
);
create index parcelas_aluno on public.parcelas (aluno_id);
create index parcelas_vencimento on public.parcelas (vencimento) where pago_em is null;
create index parcelas_pago_em on public.parcelas (pago_em);

-- Monta (ou refaz) as parcelas de um pagamento. Parcela de boleto já paga fica; o que falta é redividido nas outras.
create function public.montar_parcelas(p public.pagamentos) returns void
language plpgsql security definer set search_path = '' as $$
declare
  hoje date := public.hoje_br();
  quando date; resto numeric; numeros int[]; k int; cada numeric; i int; venc date;
begin
  if p.forma <> 'boleto' then
    select max(x.pago_em) into quando from public.parcelas x where x.pagamento_id = p.id;
    delete from public.parcelas where pagamento_id = p.id;
    if p.valor <= 0 then return; end if;
    if quando is null then
      -- Data do contrato mais novo do aluno (cadastros antigos entraram no sistema depois).
      select least(max(m.data_inicio), hoje) into quando from public.matriculas m where m.aluno_id = p.aluno_id;
      quando := coalesce(quando, hoje);
    end if;
    insert into public.parcelas (pagamento_id, aluno_id, numero, valor, vencimento, pago_em, taxa)
    values (p.id, p.aluno_id, 1, p.valor, quando, quando,
      (select t.taxa from public.taxas_cartao t where t.forma = p.forma and t.parcelas = p.parcelas));
    return;
  end if;

  delete from public.parcelas where pagamento_id = p.id and pago_em is null;
  select p.valor - coalesce(sum(x.valor), 0) into resto from public.parcelas x where x.pagamento_id = p.id;
  if resto <= 0 then return; end if;
  select array_agg(n order by n) into numeros from generate_series(1, p.parcelas) n
  where not exists (select 1 from public.parcelas x where x.pagamento_id = p.id and x.numero = n);
  if numeros is null then
    select array[max(x.numero) + 1] into numeros from public.parcelas x where x.pagamento_id = p.id;
  end if;
  k := array_length(numeros, 1);
  cada := trunc(resto / k, 2);
  for i in 1..k loop
    venc := (p.primeiro_vencimento + make_interval(months => numeros[i] - 1))::date;
    insert into public.parcelas (pagamento_id, aluno_id, numero, valor, vencimento, conferir)
    select p.id, p.aluno_id, numeros[i], v, venc, coalesce(venc < hoje, false)
    from (select case when i = k then resto - cada * (k - 1) else cada end as v) s where v > 0;
  end loop;
end $$;

create function public.ao_mudar_pagamento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.forma <> new.forma then
    delete from public.parcelas where pagamento_id = new.id;
  end if;
  perform public.montar_parcelas(new);
  return null;
end $$;
revoke execute on function public.montar_parcelas(public.pagamentos) from public, anon, authenticated;
revoke execute on function public.ao_mudar_pagamento() from public, anon, authenticated;
create trigger parcelas_ao_incluir after insert on public.pagamentos
  for each row execute function public.ao_mudar_pagamento();
create trigger parcelas_ao_alterar after update on public.pagamentos
  for each row when (old.forma <> new.forma or old.valor <> new.valor or old.parcelas <> new.parcelas
    or old.primeiro_vencimento is distinct from new.primeiro_vencimento)
  execute function public.ao_mudar_pagamento();

-- Pagamentos que já existiam.
do $$ declare p public.pagamentos; begin
  for p in select * from public.pagamentos loop perform public.montar_parcelas(p); end loop;
end $$;

-- em nulo = no próprio vencimento (nunca depois de hoje).
create function public.marcar_parcelas_pagas(ids uuid[], em date default null) returns int
language plpgsql security invoker set search_path = '' as $$
declare n int; hoje date := public.hoje_br();
begin
  if not public.usuario_ativo() then raise exception 'acesso negado' using errcode = '42501'; end if;
  if em > hoje then raise exception 'data futura' using errcode = '23514'; end if;
  update public.parcelas set pago_em = coalesce(em, least(vencimento, hoje), hoje), conferir = false
  where id = any(ids) and pago_em is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.marcar_parcelas_pagas(uuid[], date) from public, anon;
grant execute on function public.marcar_parcelas_pagas(uuid[], date) to authenticated;

-- Taxa nova vale daqui para a frente; nos recebimentos antigos, só preenche os que estavam sem taxa.
create function public.salvar_taxas_cartao(taxas jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare t public.taxas_cartao;
begin
  if not public.usuario_ativo() then raise exception 'acesso negado' using errcode = '42501'; end if;
  for t in select * from jsonb_populate_recordset(null::public.taxas_cartao, taxas) loop
    update public.taxas_cartao x set taxa = t.taxa where x.forma = t.forma and x.parcelas = t.parcelas;
    if t.taxa is not null then
      update public.parcelas x set taxa = t.taxa from public.pagamentos p
      where p.id = x.pagamento_id and p.forma = t.forma and p.parcelas = t.parcelas and x.taxa is null;
    end if;
  end loop;
end $$;
revoke execute on function public.salvar_taxas_cartao(jsonb) from public, anon;
grant execute on function public.salvar_taxas_cartao(jsonb) to authenticated;

create view public.parcelas_lista with (security_invoker = true) as
select x.id, x.aluno_id, x.numero, x.valor, x.valor_liquido, x.taxa, x.vencimento, x.pago_em,
  p.forma, p.parcelas as total, a.nome, a.matricula_numero, a.telefone,
  case
    when x.pago_em is not null then 'paga'
    when not exists (select 1 from public.matriculas m where m.aluno_id = x.aluno_id and m.status <> 'cancelado') then 'cancelada'
    when x.conferir then 'conferir'
    when x.vencimento is null then 'sem_data'
    when x.vencimento < public.hoje_br() then 'atrasada'
    else 'aberta' end as situacao
from public.parcelas x
join public.pagamentos p on p.id = x.pagamento_id
join public.alunos a on a.id = x.aluno_id;

create function public.resumo_financeiro(mes date) returns jsonb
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
    'despesas_abertas', (select coalesce(sum(valor), 0) from venc where pago_em is null),
    'despesas_vencidas_n', (select count(*) from public.despesas where pago_em is null and vencimento < public.hoje_br()),
    'categorias', (select coalesce(jsonb_agg(jsonb_build_object('nome', c.nome, 'previsto', c.previsto, 'pago', c.pago) order by greatest(c.previsto, c.pago) desc, c.nome), '[]')
      from (select k.nome,
          (select coalesce(sum(v.valor_previsto), 0) from venc v where v.categoria_id = k.id) previsto,
          (select coalesce(sum(g.valor), 0) from dpag g where g.categoria_id = k.id) pago
        from public.categorias_despesa k) c where c.previsto > 0 or c.pago > 0));
$$;
revoke execute on function public.resumo_financeiro(date) from public, anon;
grant execute on function public.resumo_financeiro(date) to authenticated;

-- ===== Permissões =====
alter table public.categorias_despesa enable row level security;
alter table public.despesas_fixas enable row level security;
alter table public.despesas enable row level security;
alter table public.taxas_cartao enable row level security;
alter table public.parcelas enable row level security;
revoke all on public.categorias_despesa, public.despesas_fixas, public.despesas, public.taxas_cartao, public.parcelas, public.parcelas_lista from anon, authenticated;
grant select, insert, update, delete on public.categorias_despesa, public.despesas to authenticated;
grant select, insert, update on public.despesas_fixas to authenticated;
grant select, update on public.taxas_cartao to authenticated;
grant select, update (pago_em, conferir, taxa) on public.parcelas to authenticated;
grant select on public.parcelas_lista to authenticated;
-- Servidor: backup e resumo das 9h (contas a pagar).
grant select on public.categorias_despesa, public.despesas_fixas, public.despesas, public.taxas_cartao, public.parcelas to service_role;

create policy equipe on public.categorias_despesa for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on public.despesas_fixas for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on public.despesas for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on public.taxas_cartao for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on public.parcelas for all to authenticated using (usuario_ativo()) with check (usuario_ativo());

create trigger despesas_atualizado before update on public.despesas for each row execute function public.tocar_atualizado_em();
create trigger ativ_categorias_despesa after insert or update or delete on public.categorias_despesa for each row execute function public.registrar_atividade();
create trigger ativ_despesas_fixas after insert or update or delete on public.despesas_fixas for each row execute function public.registrar_atividade();
create trigger ativ_despesas after insert or update or delete on public.despesas for each row execute function public.registrar_atividade();
create trigger ativ_taxas_cartao after update on public.taxas_cartao for each row execute function public.registrar_atividade();
-- Criação e exclusão de parcela já ficam no registro do pagamento; aqui interessa quem deu baixa.
create trigger ativ_parcelas after update on public.parcelas for each row execute function public.registrar_atividade();

-- Comprovantes de despesas: bucket privado, só a equipe ativa.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 5242880, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy comprovantes_ler on storage.objects for select to authenticated using (bucket_id = 'comprovantes' and public.usuario_ativo());
create policy comprovantes_enviar on storage.objects for insert to authenticated with check (bucket_id = 'comprovantes' and public.usuario_ativo());
create policy comprovantes_apagar on storage.objects for delete to authenticated using (bucket_id = 'comprovantes' and public.usuario_ativo());

-- Todo dia 1º, 3h de Brasília.
select cron.schedule('despesas-fixas', '0 6 1 * *', 'select public.gerar_despesas_fixas()');
