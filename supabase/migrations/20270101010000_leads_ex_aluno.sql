-- Etapa 5 (31/12/2026): quem conclui um curso vira lead na coluna "Ex-aluno", para oferecer o próximo.
-- Fundamental → Médio; Médio → Técnico, Técnico por Competência ou Graduação; Técnicos → Graduação; Graduação → Pós.
alter table public.interessados
  drop constraint interessados_situacao_check,
  add constraint interessados_situacao_check
    check (situacao in ('novo','ex_aluno','conversa','proposta','matriculou','desistiu')),
  add constraint interessados_ex_aluno_tem_aluno check (situacao <> 'ex_aluno' or ex_aluno_id is not null),
  -- Aluno excluído leva junto o lead que nasceu dele.
  drop constraint interessados_ex_aluno_id_fkey,
  add constraint interessados_ex_aluno_id_fkey foreign key (ex_aluno_id) references public.alunos(id) on delete cascade;

drop index public.interessados_abertos;
create index interessados_abertos on public.interessados (situacao, retorno_em)
  where situacao in ('novo','ex_aluno','conversa','proposta');

create or replace function public.lead_registrar_etapa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rotulo text := case new.situacao
    when 'novo' then 'Novo' when 'ex_aluno' then 'Ex-aluno' when 'conversa' then 'Em conversa'
    when 'proposta' then 'Proposta enviada' when 'matriculou' then 'Matriculou' else 'Desistiu' end;
  motivo text;
begin
  if new.situacao = 'desistiu' then
    select m.nome into motivo from public.motivos_desistencia m where m.id = new.motivo_id;
    motivo := concat_ws(': ', motivo, new.motivo);
  end if;
  insert into public.lead_historico (interessado_id, tipo, texto, criado_por)
  values (new.id, 'etapa', rotulo || case when coalesce(motivo, '') <> '' then ' (' || motivo || ')' else '' end, auth.uid());
  return null;
end $$;

-- Mesmos níveis de src/lib/leads.ts (NIVEL).
create function public.nivel_curso(nome text) returns int
language sql immutable set search_path = '' as $$
  select case translate(lower(btrim(nome)), 'áâãàéêíóôõúç', 'aaaaeeiooouc')
    when 'fundamental' then 1
    when 'medio' then 2 when 'medio e fundamental' then 2
    when 'tecnico' then 3 when 'tecnico por competencia' then 3
    when 'graduacao' then 4
    when 'pos graduacao' then 5 end;
$$;

-- Cria o lead do ex-aluno, se couber: sem curso em andamento, sem lead aberto e sem curso acima do que concluiu.
create function public.criar_lead_ex_aluno(p_aluno uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.alunos;
  u record;
  fone text;
begin
  select m.data_conclusao, m.vendedor_id, m.polo_id, public.nivel_curso(c.nome) as nivel into u
  from public.matriculas m join public.cursos c on c.id = m.curso_id
  where m.aluno_id = p_aluno and m.status in ('concluido','certificado_retirado') and public.nivel_curso(c.nome) is not null
  order by 4 desc, 1 desc nulls last limit 1;
  if not found or u.nivel >= 5 then return; end if;

  if exists (select 1 from public.matriculas m join public.cursos c on c.id = m.curso_id
             where m.aluno_id = p_aluno and (m.status in ('matriculado','em_curso')
               or (m.status <> 'cancelado' and public.nivel_curso(c.nome) > u.nivel))) then return; end if;
  -- Lead aberto, ou que já desistiu ou se matriculou depois desta conclusão: não insiste.
  if exists (select 1 from public.interessados i
             where i.ex_aluno_id = p_aluno and (i.situacao not in ('matriculou','desistiu')
               or (i.etapa_em at time zone 'America/Sao_Paulo')::date >= u.data_conclusao)) then return; end if;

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

create function public.matricula_lead_ex_aluno() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  antes_concluida boolean := tg_op = 'UPDATE' and old.status in ('concluido','certificado_retirado');
begin
  if new.status in ('concluido','certificado_retirado') then
    if not antes_concluida then perform public.criar_lead_ex_aluno(new.aluno_id); end if;
  elsif antes_concluida then
    -- Conclusão desfeita: o cartão em que ninguém mexeu sai.
    delete from public.interessados i where i.ex_aluno_id = new.aluno_id and i.situacao = 'ex_aluno'
      and not exists (select 1 from public.lead_historico h where h.interessado_id = i.id);
  elsif tg_op = 'INSERT' and new.status in ('matriculado','em_curso') then
    -- Cadastro de uma vez só com um curso já concluído e outro em andamento: não é ex-aluno.
    delete from public.interessados i where i.ex_aluno_id = new.aluno_id and i.situacao = 'ex_aluno' and i.criado_em = now();
    update public.interessados set situacao = 'matriculou', aluno_id = new.aluno_id, retorno_em = null
      where ex_aluno_id = new.aluno_id and situacao not in ('matriculou','desistiu');
  end if;
  return null;
end $$;
create trigger matricula_lead_ex_aluno after insert or update of status on public.matriculas
  for each row execute function public.matricula_lead_ex_aluno();

revoke all on function public.nivel_curso(text), public.criar_lead_ex_aluno(uuid), public.matricula_lead_ex_aluno() from public, anon, authenticated;

-- Quem já concluiu entra agora.
select public.criar_lead_ex_aluno(id) from public.alunos order by matricula_numero;
