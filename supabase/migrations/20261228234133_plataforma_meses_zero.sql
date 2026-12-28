-- Cursos de prova única não têm acesso à plataforma: 0 meses passa a valer (pedido de 29/12/2026).
alter table public.matriculas drop constraint matriculas_periodo_plataforma_meses_check;
alter table public.matriculas add constraint matriculas_periodo_plataforma_meses_check
  check (periodo_plataforma_meses >= 0);
