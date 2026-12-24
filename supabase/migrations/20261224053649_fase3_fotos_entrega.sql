-- Fotos da entrega do certificado. O arquivo fica na pasta do aluno no Drive;
-- aqui só a referência. O aluno não tem foto de perfil (só iniciais).
create table fotos_entrega (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references alunos(id),
  matricula_id uuid,
  drive_file_id text not null unique,
  nome_arquivo text not null,
  enviado_em timestamptz not null default now(),
  foreign key (matricula_id, aluno_id) references matriculas(id, aluno_id)
);

create index on fotos_entrega (aluno_id);

alter table fotos_entrega enable row level security;
revoke all on fotos_entrega from anon, authenticated;
grant select, insert on fotos_entrega to authenticated;
create policy equipe on fotos_entrega for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());

create trigger hist_fotos_entrega after insert or update on fotos_entrega
  for each row execute function registrar_historico();
create trigger ativ_fotos_entrega after insert or update or delete on fotos_entrega
  for each row execute function registrar_atividade();
