-- Etapa 4: CRM em Leads (a tabela continua `interessados`; na tela, "Leads" desde 31/12/2026).
-- Funil: novo → conversa → proposta → matricular → matriculou, com desistiu à parte.

-- Motivos de desistência: lista editável em Configurações. O que pede texto ("Outro") é fixo.
create table public.motivos_desistencia (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique check (char_length(btrim(nome)) between 2 and 120),
  ativo boolean not null default true,
  pede_texto boolean not null default false
);
insert into public.motivos_desistencia (nome, pede_texto) values
  ('Preço', false), ('Sem tempo', false), ('Escolheu outra escola', false),
  ('Não respondeu', false), ('Sem documentos', false), ('Outro', true);

-- Conta de cada vendedor: o aviso do lead vai só para ela. Vendedor sem conta = aviso para todos.
alter table public.vendedores
  add column usuario_id uuid unique references public.perfis(id) on delete set null;
-- Liga sozinho quando o primeiro nome bate com uma única conta ativa e um único vendedor (dá para trocar em Configurações).
with contas as (
  select lower(split_part(btrim(nome), ' ', 1)) as primeiro, (array_agg(id))[1] as id
  from public.perfis where ativo group by 1 having count(*) = 1
), nomes as (
  select lower(split_part(btrim(nome), ' ', 1)) as primeiro, (array_agg(id))[1] as id
  from public.vendedores group by 1 having count(*) = 1
)
update public.vendedores v set usuario_id = c.id
  from nomes n join contas c using (primeiro) where v.id = n.id;

-- As linhas que já existem são ajustadas sem mudar `atualizado_em` nem encher o registro de atividades.
alter table public.interessados disable trigger user;
alter table public.interessados
  drop constraint interessados_situacao_check,
  add constraint interessados_situacao_check
    check (situacao in ('novo','conversa','proposta','matricular','matriculou','desistiu')),
  add column polo_id uuid references public.polos(id),
  add column origem_detalhe_id uuid,
  add column origem_indicacao text check (char_length(origem_indicacao) <= 120),
  add column indicado_por_id uuid references public.alunos(id) on delete set null,
  add constraint interessados_origem_detalhe_fkey foreign key (origem_detalhe_id, origem_id)
    references public.origens(id, pai_id),
  add column motivo_id uuid references public.motivos_desistencia(id),
  add column proposta_parcelas int check (proposta_parcelas between 1 and 12),
  add column proposta_valor_parcela numeric(10,2) check (proposta_valor_parcela > 0),
  add column proposta_formas text[] not null default '{}'
    check (proposta_formas <@ array['pix','dinheiro','debito','credito','boleto']::text[]),
  add column etapa_em timestamptz not null default now(),
  add column ultimo_contato_em timestamptz not null default now();
update public.interessados set
  etapa_em = case when situacao = 'novo' then criado_em else atualizado_em end,
  ultimo_contato_em = case when situacao = 'novo' then criado_em else atualizado_em end,
  motivo_id = case when situacao = 'desistiu' and motivo is not null
    then (select id from public.motivos_desistencia where pede_texto) end;
alter table public.interessados enable trigger user;

drop index public.interessados_retorno;
create index interessados_abertos on public.interessados (situacao, retorno_em)
  where situacao in ('novo','conversa','proposta','matricular');
create index interessados_telefone on public.interessados (telefone);
create index interessados_motivo on public.interessados (motivo_id);

-- Histórico do lead: anotações, mensagens abertas e mudanças de etapa. Só inclusão; some junto com o lead.
create table public.lead_historico (
  id bigint generated always as identity primary key,
  interessado_id uuid not null references public.interessados(id) on delete cascade,
  tipo text not null check (tipo in ('nota','mensagem','feito','etapa')),
  texto text not null check (char_length(btrim(texto)) between 1 and 1000),
  criado_por uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index lead_historico_lead on public.lead_historico (interessado_id, criado_em desc);

-- Mudar de etapa conta como contato e fica no histórico.
create function public.lead_antes_de_mudar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.situacao is distinct from old.situacao then
    new.etapa_em := now();
    new.ultimo_contato_em := now();
  end if;
  return new;
end $$;
create trigger lead_antes_de_mudar before update on public.interessados
  for each row execute function public.lead_antes_de_mudar();

create function public.lead_registrar_etapa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rotulo text := case new.situacao
    when 'novo' then 'Novo' when 'conversa' then 'Em conversa' when 'proposta' then 'Proposta enviada'
    when 'matricular' then 'Vai matricular' when 'matriculou' then 'Matriculou' else 'Desistiu' end;
  motivo text;
begin
  if new.situacao = 'desistiu' then
    select m.nome into motivo from public.motivos_desistencia m where m.id = new.motivo_id;
    motivo := concat_ws(': ', motivo, new.motivo);
  end if;
  insert into public.lead_historico (interessado_id, tipo, texto, criado_por)
  values (new.id, 'etapa', rotulo || case when coalesce(motivo, '') <> '' then ' (' || motivo || ')' else '' end, auth.uid());
  return null;
end $$;
create trigger lead_registrar_etapa after update on public.interessados
  for each row when (new.situacao is distinct from old.situacao)
  execute function public.lead_registrar_etapa();

-- Anotação, mensagem ou "Feito" no sino: conta como contato.
create function public.lead_registrar_contato() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.interessados set ultimo_contato_em = now() where id = new.interessado_id;
  return null;
end $$;
create trigger lead_registrar_contato after insert on public.lead_historico
  for each row when (new.tipo <> 'etapa')
  execute function public.lead_registrar_contato();

-- Mensagens prontas de WhatsApp (textos do usuário, 31/12/2026), editáveis em Configurações.
create table public.mensagens_leads (
  chave text primary key check (chave in ('primeiro_contato','valores','retomar','documentos')),
  texto text not null check (char_length(btrim(texto)) between 1 and 1500)
);
insert into public.mensagens_leads (chave, texto) values
('primeiro_contato', 'Oi, {nome}! Aqui é {atendente}, da escola UniDiFranco. Vi que você quer saber sobre o curso {curso}. Posso te explicar como funciona?'),
('valores', 'Oi, {nome}! O curso {curso} custa {parcelas} de {valor_parcela}. Dá para pagar por {formas_pagamento}. Qual fica melhor para você?'),
('retomar', 'Oi, {nome}, tudo bem? Aqui é {atendente}, da UniDiFranco. A gente conversou sobre o curso {curso}. Ficou com alguma dúvida? Pode ser sobre preço, horário ou como são as aulas.'),
('documentos', E'Oi, {nome}! Para fazer sua matrícula no curso {curso}, preciso de fotos destes documentos:\n\n{documento_1}\n{documento_2}\n{documento_3}\n\nPode mandar um de cada vez. A foto precisa estar clara e mostrar o documento inteiro. Eles serão usados só para a matrícula.');

alter table public.motivos_desistencia enable row level security;
alter table public.lead_historico enable row level security;
alter table public.mensagens_leads enable row level security;
revoke all on public.motivos_desistencia, public.lead_historico, public.mensagens_leads from anon, authenticated;
grant select, insert, update, delete on public.motivos_desistencia to authenticated;
grant select, insert on public.lead_historico to authenticated;
grant select, update on public.mensagens_leads to authenticated;
-- Servidor (resumo das 9h e backup): só leitura.
grant select on public.motivos_desistencia, public.lead_historico, public.mensagens_leads to service_role;

create policy equipe on public.motivos_desistencia for all to authenticated
  using (public.usuario_ativo()) with check (public.usuario_ativo());
create policy ler on public.lead_historico for select to authenticated using (public.usuario_ativo());
-- 'etapa' só pelo gatilho.
create policy criar on public.lead_historico for insert to authenticated
  with check (public.usuario_ativo() and criado_por = auth.uid() and tipo <> 'etapa');
create policy ler on public.mensagens_leads for select to authenticated using (public.usuario_ativo());
create policy alterar on public.mensagens_leads for update to authenticated
  using (public.usuario_ativo()) with check (public.usuario_ativo());

create trigger ativ_motivos_desistencia after insert or update or delete on public.motivos_desistencia
  for each row execute function public.registrar_atividade();
create trigger ativ_lead_historico after insert or delete on public.lead_historico
  for each row execute function public.registrar_atividade();
create trigger ativ_mensagens_leads after update on public.mensagens_leads
  for each row execute function public.registrar_atividade();

revoke execute on function public.lead_antes_de_mudar(), public.lead_registrar_etapa(), public.lead_registrar_contato()
  from public, anon, authenticated;
