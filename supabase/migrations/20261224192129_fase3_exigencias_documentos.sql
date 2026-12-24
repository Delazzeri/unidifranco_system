-- Documentos exigidos por curso. Cada exigência vale para todos os cursos ou para cursos escolhidos,
-- e é cumprida por qualquer um dos documentos aceitos (ex.: "Documento com CPF" = CPF, RG ou CNH).
create table exigencias (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (char_length(nome) between 2 and 120),
  todos_cursos boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table exigencia_cursos (
  id uuid primary key default gen_random_uuid(),
  exigencia_id uuid not null references exigencias(id) on delete cascade,
  curso_id uuid not null references cursos(id),
  unique (exigencia_id, curso_id)
);

create table exigencia_documentos (
  id uuid primary key default gen_random_uuid(),
  exigencia_id uuid not null references exigencias(id) on delete cascade,
  tipo_id uuid not null references tipos_documento(id),
  unique (exigencia_id, tipo_id)
);

create index on exigencia_cursos (curso_id);
create index on exigencia_documentos (tipo_id);

alter table exigencias enable row level security;
alter table exigencia_cursos enable row level security;
alter table exigencia_documentos enable row level security;

revoke all on exigencias, exigencia_cursos, exigencia_documentos from anon, authenticated;
grant select, insert, update on exigencias to authenticated;
grant select, insert, delete on exigencia_cursos, exigencia_documentos to authenticated;

create policy equipe on exigencias for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on exigencia_cursos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on exigencia_documentos for all to authenticated using (usuario_ativo()) with check (usuario_ativo());

create trigger ativ_exigencias after insert or update or delete on exigencias
  for each row execute function registrar_atividade();
create trigger ativ_exigencia_cursos after insert or update or delete on exigencia_cursos
  for each row execute function registrar_atividade();
create trigger ativ_exigencia_documentos after insert or update or delete on exigencia_documentos
  for each row execute function registrar_atividade();

-- tipos_documento.obrigatorio fica obsoleto: obrigatoriedade agora vem das exigências.
insert into exigencias (nome, todos_cursos)
select t.nome, true from tipos_documento t where t.obrigatorio and t.curso_id is null
on conflict (nome) do nothing;
insert into exigencia_documentos (exigencia_id, tipo_id)
select e.id, t.id from tipos_documento t join exigencias e on e.nome = t.nome
where t.obrigatorio and t.curso_id is null;
comment on column tipos_documento.obrigatorio is 'Obsoleto desde fase3_exigencias_documentos; use exigencias.';

-- Exemplos dados pelo usuário em 24/12/2026.
insert into exigencias (nome, todos_cursos) values
  ('Documento com CPF', true),
  ('Comprovante do ensino fundamental', false)
on conflict (nome) do nothing;
insert into exigencia_documentos (exigencia_id, tipo_id)
select e.id, t.id from exigencias e join tipos_documento t on t.curso_id is null and t.nome in ('CPF','RG','CNH')
where e.nome = 'Documento com CPF'
on conflict do nothing;
insert into exigencia_documentos (exigencia_id, tipo_id)
select e.id, t.id from exigencias e join tipos_documento t on t.curso_id is null
  and t.nome in ('Certificado de conclusão','Histórico escolar','Declaração de conclusão')
where e.nome = 'Comprovante do ensino fundamental'
on conflict do nothing;
insert into exigencia_cursos (exigencia_id, curso_id)
select e.id, c.id from exigencias e join cursos c on c.nome = 'Médio'
where e.nome = 'Comprovante do ensino fundamental'
on conflict do nothing;

-- Pendência = exigência ativa do curso da matrícula sem nenhum documento aceito entregue.
drop view pendencias;
create view pendencias with (security_invoker = true) as
select m.aluno_id, m.id as matricula_id, e.id as exigencia_id, e.nome as documento
from matriculas m
join exigencias e on e.ativo and (
  e.todos_cursos or exists (
    select 1 from exigencia_cursos ec where ec.exigencia_id = e.id and ec.curso_id = m.curso_id))
where m.status not in ('cancelado','trancado')
  and not exists (
    select 1 from documentos d
    join exigencia_documentos ed on ed.exigencia_id = e.id and ed.tipo_id = d.tipo_id
    where d.aluno_id = m.aluno_id
      and (d.matricula_id is null or d.matricula_id = m.id)
      and d.status <> 'pendente');
revoke all on pendencias from anon, authenticated;
grant select on pendencias to authenticated;
