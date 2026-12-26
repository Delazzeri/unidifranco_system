-- Fase 6: resumo diário às 9h de Brasília (12h UTC). O pg_cron chama a rota da Vercel com a senha do Vault.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Grava/troca a senha do agendador no Vault. Só a chave secreta (service_role) chama: usada pelo
-- script scripts/push-configurar.mjs, para a senha não precisar ser colada à mão.
create function public.definir_segredo_push(valor text) returns void
language plpgsql security definer set search_path = '' as $$
declare existente uuid;
begin
  if valor is null or length(valor) < 32 then
    raise exception 'segredo curto';
  end if;
  select id into existente from vault.secrets where name = 'push_cron_segredo';
  if existente is null then
    perform vault.create_secret(valor, 'push_cron_segredo', 'Senha do agendador do resumo diário (Fase 6)');
  else
    perform vault.update_secret(existente, valor);
  end if;
end $$;
revoke execute on function public.definir_segredo_push(text) from public, anon, authenticated;
grant execute on function public.definir_segredo_push(text) to service_role;

select cron.schedule(
  'push-resumo-diario',
  '0 12 * * *',
  $job$
  select net.http_post(
    url := 'https://unidifranco.vercel.app/api/push/resumo',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_segredo'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $job$
);
