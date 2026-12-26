-- Entrega do certificado: além das fotos do aluno, o certificado em si e o termo de autorização
-- de uso de imagem nas redes sociais. Arquivos (imagem ou PDF) na pasta do aluno no Drive.
alter table public.fotos_entrega add column tipo text not null default 'foto'
  check (tipo in ('foto', 'certificado', 'termo'));
comment on column public.fotos_entrega.tipo is 'foto = aluno com o certificado; certificado = o certificado; termo = autorização de uso de imagem.';
