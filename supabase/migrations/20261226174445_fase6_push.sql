-- Fase 6: Web Push. Aparelhos inscritos por usuário e registro dos envios (um resumo por usuário por dia).

create table public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 1 and 200),
  auth text not null check (length(auth) between 1 and 100),
  aparelho text check (length(aparelho) <= 120),
  criado_em timestamptz not null default now(),
  ultimo_envio_em timestamptz
);
create index on public.push_inscricoes (usuario_id);

alter table public.push_inscricoes enable row level security;
revoke all on public.push_inscricoes from anon, authenticated;
grant select, insert, delete on public.push_inscricoes to authenticated;
create policy proprias on public.push_inscricoes for all to authenticated
  using (usuario_id = (select auth.uid()) and (select public.usuario_ativo()))
  with check (usuario_id = (select auth.uid()) and (select public.usuario_ativo()));

create table public.push_envios (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  dia date not null,
  tipo text not null check (tipo in ('resumo', 'teste')),
  novos int,
  atrasados int,
  aparelhos int not null default 0,
  falhas int not null default 0,
  criado_em timestamptz not null default now()
);
-- Garante um resumo por usuário por dia, mesmo se o agendador chamar duas vezes.
create unique index push_envios_um_resumo_por_dia on public.push_envios (usuario_id, dia) where tipo = 'resumo';
create index on public.push_envios (usuario_id, criado_em desc);

alter table public.push_envios enable row level security;
revoke all on public.push_envios from anon, authenticated;
grant select on public.push_envios to authenticated;
create policy proprios on public.push_envios for select to authenticated
  using (usuario_id = (select auth.uid()) and (select public.usuario_ativo()));
-- Escrita só pelo servidor (chave secreta), na rota do resumo e no envio de teste.
