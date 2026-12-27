-- Segurança (27/12/2026): registro de acessos, limite de tentativas na senha de exclusão e permissão de gatilho.

-- 1. Acessos à conta (login por senha ou Google). Gravado só pelo servidor; cada um lê só os seus.
create table public.acessos (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now(),
  metodo text not null check (metodo in ('senha', 'google')),
  aparelho text check (char_length(aparelho) <= 120),
  local text check (char_length(local) <= 120),
  ip text check (char_length(ip) <= 64)
);
create index on public.acessos (usuario_id, criado_em desc);
alter table public.acessos enable row level security;
revoke all on public.acessos from anon, authenticated;
grant select on public.acessos to authenticated;
create policy proprios on public.acessos for select to authenticated using (usuario_id = (select auth.uid()));

-- Push de novo aluno e de novo acesso também ficam no registro de envios.
alter table public.push_envios drop constraint push_envios_tipo_check;
alter table public.push_envios add constraint push_envios_tipo_check
  check (tipo in ('resumo', 'teste', 'novo_aluno', 'acesso'));

-- 2. Função de gatilho não deve ser executável pela API (regra do projeto).
revoke execute on function public.tocar_atualizado_em() from public, anon, authenticated;

-- 3. Senha de exclusão: no máximo 5 erros em 15 minutos por usuário. O erro é anotado e a função
-- devolve o resultado em vez de lançar exceção (a exceção desfaria a anotação).
create table privado.tentativas_exclusao (
  id bigint generated always as identity primary key,
  usuario_id uuid not null,
  criado_em timestamptz not null default now()
);
create index on privado.tentativas_exclusao (usuario_id, criado_em desc);
alter table privado.tentativas_exclusao enable row level security;
revoke all on privado.tentativas_exclusao from public, anon, authenticated;

drop function public.excluir_aluno(uuid, text);
create function public.excluir_aluno(aluno uuid, senha text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  hash text;
  pasta text;
  erros int;
begin
  if not public.usuario_ativo() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  select count(*) into erros from privado.tentativas_exclusao
  where usuario_id = auth.uid() and criado_em > now() - interval '15 minutes';
  if erros >= 5 then
    return jsonb_build_object('ok', false, 'erro', 'bloqueado');
  end if;

  select valor into hash from privado.configuracao where chave = 'senha_exclusao';
  if hash is null then
    raise exception 'senha de exclusão não definida' using errcode = 'P0002';
  end if;
  if senha is null or extensions.crypt(senha, hash) <> hash then
    insert into privado.tentativas_exclusao (usuario_id) values (auth.uid());
    delete from privado.tentativas_exclusao where criado_em < now() - interval '1 day';
    return jsonb_build_object('ok', false, 'erro', 'senha', 'restantes', greatest(0, 4 - erros));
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

  return jsonb_build_object('ok', true, 'pasta', pasta);
end $$;
revoke execute on function public.excluir_aluno(uuid, text) from public, anon;
grant execute on function public.excluir_aluno(uuid, text) to authenticated;
