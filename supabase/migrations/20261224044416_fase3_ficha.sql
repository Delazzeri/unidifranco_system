-- Fase 3: campos da ficha (a partir do formulário "Checklist alunos").
-- Só acrescenta estrutura; nenhuma regra existente é alterada.
-- Campos ficam anuláveis no banco (importação de alunos antigos na fase 6);
-- a obrigatoriedade do formulário é aplicada na tela.

create type forma_pagamento as enum ('credito','debito','pix','boleto');
create type modalidade_prova as enum ('online','presencial');

-- Listas editáveis pela equipe
create table instituicoes_certificadoras (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ativo boolean not null default true
);

create table polos (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ativo boolean not null default true
);

-- Aluno
alter table alunos
  add column uf text check (uf ~ '^[A-Z]{2}$'),
  add column cidade_ibge integer,
  add column interesse_outro_curso text;

-- Matrícula (curso contratado). data_inicio = assinatura do contrato.
alter table matriculas
  add column polo_id uuid references polos(id),
  add column instituicao_id uuid references instituicoes_certificadoras(id),
  add column vendedor text,
  add column nivelamento boolean not null default false,
  add column provas modalidade_prova,
  add column prazo_min_conclusao date,
  add column prazo_max_conclusao date,
  add column liberacao_login date,
  add column periodo_plataforma_meses int check (periodo_plataforma_meses > 0),
  add column preco numeric(10,2) check (preco >= 0),
  add column forma_pagamento forma_pagamento,
  add column boleto_condicoes text,
  add column boleto_primeira_parcela date,
  add column boleto_ultima_parcela date,
  add column boleto_cobranca text,
  add column certificado_solicitado_em date,
  add column certificado_chegou_em date,
  add check (prazo_max_conclusao is null or prazo_min_conclusao is null
             or prazo_max_conclusao >= prazo_min_conclusao),
  add check (boleto_ultima_parcela is null or boleto_primeira_parcela is null
             or boleto_ultima_parcela >= boleto_primeira_parcela),
  add check (certificado_chegou_em is null or certificado_solicitado_em is null
             or certificado_chegou_em >= certificado_solicitado_em);

create index on matriculas (curso_id);
create index on matriculas (polo_id);
create index on matriculas (instituicao_id);

-- Segurança: mesmo padrão da migration inicial
alter table instituicoes_certificadoras enable row level security;
alter table polos enable row level security;

revoke all on instituicoes_certificadoras, polos from anon, authenticated;
grant select, insert, update on instituicoes_certificadoras, polos to authenticated;

create policy equipe on instituicoes_certificadoras for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());
create policy equipe on polos for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());

-- Cadastros iniciais (dados da escola, não de alunos)
insert into cursos (nome, modalidade) values
  ('Fundamental', 'EJA'),
  ('Médio e fundamental', 'EJA'),
  ('Médio', 'EJA'),
  ('Técnico', 'Técnico');

insert into polos (nome) values ('Cachoeirinha'), ('Zona Sul');

insert into instituicoes_certificadoras (nome) values ('LA Educação');

-- Obrigatoriedade ainda não definida: todos começam como não obrigatórios.
insert into tipos_documento (nome, obrigatorio) values
  ('CNH', false),
  ('RG', false),
  ('CPF', false),
  ('Certidão de nascimento', false),
  ('Certidão de casamento', false),
  ('Certidão de divórcio', false),
  ('Certificado de reservista', false),
  ('Título de eleitor', false),
  ('Histórico escolar', false),
  ('Certificado de conclusão', false),
  ('Comprovante de residência', false),
  ('Declaração de conclusão', false),
  ('Declaração de alfabetização', false),
  ('Declaração de não vínculo com a escola anterior', false),
  ('Declaração de ciência do certificado aos 19 anos e 6 meses', false);
