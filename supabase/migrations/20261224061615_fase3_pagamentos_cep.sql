-- Pagamentos: uma linha por forma (combinado = várias linhas), parcelas até 12x,
-- dinheiro como forma. Substitui matriculas.forma_pagamento/boleto_* (obsoletas).
-- CEP do aluno (preenche cidade e bairro pela consulta ao ViaCEP na tela).

alter type forma_pagamento add value if not exists 'dinheiro';

alter table alunos add column cep text check (cep ~ '^[0-9]{8}$');
alter table alunos add column pagamento_observacao text;

create table pagamentos (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references alunos(id) on delete cascade,
  forma forma_pagamento not null,
  valor numeric(10,2) not null check (valor >= 0),
  parcelas int not null default 1 check (parcelas between 1 and 12),
  primeiro_vencimento date,
  cobranca text,
  criado_em timestamptz not null default now()
);
create index on pagamentos (aluno_id);

alter table pagamentos enable row level security;
revoke all on pagamentos from anon, authenticated;
grant select, insert, update, delete on pagamentos to authenticated;
create policy equipe on pagamentos for all to authenticated
  using (usuario_ativo()) with check (usuario_ativo());

create trigger hist_pagamentos after insert or update on pagamentos
  for each row execute function registrar_historico();
create trigger ativ_pagamentos after insert or update or delete on pagamentos
  for each row execute function registrar_atividade();

-- Copia o que já existia (uma linha por aluno com a forma da 1ª matrícula e o total).
insert into pagamentos (aluno_id, forma, valor, primeiro_vencimento, cobranca)
select m.aluno_id, (array_agg(m.forma_pagamento order by m.data_inicio))[1],
       coalesce(sum(m.preco), 0),
       (array_agg(m.boleto_primeira_parcela order by m.data_inicio))[1],
       (array_agg(m.boleto_cobranca order by m.data_inicio))[1]
from matriculas m
where m.forma_pagamento is not null
group by m.aluno_id;

comment on column matriculas.forma_pagamento is 'obsoleta: usar pagamentos';
comment on column matriculas.boleto_condicoes is 'obsoleta: usar pagamentos';
comment on column matriculas.boleto_primeira_parcela is 'obsoleta: usar pagamentos';
comment on column matriculas.boleto_ultima_parcela is 'obsoleta: usar pagamentos';
comment on column matriculas.boleto_cobranca is 'obsoleta: usar pagamentos';

-- Cadastro com pagamentos (nova assinatura; a de 2 argumentos fica obsoleta).
create function cadastrar_aluno(aluno jsonb, matricula jsonb, pagamentos jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  novo uuid;
  p public.pagamentos;
  item jsonb;
begin
  novo := public.cadastrar_aluno(aluno, matricula);
  update public.alunos
     set cep = nullif(aluno->>'cep', ''),
         pagamento_observacao = nullif(aluno->>'pagamento_observacao', '')
   where id = novo;
  for item in select value from jsonb_array_elements(coalesce(pagamentos, '[]'::jsonb)) loop
    p := jsonb_populate_record(null::public.pagamentos, item);
    insert into public.pagamentos (aluno_id, forma, valor, parcelas, primeiro_vencimento, cobranca)
    values (novo, p.forma, coalesce(p.valor, 0), coalesce(p.parcelas, 1), p.primeiro_vencimento, p.cobranca);
  end loop;
  return novo;
end $$;

revoke execute on function cadastrar_aluno(jsonb, jsonb, jsonb) from public, anon;
grant execute on function cadastrar_aluno(jsonb, jsonb, jsonb) to authenticated;
