-- Etapa 3 da expansão: cada parcela de boleto pode estar ligada a uma cobrança do Asaas (baixa automática pelo aviso).
alter table public.parcelas
  add column asaas_id text unique check (asaas_id ~ '^pay_[A-Za-z0-9_]+$'),
  add column asaas_link text check (asaas_link ~ '^https://'),
  -- Tarifa do Asaas, conhecida quando o boleto é pago.
  add column tarifa numeric(10,2) check (tarifa >= 0);
alter table public.parcelas
  alter column valor_liquido set expression as (round(valor * (1 - coalesce(taxa, 0) / 100), 2) - coalesce(tarifa, 0));

-- Parcela com boleto em aberto no Asaas não some (editar pagamento ou excluir aluno): o boleto continuaria valendo.
create function public.proteger_boleto_asaas() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.asaas_id is not null and old.pago_em is null then
    raise exception 'boleto_asaas_aberto' using errcode = 'P0001';
  end if;
  return old;
end $$;
revoke execute on function public.proteger_boleto_asaas() from public, anon, authenticated;
create trigger proteger_boleto_asaas before delete on public.parcelas
  for each row execute function public.proteger_boleto_asaas();

-- Grava nas parcelas a situação que veio do Asaas. asaas_id nulo = desligar (boleto cancelado).
create function public.aplicar_asaas(itens jsonb) returns int
language plpgsql security invoker set search_path = '' as $$
declare n int;
begin
  update public.parcelas p set
    asaas_id = i.asaas_id, asaas_link = i.asaas_link, tarifa = i.tarifa,
    vencimento = coalesce(i.vencimento, p.vencimento), pago_em = i.pago_em,
    conferir = case when i.asaas_id is null then p.conferir else false end
  from jsonb_to_recordset(itens) as i(id uuid, asaas_id text, asaas_link text, tarifa numeric, vencimento date, pago_em date)
  where p.id = i.id
    and (p.asaas_id, p.asaas_link, p.tarifa, p.vencimento, p.pago_em)
      is distinct from (i.asaas_id, i.asaas_link, i.tarifa, coalesce(i.vencimento, p.vencimento), i.pago_em);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.aplicar_asaas(jsonb) from public, anon;
grant execute on function public.aplicar_asaas(jsonb) to authenticated, service_role;
grant update (asaas_id, asaas_link, tarifa, vencimento) on public.parcelas to authenticated;
-- O aviso do Asaas chega sem usuário logado: só o servidor grava, e só estas colunas.
grant update (asaas_id, asaas_link, tarifa, vencimento, pago_em, conferir) on public.parcelas to service_role;

create or replace view public.parcelas_lista with (security_invoker = true) as
select x.id, x.aluno_id, x.numero, x.valor, x.valor_liquido, x.taxa, x.vencimento, x.pago_em,
  p.forma, p.parcelas as total, a.nome, a.matricula_numero, a.telefone,
  case
    when x.pago_em is not null then 'paga'
    when not exists (select 1 from public.matriculas m where m.aluno_id = x.aluno_id and m.status <> 'cancelado') then 'cancelada'
    when x.conferir then 'conferir'
    when x.vencimento is null then 'sem_data'
    when x.vencimento < public.hoje_br() then 'atrasada'
    else 'aberta' end as situacao,
  x.asaas_id, x.asaas_link
from public.parcelas x
join public.pagamentos p on p.id = x.pagamento_id
join public.alunos a on a.id = x.aluno_id;
