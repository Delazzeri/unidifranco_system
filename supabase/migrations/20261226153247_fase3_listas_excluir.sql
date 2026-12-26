-- Listas de Configurações: sai "desativar", entra "excluir". Item ligado a uma ficha não sai:
-- as chaves estrangeiras (sem cascade) barram, e a tela explica onde ele é usado.
grant delete on public.polos, public.vendedores, public.origens, public.instituicoes_certificadoras,
  public.habilitacoes, public.tipos_documento, public.exigencias to authenticated;

-- Itens desativados: os que não estão em uso saem; os em uso voltam a aparecer.
delete from public.origens o where not ativo and not exists (select 1 from public.alunos a where a.origem_id = o.id);
delete from public.polos p where not ativo and not exists (select 1 from public.matriculas m where m.polo_id = p.id);
delete from public.vendedores v where not ativo and not exists (select 1 from public.matriculas m where m.vendedor_id = v.id);
delete from public.instituicoes_certificadoras i where not ativo and not exists (select 1 from public.matriculas m where m.instituicao_id = i.id);
delete from public.habilitacoes h where not ativo and not exists (select 1 from public.matriculas m where m.habilitacao_id = h.id);
delete from public.exigencias where not ativo;
update public.origens set ativo = true where not ativo;
update public.polos set ativo = true where not ativo;
update public.vendedores set ativo = true where not ativo;
update public.instituicoes_certificadoras set ativo = true where not ativo;
update public.habilitacoes set ativo = true where not ativo;

-- Cadastros antigos sem a informação.
insert into public.origens (nome) values ('Sem informação') on conflict (nome) do nothing;
