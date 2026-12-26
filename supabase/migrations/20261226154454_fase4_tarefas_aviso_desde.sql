-- Desde quando o aviso estava aberto quando foi marcado como feito (ordem e atraso em Registros).
alter table public.tarefas_feitas add column aviso_desde date;
comment on column public.tarefas_feitas.aviso_desde is 'Dia em que o aviso começou a valer; nulo em registros antigos (usa feito_em).';
