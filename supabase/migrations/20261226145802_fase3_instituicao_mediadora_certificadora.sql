-- A lista "instituicoes_certificadoras" passa a ser exibida como "Instituições mediadoras" (só mediam o curso).
comment on table public.instituicoes_certificadoras is 'Instituições mediadoras (nome da tabela mantido). Escolhida no cadastro.';
-- Quem certifica só se sabe na entrega do certificado: texto livre, preenchido depois, fora das métricas.
alter table public.matriculas add column instituicao_certificadora text
  check (instituicao_certificadora is null or char_length(instituicao_certificadora) <= 150);
comment on column public.matriculas.instituicao_certificadora is 'Instituição que emitiu o certificado (texto livre, preenchido na entrega). Não entra no dashboard.';
