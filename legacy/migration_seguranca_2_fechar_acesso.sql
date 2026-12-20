-- SEGURANÇA, PARTE 2 de 2: fecha o acesso de quem não fez login.
-- Rode DEPOIS da parte 1 e DEPOIS de publicar o app com login e conseguir entrar.
--
-- Quem não tem login passa a ler apenas as colunas do catálogo em "perfumes".
-- A tabela "keepalive" (rotina diária no GitHub) fica como está.

begin;

-- Trava: não fecha nada se a parte 1 não tiver sido aplicada.
do $$
begin
  if (select count(*) from pg_policies
      where schemaname = 'public' and policyname = 'authenticated full access') < 7 then
    raise exception 'Rode antes o script migration_seguranca_1_login.sql';
  end if;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array['essencias', 'insumos', 'perfumes', 'clientes', 'vendas', 'vendedores', 'lancamentos']
  loop
    execute format('drop policy if exists "anon full access" on public.%I', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Catálogo público.
grant select (id, nome, marca, genero, preco, tipo) on public.perfumes to anon;
drop policy if exists "catalogo publico" on public.perfumes;
create policy "catalogo publico" on public.perfumes for select to anon using (true);

notify pgrst, 'reload schema';

commit;
