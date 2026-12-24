-- Arquivo ficha.pdf na pasta do aluno no Drive (atualizado a cada alteração da ficha).
alter table alunos add column ficha_drive_id text unique;
comment on column alunos.ficha_drive_id is 'id do ficha.pdf na pasta do aluno no Google Drive';
