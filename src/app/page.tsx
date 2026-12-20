'use client';

import { IconCash, IconClock, IconTrendingUp, IconChartBar, IconDroplet, IconCrown, IconAlertTriangle } from '@tabler/icons-react';
import { useData } from '@/context/DataContext';
import { StatCard, Card, CardHeader } from '@/components/shared/ui';
import RevenueChart from '@/components/dashboard/RevenueChart';
import SalesChart from '@/components/dashboard/SalesChart';
import TopClientes from '@/components/dashboard/TopClientes';
import TopVendedores from '@/components/dashboard/TopVendedores';
import { fmt } from '@/lib/format';
import Cobrancas from '@/components/dashboard/Cobrancas';
import StockBars from '@/components/dashboard/StockBars';
import { ESSENCIA_ESTOQUE_BAIXO_ML, ESSENCIA_ESTOQUE_REF, INSUMO_ESTOQUE_BAIXO, sortByEstoqueAsc } from '@/lib/business';
import { GENEROS, GENERO_LABEL } from '@/lib/genero';
import { contarVendasDistintas } from '@/lib/vendasGrouping';

export default function DashboardPage() {
  const { vendas, perfumes, clientes, vendedores, lancamentos, essencias, insumos } = useData();
  const essenciasBaixas = sortByEstoqueAsc(essencias.filter((e) => e.estoque < ESSENCIA_ESTOQUE_BAIXO_ML));
  const insumosBaixos = sortByEstoqueAsc(insumos.filter((i) => i.estoque < INSUMO_ESTOQUE_BAIXO));
  const porGenero = GENEROS.map((g) => ({
    genero: g,
    label: GENERO_LABEL[g],
    qtd: perfumes.filter((p) => p.genero === g).length,
  }));

  let cx = 0,
    lu = 0,
    pend = 0,
    tot = 0;
  vendas.forEach((v) => {
    tot += v.receita_valor || 0;
    if (v.status === 'pago') {
      cx += v.receita_valor || 0;
      lu += v.lucro_valor || 0;
    } else {
      pend += v.receita_valor || 0;
    }
  });
  lancamentos.forEach((l) => {
    const sinal = l.tipo === 'entrada' ? 1 : -1;
    cx += sinal * (l.valor || 0);
    lu += sinal * (l.valor || 0);
  });

  return (
    <div>
      <div className="mb-3.5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Caixa"
          value={fmt(cx)}
          icon={<IconCash size={14} />}
          sub={`${vendas.filter((v) => v.status === 'pago').length} vendas pagas + lançamentos`}
          color="green"
        />
        <StatCard
          label="A receber"
          value={fmt(pend)}
          icon={<IconClock size={14} />}
          sub={`${vendas.filter((v) => v.status === 'pendente').length} pendentes`}
          color="amber"
        />
        <StatCard label="Lucro" value={fmt(lu)} icon={<IconTrendingUp size={14} />} sub="vendas pagas" color="purple" />
        <StatCard label="Faturamento" value={fmt(tot)} icon={<IconChartBar size={14} />} sub={`${contarVendasDistintas(vendas)} vendas`} />
      </div>

      <Card className="mb-3.5">
        <CardHeader title="Parcelas vencidas" icon={<IconAlertTriangle size={17} />} />
        <Cobrancas vendas={vendas} clientes={clientes} />
      </Card>

      {(essenciasBaixas.length > 0 || insumosBaixos.length > 0) && (
        <Card className="mb-3.5">
          <CardHeader title="Estoque baixo" icon={<IconAlertTriangle size={17} />} />
          <div className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
            {[
              { titulo: 'Essências', itens: essenciasBaixas, tipo: 'ml', ref: ESSENCIA_ESTOQUE_REF },
              { titulo: 'Insumos', itens: insumosBaixos, tipo: undefined, ref: undefined },
            ].map((g) =>
              !g.itens.length ? null : (
                <div key={g.titulo}>
                  <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-hint)]">
                    {g.titulo} ({g.itens.length})
                  </div>
                  <StockBars list={g.itens.slice(0, 5)} forceTipo={g.tipo} refValue={g.ref} />
                </div>
              )
            )}
          </div>
        </Card>
      )}

      <Card className="mb-3.5">
        <CardHeader title="Perfumes cadastrados" icon={<IconDroplet size={17} />} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {porGenero.map((g) => (
            <StatCard key={g.genero} label={g.label} value={g.qtd.toString()} icon={<IconDroplet size={14} />} sub="cadastrados" />
          ))}
          <StatCard label="Total" value={perfumes.length.toString()} icon={<IconDroplet size={14} />} sub="perfumes" color="purple" />
        </div>
      </Card>

      <div className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card>
          <CardHeader title="Receita por mês" icon={<IconChartBar size={17} />} />
          <RevenueChart vendas={vendas} />
        </Card>
        <Card>
          <CardHeader title="Vendas por mês" icon={<IconChartBar size={17} />} />
          <SalesChart vendas={vendas} />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card>
          <CardHeader title="Top clientes" icon={<IconCrown size={17} />} />
          <TopClientes clientes={clientes} vendas={vendas} />
        </Card>
        <Card>
          <CardHeader title="Top vendedores" icon={<IconCrown size={17} />} />
          <TopVendedores vendedores={vendedores} vendas={vendas} />
        </Card>
      </div>
    </div>
  );
}
