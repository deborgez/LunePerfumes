-- SEGURANÇA, PARTE 1 de 2: libera o acesso para usuários com login.
-- Rode no SQL Editor do Supabase ANTES de publicar o app com tela de login.
-- Não remove nada: o app atual continua funcionando normalmente.
--
-- No painel, em Authentication:
--   1. Desative "Allow new users to sign up" e "Allow anonymous sign-ins".
--      Sem isso, qualquer pessoa cria uma conta e acessa todos os dados.
--   2. Confira em Users se só existem contas que você reconhece.
--   3. Crie um usuário (Add user) para cada pessoa que usa o sistema.

begin;

do $$
declare
  t text;
begin
  foreach t in array array['essencias', 'insumos', 'perfumes', 'clientes', 'vendas', 'vendedores', 'lancamentos']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "authenticated full access" on public.%I', t);
    execute format(
      'create policy "authenticated full access" on public.%I for all to authenticated '
      'using (coalesce((auth.jwt() ->> ''is_anonymous'')::boolean, false) = false) '
      'with check (coalesce((auth.jwt() ->> ''is_anonymous'')::boolean, false) = false)',
      t
    );
  end loop;
end $$;

commit;
