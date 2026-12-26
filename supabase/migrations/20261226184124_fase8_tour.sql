-- Fase 8: tour guiado. Guarda quando cada usuário viu o tour pela primeira vez (abre sozinho até lá).
-- Cada um só altera a própria linha (política editar_proprio) e só esta coluna além de nome e foto.
alter table public.perfis add column tour_visto_em timestamptz;
grant update (tour_visto_em) on public.perfis to authenticated;
