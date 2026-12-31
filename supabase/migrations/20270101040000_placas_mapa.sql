-- Mapa das placas da escola (Porto Alegre, Cachoeirinha e região): onde cada uma está. Toda a equipe ativa vê e altera.
-- origem_id liga a placa à opção dela em "Como conheceu" (tópico Placas): o número do pino são os alunos que vieram por ela.
create table public.placas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  endereco text check (endereco is null or char_length(endereco) <= 300),
  cidade text not null check (char_length(btrim(cidade)) between 1 and 80),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  -- Uma opção só pode estar em uma placa, senão os mesmos alunos contariam duas vezes.
  origem_id uuid unique references public.origens(id) on delete set null,
  observacao text check (observacao is null or char_length(observacao) <= 1000),
  criado_por uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.placas enable row level security;
revoke all on public.placas from anon, authenticated;
grant select, insert, update, delete on public.placas to authenticated;
-- Backup semanal.
grant select on public.placas to service_role;

create policy equipe on public.placas for all to authenticated
  using (public.usuario_ativo()) with check (public.usuario_ativo());

-- Alunos por opção de "Como conheceu", com a mesma regra do Dashboard (ao menos uma matrícula não cancelada).
create view public.alunos_por_opcao with (security_invoker = true) as
select a.origem_detalhe_id as origem_id, count(*)::int as alunos
from public.alunos a
where a.origem_detalhe_id is not null
  and exists (select 1 from public.matriculas m where m.aluno_id = a.id and m.status <> 'cancelado')
group by a.origem_detalhe_id;
revoke all on public.alunos_por_opcao from anon, authenticated;
grant select on public.alunos_por_opcao to authenticated;

create trigger placas_atualizado before update on public.placas
  for each row execute function public.tocar_atualizado_em();
create trigger ativ_placas after insert or update or delete on public.placas
  for each row execute function public.registrar_atividade();
