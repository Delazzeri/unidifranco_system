-- Acesso às plataformas (das instituições, redes, ferramentas): nome, link, foto, e-mail, senha cifrada no servidor
-- (AES-256-GCM, mesma chave da senha do aluno), dois fatores e observação. Toda a equipe ativa vê e altera.
create table public.plataformas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  link text check (link is null or (char_length(link) <= 500 and link ~* '^https?://')),
  email text check (email is null or char_length(email) <= 200),
  senha_cifrada text check (senha_cifrada is null or senha_cifrada like 'v1:%'),
  dois_fatores boolean not null default false,
  observacao text check (observacao is null or char_length(observacao) <= 2000),
  foto_path text,
  criado_por uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.plataformas enable row level security;
revoke all on public.plataformas from anon, authenticated;
grant select, insert, update, delete on public.plataformas to authenticated;
grant select on public.plataformas to service_role;

create policy equipe on public.plataformas for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());

create trigger plataformas_atualizado before update on public.plataformas
  for each row execute function public.tocar_atualizado_em();
create trigger ativ_plataformas after insert or update or delete on public.plataformas
  for each row execute function public.registrar_atividade();

-- Fotos (logo ou print) das plataformas: bucket privado, uma pasta por plataforma; equipe ativa vê e troca.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plataformas', 'plataformas', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy plataformas_ler on storage.objects for select to authenticated
  using (bucket_id = 'plataformas' and public.usuario_ativo());
create policy plataformas_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'plataformas' and public.usuario_ativo());
create policy plataformas_trocar on storage.objects for update to authenticated
  using (bucket_id = 'plataformas' and public.usuario_ativo())
  with check (bucket_id = 'plataformas' and public.usuario_ativo());
create policy plataformas_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'plataformas' and public.usuario_ativo());
