-- Fim dos testes (26/12/2026): sem alunos cadastrados, a numeração volta para 0001.
do $$
begin
  if exists (select 1 from public.alunos) then
    raise exception 'Há alunos cadastrados: a numeração não pode recomeçar.';
  end if;
end $$;
alter table public.alunos alter column matricula_numero restart with 1;
