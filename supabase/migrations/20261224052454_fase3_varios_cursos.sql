-- Um cadastro pode gerar várias matrículas (ex.: 1 Médio + 1 Técnico, 2 Fundamental).
-- `matricula` passa a aceitar uma lista; um objeto único continua valendo.
-- Cada item vira uma linha em matriculas; tudo na mesma transação.
create or replace function cadastrar_aluno(aluno jsonb, matricula jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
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
      aluno_id, curso_id, data_inicio, polo_id, instituicao_id, vendedor_id,
      nivelamento, provas, prazo_min_conclusao, prazo_max_conclusao,
      liberacao_login, periodo_plataforma_meses, preco, forma_pagamento,
      boleto_condicoes, boleto_primeira_parcela, boleto_ultima_parcela,
      boleto_cobranca, plataforma_email, plataforma_senha_cifrada
    ) values (
      novo, m.curso_id, coalesce(m.data_inicio, current_date), m.polo_id,
      m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
      m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
      m.periodo_plataforma_meses, m.preco, m.forma_pagamento, m.boleto_condicoes,
      m.boleto_primeira_parcela, m.boleto_ultima_parcela, m.boleto_cobranca,
      m.plataforma_email, m.plataforma_senha_cifrada
    );
  end loop;

  return novo;
end $$;

revoke execute on function cadastrar_aluno(jsonb, jsonb) from public, anon;
grant execute on function cadastrar_aluno(jsonb, jsonb) to authenticated;
