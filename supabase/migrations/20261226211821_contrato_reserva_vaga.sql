-- Contrato (obrigatório) e declaração de reserva de vaga (opcional): tipos de documento fixos,
-- achados pelo papel (ícones na ficha). O nome continua editável; papel não muda e o tipo não é excluído.
alter table public.tipos_documento
  add column papel text unique check (papel in ('contrato', 'reserva_vaga'));

insert into public.tipos_documento (nome, obrigatorio, papel) values
  ('Contrato', false, 'contrato'),
  ('Declaração de reserva de vaga', false, 'reserva_vaga');

-- Contrato exigido em todos os cursos: fica pendente até ser anexado (ficha, Acompanhamento, sino).
with e as (
  insert into public.exigencias (nome, todos_cursos) values ('Contrato', true) returning id
)
insert into public.exigencia_documentos (exigencia_id, tipo_id)
select e.id, t.id from e, public.tipos_documento t where t.papel = 'contrato';

create function public.proteger_tipo_fixo() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.papel is not null and (tg_op = 'DELETE' or new.papel is distinct from old.papel) then
    raise exception 'Este documento é fixo do sistema (%).', old.nome using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke execute on function public.proteger_tipo_fixo() from public, anon, authenticated;

create trigger tipos_documento_fixos before update or delete on public.tipos_documento
  for each row execute function public.proteger_tipo_fixo();
