-- Instituições intermediadoras: cada uma oferece acesso à plataforma, prova única, ou as duas.
alter table public.instituicoes_certificadoras
  add column tem_plataforma boolean not null default true,
  add column tem_prova_unica boolean not null default false,
  add constraint instituicoes_modalidade_check check (tem_plataforma or tem_prova_unica);

-- Matrícula de prova única: sem login, plataforma, meses nem prazos; só a data da prova
-- (o formato, online ou presencial, continua em `provas`).
alter table public.matriculas
  add column prova_unica boolean not null default false,
  add column data_prova date,
  add constraint matriculas_data_prova_check check (prova_unica or data_prova is null),
  add constraint matriculas_prova_unica_check check (
    not prova_unica or (
      liberacao_login is null and periodo_plataforma_meses is null and plataforma_email is null
      and plataforma_senha_cifrada is null and prazo_min_conclusao is null and prazo_max_conclusao is null
    )
  );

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
    bairro, escolaridade, como_conheceu, origem_id, interesse_outro_curso,
    consentimento_marketing_em
  ) values (
    a.nome, a.cpf, a.nascimento, a.genero, a.telefone, a.email, a.uf, a.cidade,
    a.cidade_ibge, a.bairro, a.escolaridade, a.como_conheceu, a.origem_id,
    a.interesse_outro_curso, a.consentimento_marketing_em
  ) returning id into novo;

  for item in select value from jsonb_array_elements(itens) loop
    m := jsonb_populate_record(null::public.matriculas, item);
    insert into public.matriculas (
      aluno_id, curso_id, habilitacao_id, data_inicio, polo_id, instituicao_id, vendedor_id,
      nivelamento, provas, prazo_min_conclusao, prazo_max_conclusao,
      liberacao_login, periodo_plataforma_meses, preco, forma_pagamento,
      boleto_condicoes, boleto_primeira_parcela, boleto_ultima_parcela,
      boleto_cobranca, plataforma_email, plataforma_senha_cifrada, prova_unica, data_prova
    ) values (
      novo, m.curso_id, m.habilitacao_id, coalesce(m.data_inicio, current_date), m.polo_id,
      m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
      m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
      m.periodo_plataforma_meses, m.preco, m.forma_pagamento, m.boleto_condicoes,
      m.boleto_primeira_parcela, m.boleto_ultima_parcela, m.boleto_cobranca,
      m.plataforma_email, m.plataforma_senha_cifrada, coalesce(m.prova_unica, false), m.data_prova
    );
  end loop;

  return novo;
end $function$;

create or replace function public.adicionar_matriculas(alvo uuid, aluno jsonb, matricula jsonb, pagamentos jsonb)
 returns uuid
 language plpgsql
 set search_path to ''
as $function$
declare
  a public.alunos;
  m public.matriculas;
  p public.pagamentos;
  item jsonb;
  itens jsonb;
  obs text;
begin
  if not public.usuario_ativo() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  a := jsonb_populate_record(null::public.alunos, aluno);
  -- O CPF da tela precisa ser o do aluno escolhido (não deixa mesclar no aluno errado).
  if not exists (select 1 from public.alunos x where x.id = alvo and x.cpf = a.cpf) then
    raise exception 'aluno não encontrado para este CPF' using errcode = 'P0002';
  end if;

  itens := case when jsonb_typeof(matricula) = 'array' then matricula else jsonb_build_array(matricula) end;
  if jsonb_array_length(itens) = 0 then
    raise exception 'informe ao menos um curso' using errcode = '23514';
  end if;

  obs := nullif(trim(aluno->>'pagamento_observacao'), '');
  update public.alunos x set
    nome = a.nome, nascimento = a.nascimento, genero = a.genero, telefone = a.telefone,
    email = a.email, uf = a.uf, cidade = a.cidade, cidade_ibge = a.cidade_ibge,
    bairro = a.bairro, cep = a.cep, origem_id = a.origem_id,
    origem_detalhe_id = a.origem_detalhe_id, origem_indicacao = nullif(trim(a.origem_indicacao), ''),
    interesse_outro_curso = a.interesse_outro_curso,
    pagamento_observacao = case
      when obs is null then x.pagamento_observacao
      when nullif(trim(x.pagamento_observacao), '') is null then obs
      else x.pagamento_observacao || E'\n' || obs end
  where x.id = alvo;

  for item in select value from jsonb_array_elements(itens) loop
    m := jsonb_populate_record(null::public.matriculas, item);
    insert into public.matriculas (
      aluno_id, curso_id, habilitacao_id, data_inicio, polo_id, instituicao_id, vendedor_id,
      nivelamento, provas, prazo_min_conclusao, prazo_max_conclusao,
      liberacao_login, periodo_plataforma_meses, preco, plataforma_email, plataforma_senha_cifrada,
      prova_unica, data_prova
    ) values (
      alvo, m.curso_id, m.habilitacao_id, coalesce(m.data_inicio, current_date), m.polo_id,
      m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
      m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
      m.periodo_plataforma_meses, m.preco, m.plataforma_email, m.plataforma_senha_cifrada,
      coalesce(m.prova_unica, false), m.data_prova
    );
  end loop;

  for item in select value from jsonb_array_elements(coalesce(pagamentos, '[]'::jsonb)) loop
    p := jsonb_populate_record(null::public.pagamentos, item);
    insert into public.pagamentos (aluno_id, forma, valor, parcelas, primeiro_vencimento, cobranca)
    values (alvo, p.forma, coalesce(p.valor, 0), coalesce(p.parcelas, 1), p.primeiro_vencimento, p.cobranca);
  end loop;

  return alvo;
end $function$;
