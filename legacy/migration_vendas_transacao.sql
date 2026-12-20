-- Grava venda e estoque juntos: ou tudo é salvo, ou nada.
-- Rode no SQL Editor do Supabase ANTES de usar esta versão do app (inclusive no computador).
-- O app antigo continua funcionando depois de rodar.

begin;

create or replace function public.aplicar_operacao(
  p_inserir jsonb default '[]'::jsonb,
  p_atualizar jsonb default '[]'::jsonb,
  p_excluir bigint[] default '{}',
  p_estoque jsonb default '[]'::jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item jsonb;
  linha public.vendas;
  novo_estoque numeric;
  n integer;
  r_vendas jsonb := '[]'::jsonb;
  r_essencias jsonb := '[]'::jsonb;
  r_insumos jsonb := '[]'::jsonb;
begin
  if cardinality(p_excluir) > 0 then
    delete from public.vendas where id = any(p_excluir);
    get diagnostics n = row_count;
    if n <> cardinality(p_excluir) then
      raise exception 'Esta venda já foi alterada em outro aparelho. Atualize a página.';
    end if;
  end if;

  for item in select * from jsonb_array_elements(p_atualizar)
  loop
    select * into linha from public.vendas where id = (item ->> 'id')::bigint for update;
    if not found then
      raise exception 'Esta venda já foi alterada em outro aparelho. Atualize a página.';
    end if;
    -- Só os campos enviados mudam.
    linha := jsonb_populate_record(linha, item - 'id');
    update public.vendas set
      perf_id = linha.perf_id, qty = linha.qty,
      cliente = linha.cliente, cliente_id = linha.cliente_id,
      vendedor = linha.vendedor, vendedor_id = linha.vendedor_id,
      status = linha.status, venc = linha.venc,
      receita_valor = linha.receita_valor, lucro_valor = linha.lucro_valor
    where id = linha.id;
    r_vendas := r_vendas || to_jsonb(linha);
  end loop;

  for item in select * from jsonb_array_elements(p_inserir)
  loop
    linha := jsonb_populate_record(null::public.vendas, item);
    insert into public.vendas (
      perf_id, qty, tipo, cliente, cliente_id, vendedor, vendedor_id, data, status, venc,
      parcela_num, parcela_total, receita_valor, custo_valor, lucro_valor, created_at
    ) values (
      linha.perf_id, linha.qty, linha.tipo, linha.cliente, linha.cliente_id, linha.vendedor,
      linha.vendedor_id, linha.data, linha.status, linha.venc, linha.parcela_num,
      linha.parcela_total, linha.receita_valor, linha.custo_valor, linha.lucro_valor,
      coalesce(linha.created_at, now())
    ) returning * into linha;
    r_vendas := r_vendas || to_jsonb(linha);
  end loop;

  -- Soma sobre o valor atual do banco, não sobre o que o aparelho tinha carregado.
  for item in select * from jsonb_array_elements(p_estoque)
  loop
    if item ->> 'tipo' = 'essencia' then
      update public.essencias set estoque = estoque + (item ->> 'delta')::numeric
        where id = (item ->> 'id')::bigint returning estoque into novo_estoque;
      if found then
        r_essencias := r_essencias || jsonb_build_object('id', (item ->> 'id')::bigint, 'estoque', novo_estoque);
      end if;
    else
      update public.insumos set estoque = estoque + (item ->> 'delta')::numeric
        where id = (item ->> 'id')::bigint returning estoque into novo_estoque;
      if found then
        r_insumos := r_insumos || jsonb_build_object('id', (item ->> 'id')::bigint, 'estoque', novo_estoque);
      end if;
    end if;
  end loop;

  return jsonb_build_object('vendas', r_vendas, 'essencias', r_essencias, 'insumos', r_insumos);
end $$;

revoke all on function public.aplicar_operacao(jsonb, jsonb, bigint[], jsonb) from public, anon;
grant execute on function public.aplicar_operacao(jsonb, jsonb, bigint[], jsonb) to authenticated;

-- Correção única: recebimentos parciais antigos ficaram com data de criação própria
-- e apareciam como uma compra separada. Voltam a pertencer à compra original.
update public.vendas p
set created_at = (
  select min(o.created_at) from public.vendas o
  where o.perf_id = p.perf_id and o.cliente_id is not distinct from p.cliente_id
    and o.qty = p.qty and o.tipo = 'prazo' and o.venc = p.venc
    and o.parcela_num is not distinct from p.parcela_num
    and o.parcela_total is not distinct from p.parcela_total
    and o.created_at < p.created_at and o.data < p.data
)
where p.tipo = 'prazo' and p.status = 'pago' and p.created_at < '2026-12-21'
  and exists (
    select 1 from public.vendas o
    where o.perf_id = p.perf_id and o.cliente_id is not distinct from p.cliente_id
      and o.qty = p.qty and o.tipo = 'prazo' and o.venc = p.venc
      and o.parcela_num is not distinct from p.parcela_num
      and o.parcela_total is not distinct from p.parcela_total
      and o.created_at < p.created_at and o.data < p.data
  );

notify pgrst, 'reload schema';

commit;
