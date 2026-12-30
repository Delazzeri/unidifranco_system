-- Nova situação "abandono" (aluno parou sem cancelar). Conta como trancado: fica nos totais do Dashboard, fora do
-- Acompanhamento e das pendências de documento.
alter type public.matricula_status add value if not exists 'abandono';
