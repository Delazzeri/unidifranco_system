-- Exclusão de aluno protegida por senha (decisão de 24/12/2026, para os testes
-- com alunos fictícios). A senha é conferida aqui no banco, contra um hash
-- guardado num schema sem acesso pela API. O registro de atividades continua
-- imutável e anota a exclusão; o historico do aluno é apagado junto.

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table privado.configuracao (
  chave text primary key,
  valor text not null
);
revoke all on privado.configuracao from public, anon, authenticated;

-- O historico só pode ser apagado dentro de excluir_aluno.
create or replace function bloquear_alteracao() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'historico' and tg_op = 'DELETE'
     and current_setting('app.exclusao_aluno', true) = old.aluno_id::text then
    return old;
  end if;
  raise exception 'registro imutável: % não pode ser alterado nem apagado', tg_table_name
    using errcode = '42501';
end $$;

-- Devolve o id da pasta no Drive (para o servidor mandar à lixeira).
create function excluir_aluno(aluno uuid, senha text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  hash text;
  pasta text;
begin
  if not public.usuario_ativo() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  select valor into hash from privado.configuracao where chave = 'senha_exclusao';
  if hash is null then
    raise exception 'senha de exclusão não definida' using errcode = 'P0002';
  end if;
  if senha is null or extensions.crypt(senha, hash) <> hash then
    raise exception 'senha incorreta' using errcode = '28P01';
  end if;

  select drive_folder_id into pasta from public.alunos where id = aluno;
  if not found then
    raise exception 'aluno não encontrado' using errcode = 'P0002';
  end if;

  perform set_config('app.exclusao_aluno', aluno::text, true);
  delete from public.fotos_entrega where aluno_id = aluno;
  delete from public.documentos where aluno_id = aluno;
  delete from public.matriculas where aluno_id = aluno;
  delete from public.historico where aluno_id = aluno;
  delete from public.alunos where id = aluno;
  perform set_config('app.exclusao_aluno', '', true);

  return pasta;
end $$;

revoke execute on function excluir_aluno(uuid, text) from public, anon;
grant execute on function excluir_aluno(uuid, text) to authenticated;

-- Registra no histórico de migrations (aplicada à mão pelo SQL Editor).
insert into supabase_migrations.schema_migrations (version, name)
values ('20261224055500', 'fase3_excluir_aluno')
on conflict do nothing;
