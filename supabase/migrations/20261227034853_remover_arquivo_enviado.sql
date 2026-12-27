-- Tirar arquivo enviado por engano (documento ou entrega do certificado). A policy "equipe" (for all,
-- usuario_ativo()) já vale para delete; o registro de atividades grava a exclusão com o "antes".
grant delete on public.documentos, public.fotos_entrega to authenticated;
