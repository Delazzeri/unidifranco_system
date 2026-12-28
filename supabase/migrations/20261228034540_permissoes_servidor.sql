-- O servidor (chave secreta = service_role) estava sem permissão em todas as tabelas: neste projeto as tabelas
-- novas não recebem grants automáticos. Sem isso falhavam push (teste, resumo das 9h, novo aluno, novo acesso),
-- registro de acessos, backup e relatório. Leitura de tudo (backup, resumo e relatório leem as tabelas) e só as
-- gravações que o servidor faz.
grant select on all tables in schema public to service_role;

grant delete, update (ultimo_envio_em) on public.push_inscricoes to service_role;
grant insert, update (falhas) on public.push_envios to service_role;
grant insert, delete on public.acessos to service_role;
grant insert on public.backups to service_role;
grant insert on public.relatorios to service_role;

-- Relatório mensal agendado usa os mesmos números do Dashboard.
grant execute on function public.painel_dashboard(date, date, uuid) to service_role;
