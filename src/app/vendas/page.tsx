'use client';

import { useState } from 'react';
import { IconPlus, IconReceipt, IconX } from '@tabler/icons-react';
import { useData } from '@/context/DataContext';
import { Btn, Card, Select } from '@/components/shared/ui';
import CampoBusca from '@/components/shared/CampoBusca';
import BaixaModal from '@/components/shared/BaixaModal';
import VendaForm from '@/components/vendas/VendaForm';
import ComprasList from '@/components/vendas/ComprasList';
import RelatorioVendas from '@/components/vendas/RelatorioVendas';
import { fmt, tod } from '@/lib/format';
import { buscar } from '@/lib/relatorio';
import { listarCompras, type Situacao } from '@/lib/vendasGrouping';
import type { Venda } from '@/lib/types';

type Aba = Situacao | 'relatorio';

export default function VendasPage() {
  const { vendas, perfumes, deleteVendaCompra } = useData();
  const [baixaOpen, setBaixaOpen] = useState(false);
  const [baixaVenda, setBaixaVenda] = useState<Venda | null>(null);
  const [nova, setNova] = useState(false);
  const [aba, setAba] = useState<Aba>('receber');
  const [busca, setBusca] = useState('');
  const [mes, setMes] = useState('');

  function openBaixa(v: Venda) {
    setBaixaVenda(v);
    setBaixaOpen(true);
  }

  const compras = listarCompras(vendas, perfumes);
  const meses = [...new Set(compras.map((c) => c.data.slice(0, 7)))].sort().reverse();
  const aReceber = compras.reduce((s, c) => s + c.aberto, 0);

  const filtradas = buscar(
    compras.filter((c) => c.situacao === aba && (!mes || c.data.startsWith(mes))),
    busca,
    (c) => [c.clienteNome, c.perfumeNome, c.vendedor, c.recebedor]
  ).sort((a, b) =>
    // A receber: a mais atrasada primeiro. Demais: a mais recente primeiro.
    aba === 'receber' ? (a.proximoVenc || '9999').localeCompare(b.proximoVenc || '9999') : b.data.localeCompare(a.data)
  );

  const soma = (f: (c: (typeof filtradas)[number]) => number) => filtradas.reduce((s, c) => s + f(c), 0);
  const hoje = tod();
  const vencido = soma((c) =>
    c.itens.filter((v) => v.status === 'pendente' && v.venc && v.venc < hoje).reduce((s, v) => s + v.receita_valor, 0)
  );
  const totais: [string, string][] =
    aba === 'receber'
      ? [
          ['Total a receber', fmt(soma((c) => c.aberto))],
          ['Desse total, vencido', fmt(vencido)],
          ['Compras', String(filtradas.length)],
        ]
      : aba === 'paga'
        ? [
            ['Total recebido', fmt(soma((c) => c.total))],
            ['Compras', String(filtradas.length)],
          ]
        : [
            ['Presentes', String(filtradas.length)],
            ['Unidades', String(soma((c) => c.qty))],
          ];

  const abas: { id: Aba; rotulo: string }[] = [
    { id: 'receber', rotulo: `A receber · ${fmt(aReceber)}` },
    { id: 'paga', rotulo: 'Pagas' },
    { id: 'presente', rotulo: 'Presentes' },
    { id: 'relatorio', rotulo: 'Relatório' },
  ];

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Btn variant={nova ? 'default' : 'primary'} onClick={() => setNova((n) => !n)}>
          {nova ? <IconX size={16} /> : <IconPlus size={16} />} {nova ? 'Fechar' : 'Nova venda'}
        </Btn>
      </div>
      {nova && (
        <div className="mb-3">
          <VendaForm />
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Situação das vendas">
        {abas.map((a) => (
          <Btn key={a.id} size="sm" variant={aba === a.id ? 'primary' : 'default'} aria-pressed={aba === a.id} onClick={() => setAba(a.id)}>
            {a.rotulo}
          </Btn>
        ))}
      </div>

      {aba === 'relatorio' ? (
        <RelatorioVendas vendas={vendas} perfumes={perfumes} />
      ) : (
        <Card>
          <div className="flex flex-col gap-x-2.5 md:flex-row">
            <div className="flex-1">
              <CampoBusca value={busca} onChange={setBusca} placeholder="Buscar cliente, perfume ou vendedor..." />
            </div>
            <Select aria-label="Mês da venda" value={mes} onChange={(e) => setMes(e.target.value)} className="mb-3">
              <option value="">Todos os meses</option>
              {meses.map((m) => (
                <option key={m} value={m}>
                  {m.slice(5)}/{m.slice(0, 4)}
                </option>
              ))}
            </Select>
          </div>

          {filtradas.length ? (
            <ComprasList compras={filtradas} onReceber={openBaixa} onExcluir={deleteVendaCompra} />
          ) : (
            <p className="py-6 text-center text-[13px] text-[var(--text-hint)]">
              <IconReceipt size={22} className="mx-auto mb-1.5" />
              {busca || mes ? 'Nada encontrado.' : 'Nenhuma venda aqui.'}
            </p>
          )}

          <div className="mt-2 rounded-lg border border-[var(--border)] bg-[var(--surface2)] p-3 text-[13px]">
            {totais.map(([rotulo, valor]) => (
              <div key={rotulo} className="flex justify-between py-0.5">
                <span className="text-[var(--text-muted)]">{rotulo}</span>
                <span className="font-semibold text-[var(--text)]">{valor}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <BaixaModal open={baixaOpen} onClose={() => setBaixaOpen(false)} venda={baixaVenda} perfumes={perfumes} />
    </div>
  );
}
