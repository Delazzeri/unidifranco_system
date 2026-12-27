-- Interessados: contatos de quem ainda não se matriculou. Não usam número de matrícula nem entram nos números
-- do Dashboard. "Matricular" abre o cadastro e, ao salvar, liga o interessado ao aluno (situação matriculou).
create table public.interessados (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 2 and 150),
  telefone text check (telefone ~ '^[0-9]{10,11}$'),
  curso_id uuid references public.cursos(id),
  origem_id uuid references public.origens(id),
  vendedor_id uuid references public.vendedores(id),
  observacao text check (char_length(observacao) <= 1000),
  retorno_em date,
  situacao text not null default 'novo' check (situacao in ('novo','conversa','matriculou','desistiu')),
  motivo text check (char_length(motivo) <= 200),
  aluno_id uuid references public.alunos(id) on delete set null,
  ex_aluno_id uuid references public.alunos(id) on delete set null,
  criado_por uuid default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index interessados_retorno on public.interessados (retorno_em) where situacao in ('novo','conversa');
create index interessados_aluno on public.interessados (aluno_id);
create index interessados_ex_aluno on public.interessados (ex_aluno_id);

alter table public.interessados enable row level security;
revoke all on public.interessados from anon, authenticated;
grant select, insert, update, delete on public.interessados to authenticated;
create policy equipe on public.interessados for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());

create trigger interessados_atualizado before update on public.interessados
  for each row execute function public.tocar_atualizado_em();
create trigger ativ_interessados after insert or update or delete on public.interessados
  for each row execute function public.registrar_atividade();

-- Ex-alunos: "Contatado" esconde o aluno da lista por 90 dias. Só inclusão; some junto com o aluno.
create table public.ex_alunos_contatos (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  contatado_por uuid not null default auth.uid() references public.perfis(id),
  contatado_em timestamptz not null default now()
);
create index ex_alunos_contatos_aluno on public.ex_alunos_contatos (aluno_id, contatado_em desc);

alter table public.ex_alunos_contatos enable row level security;
revoke all on public.ex_alunos_contatos from anon, authenticated;
grant select, insert on public.ex_alunos_contatos to authenticated;
create policy ler on public.ex_alunos_contatos for select to authenticated using (usuario_ativo());
create policy criar on public.ex_alunos_contatos for insert to authenticated
  with check (usuario_ativo() and contatado_por = auth.uid());

create trigger ativ_ex_alunos_contatos after insert or update or delete on public.ex_alunos_contatos
  for each row execute function public.registrar_atividade();

-- Indicações: aluno que indicou, escolhido na lista (cadastros antigos seguem com o texto em origem_indicacao).
alter table public.alunos
  add column indicado_por_id uuid references public.alunos(id) on delete set null,
  add constraint alunos_indicado_por_outro check (indicado_por_id is null or indicado_por_id <> id);
create index alunos_indicado_por on public.alunos (indicado_por_id);
