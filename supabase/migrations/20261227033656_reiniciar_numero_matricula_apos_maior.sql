-- Próximo número de matrícula = maior existente + 1 (aluno de teste excluído em 27/12/2026).
select setval(
  pg_get_serial_sequence('public.alunos', 'matricula_numero'),
  greatest((select max(matricula_numero) from public.alunos), 1),
  (select count(*) > 0 from public.alunos)
);
