-- Retirada do certificado pré-agendada pelo aluno (pode ser no futuro; pedido de 29/12/2026).
-- A data em que ele de fato retirou continua em data_retirada_certificado (que define a situação "certificado_retirado").
alter table public.matriculas add column retirada_agendada date;
comment on column public.matriculas.retirada_agendada is 'Dia combinado para o aluno retirar o certificado (aviso no sino 7 dias antes).';
