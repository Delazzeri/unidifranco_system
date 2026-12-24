-- Novos cursos (pedido de 24/12/2026) e observação livre na ficha do aluno.
insert into cursos (nome, modalidade) values
  ('Graduação', 'EAD'),
  ('Pós Graduação', 'EAD'),
  ('Técnico por Competência', 'Técnico')
on conflict (nome) do nothing;

alter table alunos add column observacao text check (char_length(observacao) <= 2000);
comment on column alunos.observacao is 'observações livres sobre o aluno (aparece na ficha e no PDF)';
