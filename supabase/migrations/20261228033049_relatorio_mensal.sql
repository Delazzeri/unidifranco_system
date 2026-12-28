-- Etapa D: relatório mensal em PDF (só números, sem nome de aluno) na pasta RELATÓRIOS do Drive da escola.
-- Registro de cada geração: leitura para usuário ativo; escrita só pelo servidor (chave secreta).
create table public.relatorios (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  mes date not null check (extract(day from mes) = 1),
  ok boolean not null,
  arquivo_id text,
  nome text,
  erro text check (char_length(erro) <= 300),
  origem text not null check (origem in ('agendado', 'manual'))
);
-- Um relatório certo por mês (a rota chamada duas vezes não gera de novo).
create unique index relatorios_um_por_mes on public.relatorios (mes) where ok;
create index on public.relatorios (criado_em desc);
alter table public.relatorios enable row level security;
revoke all on public.relatorios from anon, authenticated;
grant select on public.relatorios to authenticated;
create policy ler on public.relatorios for select to authenticated using ((select public.usuario_ativo()));

-- Push "relatório pronto".
alter table public.push_envios drop constraint push_envios_tipo_check;
alter table public.push_envios add constraint push_envios_tipo_check
  check (tipo = any (array['resumo', 'teste', 'novo_aluno', 'acesso', 'relatorio']));

-- Dia 1º às 12h UTC (9h de Brasília). Mesma senha do Vault do resumo diário.
select cron.schedule(
  'relatorio-mensal',
  '0 12 1 * *',
  $job$
  select net.http_post(
    url := 'https://unidifranco.vercel.app/api/relatorio',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_segredo'), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $job$
);
