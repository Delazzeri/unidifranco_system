-- Funções de gatilho não são chamadas pela API: tira EXECUTE de todos (gatilho dispara sem precisar dele).
revoke execute on function public.criar_perfil() from public, anon, authenticated;
revoke execute on function public.registrar_historico() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
-- usuario_ativo() é usada pelas políticas RLS de quem está logado; visitante não precisa.
revoke execute on function public.usuario_ativo() from public, anon;
grant execute on function public.usuario_ativo() to authenticated;
