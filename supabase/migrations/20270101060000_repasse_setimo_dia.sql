-- O 7º dia depois do contrato ainda devolve o repasse (Frank e Glores, 01/01/2027).
create or replace function public.calcular_repasses(p_aluno uuid, p_instituicao uuid, p_prova_unica boolean, p_inicio date, so_vazios boolean)
returns void language sql security definer set search_path = '' as $$
  with g as (
    select m.id, m.curso_id, translate(lower(btrim(c.nome)), 'é', 'e') as curso,
      coalesce(m.status = 'cancelado' and m.cancelado_em - m.data_inicio <= 7, false) as devolvido
    from public.matriculas m join public.cursos c on c.id = m.curso_id
    where m.aluno_id = p_aluno and m.instituicao_id = p_instituicao and m.prova_unica = p_prova_unica and m.data_inicio = p_inicio
  ),
  n as (select g.*, row_number() over (partition by curso, devolvido order by id) as ordem from g),
  junto as (
    select v.valor from public.repasse_valores v join public.cursos c on c.id = v.curso_id
    where v.instituicao_id = p_instituicao and v.prova_unica = p_prova_unica
      and translate(lower(btrim(c.nome)), 'é', 'e') = 'medio e fundamental'
  )
  insert into public.repasses (matricula_id, valor, devolvido)
  select n.id,
    case when not n.devolvido and n.curso in ('fundamental', 'medio') and exists (
        select 1 from n o where not o.devolvido and o.ordem = n.ordem and o.curso in ('fundamental', 'medio') and o.curso <> n.curso)
      then (select case when n.curso = 'medio' then round(j.valor / 2, 2) else j.valor - round(j.valor / 2, 2) end from junto j)
      else (select v.valor from public.repasse_valores v
            where v.instituicao_id = p_instituicao and v.curso_id = n.curso_id and v.prova_unica = p_prova_unica) end,
    n.devolvido
  from n
  on conflict (matricula_id) do update set valor = excluded.valor, devolvido = excluded.devolvido
  where not so_vazios or repasses.valor is null;
$$;

create or replace trigger repasse_ao_alterar after update on public.matriculas
  for each row when (
    (old.instituicao_id, old.curso_id, old.prova_unica, old.data_inicio) is distinct from (new.instituicao_id, new.curso_id, new.prova_unica, new.data_inicio)
    or coalesce(old.status = 'cancelado' and old.cancelado_em - old.data_inicio <= 7, false)
      <> coalesce(new.status = 'cancelado' and new.cancelado_em - new.data_inicio <= 7, false))
  execute function public.repasse_da_matricula();

-- Canceladas exatamente no 7º dia.
do $$ declare g record; begin
  for g in select distinct aluno_id, instituicao_id, prova_unica, data_inicio from public.matriculas
    where status = 'cancelado' and instituicao_id is not null and cancelado_em - data_inicio = 7 loop
    perform public.calcular_repasses(g.aluno_id, g.instituicao_id, g.prova_unica, g.data_inicio, false);
  end loop;
end $$;

-- A Uniapar também oferece prova única.
update public.instituicoes_certificadoras set tem_prova_unica = true where nome = 'Uniapar Educação';
