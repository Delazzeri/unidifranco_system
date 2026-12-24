-- Perfil do usuário: cada um altera o próprio nome e a própria foto (nunca o campo ativo).
alter table perfis add column foto_path text;
alter table perfis add constraint perfis_nome_tamanho check (char_length(nome) between 2 and 120) not valid;

grant update (nome, foto_path) on perfis to authenticated;
create policy editar_proprio on perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Fotos de perfil: bucket privado, uma pasta por usuário; a equipe ativa vê as fotos (URL assinada).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy avatares_ler on storage.objects for select to authenticated
  using (bucket_id = 'avatares' and public.usuario_ativo());
create policy avatares_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text and public.usuario_ativo());
create policy avatares_trocar on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatares_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
