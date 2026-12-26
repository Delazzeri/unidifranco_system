-- Lista de aparelhos visível para toda a equipe (pedido do usuário, 26/12/2026). Incluir e remover: só os próprios.
-- As chaves de criptografia (p256dh, auth) não são lidas pela API: só o servidor (chave secreta) usa.
drop policy proprias on public.push_inscricoes;
create policy ler_equipe on public.push_inscricoes for select to authenticated
  using ((select public.usuario_ativo()));
create policy incluir_proprias on public.push_inscricoes for insert to authenticated
  with check (usuario_id = (select auth.uid()) and (select public.usuario_ativo()));
create policy apagar_proprias on public.push_inscricoes for delete to authenticated
  using (usuario_id = (select auth.uid()) and (select public.usuario_ativo()));

revoke select on public.push_inscricoes from authenticated;
grant select (id, usuario_id, endpoint, aparelho, criado_em, ultimo_envio_em) on public.push_inscricoes to authenticated;
