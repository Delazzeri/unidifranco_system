-- Como conheceu em dois níveis (27/12/2026): tópico obrigatório (Rede social, Placas, Indicação...) e opção opcional
-- dentro dele (Instagram; Descida shopping...). Indicação pede o nome de quem indicou. Tudo editável em Configurações.
alter table public.origens
  add column pai_id uuid references public.origens(id) on delete restrict,
  add column pede_nome boolean not null default false,
  add constraint origens_nao_e_pai_de_si check (pai_id is null or pai_id <> id),
  add constraint origens_id_pai unique (id, pai_id);

-- Só um nível: a opção fica dentro de um tópico, nunca dentro de outra opção.
create function public.origens_um_nivel() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.pai_id is not null and (
       exists (select 1 from public.origens where id = new.pai_id and pai_id is not null)
    or exists (select 1 from public.origens where pai_id = new.id)
  ) then
    raise exception 'Como conheceu aceita só tópico e opção (um nível).' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.origens_um_nivel() from public, anon, authenticated;
create trigger origens_um_nivel before insert or update of pai_id on public.origens
  for each row execute function public.origens_um_nivel();

alter table public.alunos
  add column origem_detalhe_id uuid,
  add column origem_indicacao text check (char_length(origem_indicacao) <= 120),
  -- A opção precisa ser do tópico escolhido.
  add constraint alunos_origem_detalhe_fkey foreign key (origem_detalhe_id, origem_id)
    references public.origens(id, pai_id);

-- Lista inicial pedida pelo usuário.
insert into public.origens (nome) values ('Rede social'), ('Placas');
update public.origens set pai_id = (select id from public.origens where nome = 'Rede social')
  where nome in ('Instagram', 'Facebook', 'Google', 'WhatsApp');
insert into public.origens (nome, pai_id)
select x.nome, (select id from public.origens where nome = 'Placas')
from (values ('Descida shopping'), ('Entrada Betânia'), ('Fórum')) as x(nome);
update public.origens set pede_nome = true where nome = 'Indicação';
-- Quem apontava para uma rede social passa a apontar para o tópico, com a rede como opção.
update public.alunos a set origem_detalhe_id = o.id, origem_id = o.pai_id
  from public.origens o where a.origem_id = o.id and o.pai_id is not null;
-- "Panfleto ou cartaz" sai (as placas cobrem); só se ninguém usa.
delete from public.origens o where o.nome = 'Panfleto ou cartaz'
  and not exists (select 1 from public.alunos a where a.origem_id = o.id);

-- Cadastro e mesclagem gravam a opção e o nome da indicação.
create or replace function public.cadastrar_aluno(aluno jsonb, matricula jsonb, pagamentos jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  novo uuid;
  p public.pagamentos;
  item jsonb;
begin
  novo := public.cadastrar_aluno(aluno, matricula);
  update public.alunos
     set cep = nullif(aluno->>'cep', ''),
         pagamento_observacao = nullif(aluno->>'pagamento_observacao', ''),
         origem_detalhe_id = nullif(aluno->>'origem_detalhe_id', '')::uuid,
         origem_indicacao = nullif(trim(aluno->>'origem_indicacao'), '')
   where id = novo;
  for item in select value from jsonb_array_elements(coalesce(pagamentos, '[]'::jsonb)) loop
    p := jsonb_populate_record(null::public.pagamentos, item);
    insert into public.pagamentos (aluno_id, forma, valor, parcelas, primeiro_vencimento, cobranca)
    values (novo, p.forma, coalesce(p.valor, 0), coalesce(p.parcelas, 1), p.primeiro_vencimento, p.cobranca);
  end loop;
  return novo;
end $$;

create or replace function public.adicionar_matriculas(alvo uuid, aluno jsonb, matricula jsonb, pagamentos jsonb)
returns uuid language plpgsql set search_path = '' as $$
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
end $$;
