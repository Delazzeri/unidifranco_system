-- A etapa "Vai matricular" saiu do funil (pedido de 31/12/2026): quem estava nela volta para "Proposta enviada", sem mudar
-- as datas de contato nem encher o histórico. De "Proposta enviada" o lead vai para "Matriculou" ou "Desistiu".
alter table public.interessados disable trigger user;
update public.interessados set situacao = 'proposta' where situacao = 'matricular';
alter table public.interessados
  drop constraint interessados_situacao_check,
  add constraint interessados_situacao_check
    check (situacao in ('novo','conversa','proposta','matriculou','desistiu'));
alter table public.interessados enable trigger user;
