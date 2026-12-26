-- Fase 7: aluno que volta para outro curso (mesmo CPF). Atualiza os dados pessoais com o que
-- está na tela e acrescenta as novas matrículas e pagamentos; o que já existia fica como está.
-- Security invoker: RLS vale; tudo vai para histórico e atividades pelos gatilhos.
create function public.adicionar_matriculas(alvo uuid, aluno jsonb, matricula jsonb, pagamentos jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $f$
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
    bairro = a.bairro, cep = a.cep, escolaridade = a.escolaridade, origem_id = a.origem_id,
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
      liberacao_login, periodo_plataforma_meses, preco, plataforma_email, plataforma_senha_cifrada
    ) values (
      alvo, m.curso_id, m.habilitacao_id, coalesce(m.data_inicio, current_date), m.polo_id,
      m.instituicao_id, m.vendedor_id, coalesce(m.nivelamento, false), m.provas,
      m.prazo_min_conclusao, m.prazo_max_conclusao, m.liberacao_login,
      m.periodo_plataforma_meses, m.preco, m.plataforma_email, m.plataforma_senha_cifrada
    );
  end loop;

  for item in select value from jsonb_array_elements(coalesce(pagamentos, '[]'::jsonb)) loop
    p := jsonb_populate_record(null::public.pagamentos, item);
    insert into public.pagamentos (aluno_id, forma, valor, parcelas, primeiro_vencimento, cobranca)
    values (alvo, p.forma, coalesce(p.valor, 0), coalesce(p.parcelas, 1), p.primeiro_vencimento, p.cobranca);
  end loop;

  return alvo;
end $f$;

revoke execute on function public.adicionar_matriculas(uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.adicionar_matriculas(uuid, jsonb, jsonb, jsonb) to authenticated;
