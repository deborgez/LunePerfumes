-- Recebedor da venda: quem recebe o perfume (e aparece na etiqueta) quando é outra
-- pessoa que o comprador. Vazio = o próprio comprador.
-- Rode no SQL Editor do Supabase ANTES de publicar a versão do app com o campo Recebedor.
-- O app atual continua funcionando depois de rodar.

begin;

alter table public.vendas add column if not exists recebedor text;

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
      recebedor = linha.recebedor,
      status = linha.status, venc = linha.venc,
      receita_valor = linha.receita_valor, lucro_valor = linha.lucro_valor
    where id = linha.id;
    r_vendas := r_vendas || to_jsonb(linha);
  end loop;

  for item in select * from jsonb_array_elements(p_inserir)
  loop
    linha := jsonb_populate_record(null::public.vendas, item);
    insert into public.vendas (
      perf_id, qty, tipo, cliente, cliente_id, vendedor, vendedor_id, recebedor, data, status, venc,
      parcela_num, parcela_total, receita_valor, custo_valor, lucro_valor, created_at
    ) values (
      linha.perf_id, linha.qty, linha.tipo, linha.cliente, linha.cliente_id, linha.vendedor,
      linha.vendedor_id, linha.recebedor, linha.data, linha.status, linha.venc, linha.parcela_num,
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

notify pgrst, 'reload schema';

commit;
