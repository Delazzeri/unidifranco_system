-- Ex-aluno entra em Leads só depois de retirar o certificado, não mais ao concluir (decisão do usuário, 31/12/2026).
create or replace function public.criar_lead_ex_aluno(p_aluno uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.alunos;
  u record;
  fone text;
begin
  select m.data_retirada_certificado as retirada, m.vendedor_id, m.polo_id, public.nivel_curso(c.nome) as nivel into u
  from public.matriculas m join public.cursos c on c.id = m.curso_id
  where m.aluno_id = p_aluno and m.status = 'certificado_retirado' and public.nivel_curso(c.nome) is not null
  order by 4 desc, 1 desc nulls last limit 1;
  if not found or u.nivel >= 5 then return; end if;

  if exists (select 1 from public.matriculas m join public.cursos c on c.id = m.curso_id
             where m.aluno_id = p_aluno and (m.status in ('matriculado','em_curso')
               or (m.status <> 'cancelado' and public.nivel_curso(c.nome) > u.nivel))) then return; end if;
  -- Lead aberto, ou que já desistiu ou se matriculou depois desta retirada: não insiste.
  if exists (select 1 from public.interessados i
             where i.ex_aluno_id = p_aluno and (i.situacao not in ('matriculou','desistiu')
               or (i.etapa_em at time zone 'America/Sao_Paulo')::date >= u.retirada)) then return; end if;

  select * into a from public.alunos where id = p_aluno;
  fone := regexp_replace(coalesce(a.telefone, ''), '\D', '', 'g');
  insert into public.interessados (nome, telefone, situacao, ex_aluno_id, curso_id, origem_id, vendedor_id, polo_id, observacao)
  values (
    left(rpad(btrim(a.nome), 2, '.'), 150),
    case when fone ~ '^[0-9]{10,11}$' then fone end,
    'ex_aluno', p_aluno,
    -- Só um próximo curso possível: já vem escolhido.
    (select c.id from public.cursos c where public.nivel_curso(c.nome) = case u.nivel when 1 then 2 when 3 then 4 when 4 then 5 end
       and translate(lower(c.nome), 'é', 'e') <> 'medio e fundamental' limit 1),
    (select o.id from public.origens o where o.pai_id is null and lower(o.nome) = 'já foi aluno' limit 1),
    u.vendedor_id, u.polo_id,
    left('Interesse informado no cadastro: ' || nullif(btrim(a.interesse_outro_curso), ''), 1000)
  );
end $$;

create or replace function public.matricula_lead_ex_aluno() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  antes_retirado boolean := tg_op = 'UPDATE' and old.status = 'certificado_retirado';
begin
  if new.status = 'certificado_retirado' then
    if not antes_retirado then perform public.criar_lead_ex_aluno(new.aluno_id); end if;
  elsif antes_retirado then
    -- Retirada desfeita: o cartão em que ninguém mexeu sai.
    delete from public.interessados i where i.ex_aluno_id = new.aluno_id and i.situacao = 'ex_aluno'
      and not exists (select 1 from public.lead_historico h where h.interessado_id = i.id);
  elsif tg_op = 'INSERT' and new.status in ('matriculado','em_curso') then
    -- Cadastro de uma vez só com um curso já encerrado e outro em andamento: não é ex-aluno.
    delete from public.interessados i where i.ex_aluno_id = new.aluno_id and i.situacao = 'ex_aluno' and i.criado_em = now();
    update public.interessados set situacao = 'matriculou', aluno_id = new.aluno_id, retorno_em = null
      where ex_aluno_id = new.aluno_id and situacao not in ('matriculou','desistiu');
  end if;
  return null;
end $$;

-- Saem os cartões criados pela regra antiga em que ninguém mexeu.
delete from public.interessados i
where i.situacao = 'ex_aluno' and i.atualizado_em = i.criado_em
  and not exists (select 1 from public.lead_historico h where h.interessado_id = i.id)
  and coalesce((select max(public.nivel_curso(c.nome)) from public.matriculas m join public.cursos c on c.id = m.curso_id
                where m.aluno_id = i.ex_aluno_id and m.status = 'certificado_retirado'), 0)
    < (select max(public.nivel_curso(c.nome)) from public.matriculas m join public.cursos c on c.id = m.curso_id
       where m.aluno_id = i.ex_aluno_id and m.status <> 'cancelado');
