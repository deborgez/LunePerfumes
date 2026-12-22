'use client';

import { useState } from 'react';
import { IconDownload, IconReportAnalytics } from '@tabler/icons-react';
import { Btn, Card, CardHeader, Select, StatCard } from '@/components/shared/ui';
import { fd, fmt, tod } from '@/lib/format';
import { mesesComMovimento, paraCsv } from '@/lib/relatorio';
import { ehPresente, resumoVendas, nomeComVolume } from '@/lib/vendasGrouping';
import type { Perfume, Venda } from '@/lib/types';

export default function RelatorioVendas({ vendas: todas, perfumes }: { vendas: Venda[]; perfumes: Perfume[] }) {
  const [mes, setMes] = useState('');
  const vendas = mes ? todas.filter((v) => v.data?.startsWith(mes)) : todas;
  const r = resumoVendas(vendas, tod());
  const nomeMes = (m: string) => `${m.slice(5)}/${m.slice(0, 4)}`;

  function exportar() {
    const linhas: (string | number)[][] = [
      ['Data', 'Comprador', 'Recebedor', 'Perfume', 'Qtd', 'Modalidade', 'Parcela', 'Vencimento', 'Valor', 'Situação', 'Vendedor'],
      ...vendas.map((v) => [
        fd(v.data),
        v.cliente || '',
        v.recebedor || '',
        nomeComVolume(perfumes.find((p) => p.id === v.perf_id)),
        v.qty,
        ehPresente(v) ? 'Presente' : v.tipo === 'avista' ? 'À vista' : 'A prazo',
        v.parcela_num ? `${v.parcela_num} de ${v.parcela_total}` : '',
        v.venc ? fd(v.venc) : '',
        v.receita_valor,
        v.status === 'pago' ? 'Recebido' : 'Em aberto',
        v.vendedor || '',
      ]),
      [],
      ['Vendas feitas', r.compras],
      ['Presentes', r.presentes],
      ['Total vendido', r.vendido],
      ['Recebido', r.recebido],
      ['A receber', r.aReceber],
      ['Vencido', r.vencido],
    ];
    const url = URL.createObjectURL(new Blob([paraCsv(linhas)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `lune-vendas-${mes || 'ate-' + tod()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="mt-3">
      <CardHeader
        title="Relatório de vendas"
        icon={<IconReportAnalytics size={17} />}
        action={
          <Btn size="sm" onClick={exportar}>
            <IconDownload size={16} /> Exportar
          </Btn>
        }
      />
      <Select aria-label="Período do relatório" value={mes} onChange={(e) => setMes(e.target.value)} className="mb-3 !py-[7px] !pr-8 !text-xs">
        <option value="">Todo o período</option>
        {mesesComMovimento(todas, []).map((m) => (
          <option key={m} value={m}>
            {nomeMes(m)}
          </option>
        ))}
      </Select>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard label="Vendas feitas" value={String(r.compras)} icon={null} sub={`${r.unidades} unidades, com presentes`} />
        <StatCard label="Total vendido" value={fmt(r.vendido)} icon={null} sub="à vista e a prazo" />
        <StatCard label="Recebido" value={fmt(r.recebido)} icon={null} sub="já pago" color="green" />
        <StatCard label="A receber" value={fmt(r.aReceber)} icon={null} sub="em aberto" color="amber" />
        <StatCard label="Vencido" value={fmt(r.vencido)} icon={null} sub="parte do que está a receber" color="red" />
        <StatCard label="Presentes" value={String(r.presentes)} icon={null} sub="sem valor cobrado" color="purple" />
      </div>
    </Card>
  );
}
