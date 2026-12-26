-- Fase 7: backup semanal no Drive da escola (planilha .xlsx na pasta BACKUP, últimas 12).
-- Registro de cada cópia: leitura para usuário ativo; escrita só pelo servidor (chave secreta).
create table public.backups (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  ok boolean not null,
  arquivo_id text,
  nome text,
  linhas int,
  erro text check (char_length(erro) <= 300),
  origem text not null check (origem in ('agendado', 'manual'))
);
create index on public.backups (criado_em desc);
alter table public.backups enable row level security;
revoke all on public.backups from anon, authenticated;
grant select on public.backups to authenticated;
create policy ler on public.backups for select to authenticated using ((select public.usuario_ativo()));

-- Domingo 6h UTC (3h de Brasília). Mesma senha do Vault do resumo diário.
select cron.schedule(
  'backup-semanal',
  '0 6 * * 0',
  $job$
  select net.http_post(
    url := 'https://unidifranco.vercel.app/api/backup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_segredo'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $job$
);
