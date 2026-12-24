-- Curso específico dentro de cada curso (ex.: Graduação → Pedagogia; Técnico → Enfermagem),
-- para os dashboards. Lista inicial copiada do site unidifranco.com.br em 24/12/2026; editável em Configurações.
create table habilitacoes (
  id uuid primary key default gen_random_uuid(),
  curso_id uuid not null references cursos(id),
  nome text not null check (char_length(nome) between 2 and 120),
  ativo boolean not null default true,
  unique (curso_id, nome),
  unique (id, curso_id)
);

alter table habilitacoes enable row level security;
revoke all on habilitacoes from anon, authenticated;
grant select, insert, update on habilitacoes to authenticated;
create policy equipe on habilitacoes for all to authenticated using (usuario_ativo()) with check (usuario_ativo());
create trigger ativ_habilitacoes after insert or update or delete on habilitacoes
  for each row execute function registrar_atividade();

-- A matrícula só aceita curso específico do mesmo curso.
alter table matriculas add column habilitacao_id uuid;
alter table matriculas add constraint matriculas_habilitacao_fkey
  foreign key (habilitacao_id, curso_id) references habilitacoes(id, curso_id);
create index on matriculas (habilitacao_id);

insert into habilitacoes (curso_id, nome)
select c.id, v.nome
from (values
  ('Técnico','Administração'),('Técnico','Agente Comunitário de Saúde'),('Técnico','Análises Clínicas'),
  ('Técnico','Automação Industrial'),('Técnico','Buco Facial'),('Técnico','Compliance'),
  ('Técnico','Computação Gráfica'),('Técnico','Contabilidade'),('Técnico','Cuidador de Idosos'),
  ('Técnico','Desenho em Construção Civil'),('Técnico','Desenvolvimento de Sistemas'),('Técnico','Design Gráfico'),
  ('Técnico','Edificações'),('Técnico','Eletroeletrônica'),('Técnico','Eletromecânica'),('Técnico','Eletrônica'),
  ('Técnico','Eletrotécnica'),('Técnico','Energias Renováveis'),('Técnico','Estética'),('Técnico','Farmácia'),
  ('Técnico','Finanças'),('Técnico','Guia de Turismo'),('Técnico','Informática'),
  ('Técnico','Informática para Internet'),('Técnico','Inteligência Artificial'),('Técnico','Logística'),
  ('Técnico','Manutenção Automotiva'),('Técnico','Manutenção de Máquinas Industriais'),('Técnico','Marketing'),
  ('Técnico','Mecânica Industrial'),('Técnico','Mecatrônica'),('Técnico','Nutrição e Dietética'),
  ('Técnico','Podologia'),('Técnico','Prótese Dentária'),('Técnico','Publicidade'),('Técnico','Qualidade'),
  ('Técnico','Química'),('Técnico','Recursos Humanos'),('Técnico','Rede de Computadores'),
  ('Técnico','Refrigeração e Climatização'),('Técnico','Secretaria Escolar'),('Técnico','Segurança do Trabalho'),
  ('Técnico','Serviços Jurídicos'),('Técnico','Telecom'),('Técnico','Teologia'),
  ('Técnico','Transações Imobiliárias'),('Técnico','Veterinária'),

  ('Técnico por Competência','Administração'),('Técnico por Competência','Agente Comunitário de Saúde'),
  ('Técnico por Competência','Agricultura'),('Técnico por Competência','Agrimensura'),
  ('Técnico por Competência','Agroindústria'),('Técnico por Competência','Agropecuária'),
  ('Técnico por Competência','Análises Clínicas'),('Técnico por Competência','Automação Industrial'),
  ('Técnico por Competência','Contabilidade'),('Técnico por Competência','Cuidador de Idosos'),
  ('Técnico por Competência','Desenvolvimento de Sistemas'),('Técnico por Competência','Design Gráfico'),
  ('Técnico por Competência','Edificações'),('Técnico por Competência','Eletroeletrônica'),
  ('Técnico por Competência','Eletromecânica'),('Técnico por Competência','Eletrônica'),
  ('Técnico por Competência','Eletrotécnica'),('Técnico por Competência','Enfermagem'),
  ('Técnico por Competência','Estética'),('Técnico por Competência','Farmácia'),
  ('Técnico por Competência','Gastronomia'),('Técnico por Competência','Guia de Turismo'),
  ('Técnico por Competência','Informática'),('Técnico por Competência','Logística'),
  ('Técnico por Competência','Manutenção de Máquinas Industriais'),('Técnico por Competência','Marketing'),
  ('Técnico por Competência','Mecatrônica'),('Técnico por Competência','Meio Ambiente'),
  ('Técnico por Competência','Metalurgia'),('Técnico por Competência','Mineração'),
  ('Técnico por Competência','Nutrição e Dietética'),('Técnico por Competência','Óptica'),
  ('Técnico por Competência','Papel e Celulose'),('Técnico por Competência','Prevenção e Combate ao Incêndio'),
  ('Técnico por Competência','Qualidade'),('Técnico por Competência','Química'),
  ('Técnico por Competência','Redes de Computadores'),('Técnico por Competência','Refrigeração e Climatização'),
  ('Técnico por Competência','Saúde Bucal'),('Técnico por Competência','Secretaria Escolar'),
  ('Técnico por Competência','Segurança do Trabalho'),('Técnico por Competência','Serviços Jurídicos'),
  ('Técnico por Competência','Sistemas de Energia Renovável'),('Técnico por Competência','Soldagem'),
  ('Técnico por Competência','Telecomunicações'),('Técnico por Competência','Transações Imobiliárias'),
  ('Técnico por Competência','Vendas'),('Técnico por Competência','Veterinária'),

  ('Graduação','Administração'),('Graduação','Análise e Desenvolvimento de Sistemas'),
  ('Graduação','Ciências Contábeis'),('Graduação','Comércio Exterior'),('Graduação','Design Digital'),
  ('Graduação','Gestão Comercial'),('Graduação','Gestão da Produção Industrial'),
  ('Graduação','Gestão da Tecnologia da Informação'),('Graduação','Gestão de Recursos Humanos'),
  ('Graduação','Gestão do Agronegócio'),('Graduação','Gestão Financeira'),('Graduação','Gestão Pública'),
  ('Graduação','Inteligência Artificial'),('Graduação','Jornalismo'),('Graduação','Logística'),
  ('Graduação','Marketing com Ênfase em Mídias Digitais'),('Graduação','Mídias Sociais Digitais'),
  ('Graduação','Pilotagem Profissional de Aeronaves'),('Graduação','Processos Gerenciais'),
  ('Graduação','Segurança da Informação'),('Graduação','Serviços Jurídicos e Notariais'),
  ('Graduação','Teologia'),('Graduação','Transporte Aéreo'),('Graduação','Agronomia'),
  ('Graduação','Biomedicina'),('Graduação','Ciência da Computação'),('Graduação','Educação Física'),
  ('Graduação','Engenharia de Produção'),('Graduação','Engenharia de Software'),
  ('Graduação','Engenharia Mecânica'),('Graduação','Engenharia Mecânica Automotiva'),
  ('Graduação','Estética e Cosmética'),('Graduação','Farmácia'),('Graduação','Fisioterapia'),
  ('Graduação','Nutrição'),('Graduação','Pedagogia'),

  ('Pós Graduação','Alfabetização e Letramento'),
  ('Pós Graduação','Ciências do Exercício: fisiologia e treinamento físico'),
  ('Pós Graduação','Direito Imobiliário, Urbanístico e Planejamento Urbano'),
  ('Pós Graduação','Direitos Humanos nas Relações Étnico-raciais, Gênero e Diversidade'),
  ('Pós Graduação','Educação Especial na Perspectiva Inclusiva'),
  ('Pós Graduação','MBA Estratégias de Marketing Digital'),('Pós Graduação','Finanças Corporativas'),
  ('Pós Graduação','Gestão da Experiência do Paciente'),('Pós Graduação','Gestão de Processos e Qualidade'),
  ('Pós Graduação','Gestão de Segurança Pública e Privada'),
  ('Pós Graduação','Gestão de Vendas e Relacionamento com o Cliente'),
  ('Pós Graduação','Gestão e Docência no Ensino Superior'),('Pós Graduação','Gestão e Estratégias em Saúde'),
  ('Pós Graduação','Gestão Estratégica de Negócios'),('Pós Graduação','Gestão Estratégica de Pessoas'),
  ('Pós Graduação','Gestão Estratégica no Agronegócio'),
  ('Pós Graduação','Gestão Pedagógica e Administrativa em Ambientes Educativos'),
  ('Pós Graduação','Liderança Estratégica'),('Pós Graduação','Logística e Supply Chain Management'),
  ('Pós Graduação','MBA em Controladoria e Gestão'),('Pós Graduação','MBA em Inteligência de Negócios'),
  ('Pós Graduação','MBA em Relações Governamentais'),('Pós Graduação','MBE em Engenharia de Produção'),
  ('Pós Graduação','MBE em Engenharia de Serviços'),('Pós Graduação','MBE em Gestão na Indústria 4.0'),
  ('Pós Graduação','MBE em Projetos Lean Six Sigma'),('Pós Graduação','Neuropsicopedagogia Educacional'),
  ('Pós Graduação','Psicologia da Saúde Ocupacional e Qualidade de Vida no Trabalho'),
  ('Pós Graduação','Psicologia do Esporte'),
  ('Pós Graduação','Psicologia Organizacional Estratégica: Gestão de Talentos na Era da Inteligência'),
  ('Pós Graduação','Tecnologias Digitais Aplicadas à Educação')
) as v(curso, nome)
join cursos c on c.nome = v.curso
on conflict do nothing;

-- Cadastro grava também o curso específico de cada matrícula.
create or replace function public.cadastrar_aluno(aluno jsonb, matricula jsonb)
 returns uuid
 language plpgsql
 set search_path to ''
as $function$
declare
  a public.alunos;
  m public.matriculas;
  item jsonb;
  itens jsonb;
  novo uuid;
begin
  if not public.usuario_ativo() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  itens := case when jsonb_typeof(matricula) = 'array' then matricula
                else jsonb_build_array(matricula) end;
  if jsonb_array_length(itens) = 0 then
    raise exception 'informe ao menos um curso' using errcode = '23514';
  end if;

  a := jsonb_populate_record(null::public.alunos, aluno);
  insert into public.alunos (
    nome, cpf, nascimento, genero, telefone, email, uf, cidade, cidade_ibge,
    bairro, escolaridade, como_conheceu, interesse_outro_curso,
    consentimento_marketing_em
  ) values (
    a.nome, a.cpf, a.nascimento, a.genero, a.telefone, a.email, a.uf, a.cidade,
    a.cidade_ibge, a.bairro, a.escolaridade, a.como_conheceu,
    a.interesse_outro_curso, a.consentimento_marketing_em
  ) returning id into novo;

  for item in select value from jsonb_array_elements(itens) loop
    m := jsonb_populate_record(null::public.matriculas, item);
    insert into public.matriculas (
      aluno_id, curso_id, habilitacao_id, data_inicio, polo_id, instituicao_id, vendedor_id,
      nivelamento, provas, prazo_min_conclusao, prazo_max_conclusao,
      liberacao_login, periodo_plataforma_meses, preco, forma_pagamento,
      boleto_condicoes, boleto_primeira_parcela, boleto_ultima_parcela,
      boleto_cobranca, plataforma_email, plataforma_senha_cifrada
    ) values (
      novo, m.curso_id, m.habilitacao_id, coalesce(m.data_inicio, current_date), m.polo_id,
      m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
      m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
      m.periodo_plataforma_meses, m.preco, m.forma_pagamento, m.boleto_condicoes,
      m.boleto_primeira_parcela, m.boleto_ultima_parcela, m.boleto_cobranca,
      m.plataforma_email, m.plataforma_senha_cifrada
    );
  end loop;

  return novo;
end $function$;
