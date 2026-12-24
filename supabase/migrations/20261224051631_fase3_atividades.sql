-- Registro de atividades: quem fez o quê, em qualquer tabela do sistema.
-- Escrito só por trigger; ninguém do app altera ou apaga (nem o historico).
-- usuario_id sem chave estrangeira: o registro sobrevive à remoção do usuário.

create table atividades (
  id bigint generated always as identity primary key,
  usuario_id uuid,
  tabela text not null,
  acao text not null,
  registro_id text,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

create index on atividades (criado_em desc);
create index on atividades (usuario_id, criado_em desc);

create function registrar_atividade() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.atividades (usuario_id, tabela, acao, registro_id, antes, depois)
  values (
    auth.uid(), tg_table_name, tg_op,
    coalesce(to_jsonb(new)->>'id', to_jsonb(old)->>'id'),
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger ativ_perfis after insert or update or delete on perfis
  for each row execute function registrar_atividade();
create trigger ativ_cursos after insert or update or delete on cursos
  for each row execute function registrar_atividade();
create trigger ativ_polos after insert or update or delete on polos
  for each row execute function registrar_atividade();
create trigger ativ_instituicoes after insert or update or delete on instituicoes_certificadoras
  for each row execute function registrar_atividade();
create trigger ativ_vendedores after insert or update or delete on vendedores
  for each row execute function registrar_atividade();
create trigger ativ_tipos_documento after insert or update or delete on tipos_documento
  for each row execute function registrar_atividade();
create trigger ativ_alunos after insert or update or delete on alunos
  for each row execute function registrar_atividade();
create trigger ativ_matriculas after insert or update or delete on matriculas
  for each row execute function registrar_atividade();
create trigger ativ_documentos after insert or update or delete on documentos
  for each row execute function registrar_atividade();

-- Imutável: bloqueia alteração e exclusão, inclusive em massa (truncate).
create function bloquear_alteracao() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'registro imutável: % não pode ser alterado nem apagado', tg_table_name
    using errcode = '42501';
end $$;

create trigger imutavel before update or delete on atividades
  for each row execute function bloquear_alteracao();
create trigger imutavel_truncate before truncate on atividades
  for each statement execute function bloquear_alteracao();
create trigger imutavel before update or delete on historico
  for each row execute function bloquear_alteracao();
create trigger imutavel_truncate before truncate on historico
  for each statement execute function bloquear_alteracao();

alter table atividades enable row level security;
revoke all on atividades from anon, authenticated;
grant select on atividades to authenticated;
create policy ler on atividades for select to authenticated using (usuario_ativo());

revoke execute on function registrar_atividade() from public, anon, authenticated;
revoke execute on function bloquear_alteracao() from public, anon, authenticated;
