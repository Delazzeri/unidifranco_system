-- Migration inicial (Fase 1). SQL copiado literalmente do CLAUDE.md.

create type matricula_status as enum ('matriculado','em_curso','concluido','certificado_retirado','trancado','cancelado');
create type documento_status as enum ('pendente','enviado','conferido');
create type pasta_status as enum ('pendente','criada','erro');

create table perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  ativo boolean not null default false,
  criado_em timestamptz not null default now()
);

create table cursos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  modalidade text not null,
  duracao_meses int check (duracao_meses > 0),
  ativo boolean not null default true
);

create table alunos (
  id uuid primary key default gen_random_uuid(),
  matricula_numero bigint generated always as identity unique,
  nome text not null,
  cpf text not null unique check (cpf ~ '^[0-9]{11}$'),
  nascimento date not null,
  genero text,
  telefone text,
  email text,
  cidade text,
  bairro text,
  escolaridade text,
  como_conheceu text,
  consentimento_marketing_em timestamptz,
  foto_drive_id text,
  drive_folder_id text unique,
  pasta_status pasta_status not null default 'pendente',
  extras jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table matriculas (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references alunos(id),
  curso_id uuid not null references cursos(id),
  status matricula_status not null default 'matriculado',
  data_inicio date not null default current_date,
  data_conclusao date,
  data_retirada_certificado date,
  unique (id, aluno_id),
  check (data_conclusao is null or data_conclusao >= data_inicio),
  check (data_retirada_certificado is null or
         (data_conclusao is not null and data_retirada_certificado >= data_conclusao)),
  check (status not in ('concluido','certificado_retirado') or data_conclusao is not null),
  check ((status = 'certificado_retirado') = (data_retirada_certificado is not null))
);

-- curso_id nulo = documento exigido em todos os cursos
create table tipos_documento (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  curso_id uuid references cursos(id),
  obrigatorio boolean not null default true,
  unique nulls not distinct (nome, curso_id)
);

create table documentos (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references alunos(id),
  matricula_id uuid,
  tipo_id uuid not null references tipos_documento(id),
  status documento_status not null default 'pendente',
  drive_file_id text,
  enviado_em timestamptz,
  foreign key (matricula_id, aluno_id) references matriculas(id, aluno_id),
  check (status = 'pendente' or drive_file_id is not null)
);

create table historico (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references alunos(id),
  usuario_id uuid,
  tabela text not null,
  acao text not null,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

create index on matriculas (aluno_id);
create index on documentos (aluno_id);
create index on historico (aluno_id, criado_em desc);

create function usuario_ativo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create function criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome) values (new.id, coalesce(new.email, 'sem nome'));
  return new;
end $$;
create trigger ao_criar_usuario after insert on auth.users
  for each row execute function criar_perfil();

create function tocar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin new.atualizado_em = now(); return new; end $$;
create trigger alunos_atualizado before update on alunos
  for each row execute function tocar_atualizado_em();

create function registrar_historico() returns trigger
language plpgsql security definer set search_path = '' as $$
declare linha jsonb := to_jsonb(new);
begin
  insert into public.historico (aluno_id, usuario_id, tabela, acao, antes, depois)
  values (
    coalesce(linha->>'aluno_id', linha->>'id')::uuid,
    auth.uid(), tg_table_name, tg_op,
    case when tg_op = 'UPDATE' then to_jsonb(old) end, linha
  );
  return new;
end $$;
create trigger hist_alunos after insert or update on alunos
  for each row execute function registrar_historico();
create trigger hist_matriculas after insert or update on matriculas
  for each row execute function registrar_historico();
create trigger hist_documentos after insert or update on documentos
  for each row execute function registrar_historico();

create view pendencias with (security_invoker = true) as
select m.aluno_id, m.id as matricula_id, t.id as tipo_id, t.nome as documento
from matriculas m
join tipos_documento t on t.obrigatorio and (t.curso_id is null or t.curso_id = m.curso_id)
where m.status not in ('cancelado','trancado')
  and not exists (
    select 1 from documentos d
    where d.aluno_id = m.aluno_id and d.tipo_id = t.id
      and (d.matricula_id is null or d.matricula_id = m.id)
      and d.status <> 'pendente'
  );

alter table perfis enable row level security;
alter table cursos enable row level security;
alter table alunos enable row level security;
alter table matriculas enable row level security;
alter table tipos_documento enable row level security;
alter table documentos enable row level security;
alter table historico enable row level security;

revoke all on perfis, cursos, alunos, matriculas, tipos_documento, documentos, historico, pendencias from anon, authenticated;
grant select on perfis, historico, pendencias to authenticated;
grant select, insert, update on cursos, alunos, matriculas, tipos_documento, documentos to authenticated;

create policy ler on perfis for select to authenticated using (id = auth.uid() or usuario_ativo());
create policy ler on historico for select to authenticated using (usuario_ativo());
create policy equipe on cursos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on alunos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on matriculas for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on tipos_documento for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on documentos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
