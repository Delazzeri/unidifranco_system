-- Notificações do sino (dentro do sistema; não é o Web Push da fase 6).
-- Cada usuário escolhe os tipos que recebe. Sem linha = recebe (padrão do tipo, definido no código).
create table public.notificacao_preferencias (
  usuario_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  tipo text not null check (char_length(tipo) between 1 and 40),
  ativo boolean not null,
  primary key (usuario_id, tipo)
);
alter table public.notificacao_preferencias enable row level security;
revoke all on public.notificacao_preferencias from anon, authenticated;
grant select, insert, update, delete on public.notificacao_preferencias to authenticated;
create policy proprio on public.notificacao_preferencias for all to authenticated
  using (usuario_id = (select auth.uid()) and public.usuario_ativo())
  with check (usuario_id = (select auth.uid()) and public.usuario_ativo());

-- Registro das tarefas feitas pelo sino (ex.: parabéns enviado). Só inclusão: ninguém altera ou apaga;
-- some apenas junto com o aluno (excluir_aluno), pelo cascade.
create table public.tarefas_feitas (
  id uuid primary key default gen_random_uuid(),
  chave text not null unique check (char_length(chave) <= 120),
  tipo text not null check (char_length(tipo) between 1 and 40),
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  matricula_id uuid references public.matriculas(id) on delete cascade,
  titulo text not null check (char_length(titulo) <= 200),
  detalhe text check (char_length(detalhe) <= 500),
  whatsapp boolean not null default false,
  usuario_id uuid not null default auth.uid() references public.perfis(id),
  feito_em timestamptz not null default now()
);
create index on public.tarefas_feitas (feito_em desc);
create index on public.tarefas_feitas (aluno_id);
alter table public.tarefas_feitas enable row level security;
revoke all on public.tarefas_feitas from anon, authenticated;
grant select, insert on public.tarefas_feitas to authenticated;
create policy ler on public.tarefas_feitas for select to authenticated using (public.usuario_ativo());
create policy registrar on public.tarefas_feitas for insert to authenticated
  with check (public.usuario_ativo() and usuario_id = (select auth.uid()));
create trigger ativ_tarefas_feitas after insert on public.tarefas_feitas
  for each row execute function public.registrar_atividade();
