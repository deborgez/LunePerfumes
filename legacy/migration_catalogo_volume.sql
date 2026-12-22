-- O catálogo público passa a saber o volume sem depender do nome do perfume.
grant select (ml) on public.perfumes to anon;
notify pgrst, 'reload schema';
