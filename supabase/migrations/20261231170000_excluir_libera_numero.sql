-- Ao excluir o último aluno cadastrado (ex.: um teste), o número dele fica livre para o próximo. Número do meio da lista não é
-- reaproveitado: ele já está em contrato, pasta do Drive e recibos.
create or replace function public.excluir_aluno(aluno uuid, senha text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  hash text;
  pasta text;
  erros int;
  ultimo bigint;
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

  -- Segura novos cadastros até o fim, para dois alunos nunca receberem o mesmo número.
  lock table public.alunos in share row exclusive mode;
  perform set_config('app.exclusao_aluno', aluno::text, true);
  delete from public.fotos_entrega where aluno_id = aluno;
  delete from public.documentos where aluno_id = aluno;
  delete from public.matriculas where aluno_id = aluno;
  delete from public.historico where aluno_id = aluno;
  delete from public.alunos where id = aluno;
  perform set_config('app.exclusao_aluno', '', true);

  -- O próximo cadastro continua do maior número em uso.
  select max(matricula_numero) into ultimo from public.alunos;
  perform setval(pg_get_serial_sequence('public.alunos', 'matricula_numero'), coalesce(ultimo, 1), ultimo is not null);

  return jsonb_build_object('ok', true, 'pasta', pasta);
end $$;
