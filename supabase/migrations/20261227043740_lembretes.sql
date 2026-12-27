-- Lembretes livres ("cobrar o histórico sexta"), com ou sem aluno. Aparecem no sino da equipe no dia marcado;
-- "Feito" grava quem e quando. Apagar: só quem criou e só enquanto não foi feito.
create table public.lembretes (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(btrim(texto)) between 1 and 300),
  data date not null,
  aluno_id uuid references public.alunos(id) on delete cascade,
  criado_por uuid not null default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  feito_em timestamptz,
  feito_por uuid references public.perfis(id),
  check ((feito_em is null) = (feito_por is null))
);
create index lembretes_aluno on public.lembretes (aluno_id);
create index lembretes_abertos on public.lembretes (data) where feito_em is null;

alter table public.lembretes enable row level security;
revoke all on public.lembretes from anon, authenticated;
grant select, insert, delete on public.lembretes to authenticated;
grant update (feito_em, feito_por) on public.lembretes to authenticated;

create policy ler on public.lembretes for select to authenticated using (usuario_ativo());
create policy criar on public.lembretes for insert to authenticated
  with check (usuario_ativo() and criado_por = auth.uid() and feito_em is null and feito_por is null);
create policy concluir on public.lembretes for update to authenticated
  using (usuario_ativo() and feito_em is null)
  with check (usuario_ativo() and feito_por = auth.uid());
create policy apagar on public.lembretes for delete to authenticated
  using (usuario_ativo() and criado_por = auth.uid() and feito_em is null);

create trigger ativ_lembretes after insert or update or delete on public.lembretes
  for each row execute function public.registrar_atividade();
