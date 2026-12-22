'use client';

import { useState } from 'react';
import { IconHistory, IconCash, IconMinus, IconTrendingUp, IconPlus, IconTrash, IconDownload, IconEdit } from '@tabler/icons-react';
import { useData } from '@/context/DataContext';
import { StatCard, Card, CardHeader, Badge, Select, Btn } from '@/components/shared/ui';
import LancamentoModal from '@/components/caixa/LancamentoModal';
import { fd, fmt, tod } from '@/lib/format';
import { ehPresente, nomeComVolume } from '@/lib/vendasGrouping';
import { mesesComMovimento, paraCsv } from '@/lib/relatorio';
import type { Lancamento } from '@/lib/types';

type Filtro = 'todos' | 'avista' | 'prazo' | 'pago' | 'pendente';

export default function CaixaPage() {
  const { vendas: todasVendas, perfumes, lancamentos: todosLancamentos, deleteLancamento } = useData();
  const [mes, setMes] = useState('');
  const [editando, setEditando] = useState<Lancamento | null>(null);
  const vendas = mes ? todasVendas.filter((v) => v.data?.startsWith(mes)) : todasVendas;
  const lancamentos = mes ? todosLancamentos.filter((l) => l.data?.startsWith(mes)) : todosLancamentos;
  const nomeMes = (m: string) => `${m.slice(5)}/${m.slice(0, 4)}`;
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [lancamentoModalOpen, setLancamentoModalOpen] = useState(false);

  let cx = 0,
    lu = 0,
    cu = 0;
  vendas
    .filter((v) => v.status === 'pago')
    .forEach((v) => {
      cx += v.receita_valor || 0;
      lu += v.lucro_valor || 0;
      cu += v.custo_valor || 0;
    });

  let entradas = 0,
    despesas = 0;
  lancamentos.forEach((l) => {
    if (l.tipo === 'entrada') entradas += l.valor || 0;
    else despesas += l.valor || 0;
  });
  cx += entradas - despesas;
  lu += entradas - despesas;

  async function handleDeleteLancamento(id: number) {
    if (!confirm('Excluir este lançamento?')) return;
    await deleteLancamento(id);
  }

  const lista = vendas.filter((v) => {
    if (filtro === 'avista') return v.tipo === 'avista';
    if (filtro === 'prazo') return v.tipo === 'prazo';
    if (filtro === 'pago') return v.status === 'pago';
    if (filtro === 'pendente') return v.status === 'pendente';
    return true;
  });

  function exportar() {
    const linhas: (string | number)[][] = [
      ['Data', 'Tipo', 'Cliente / descrição', 'Perfume', 'Qtd', 'Parcela', 'Vencimento', 'Valor', 'Situação', 'Vendedor'],
      ...lista.map((v) => [
        fd(v.data),
        ehPresente(v) ? 'Presente' : v.tipo === 'avista' ? 'Venda à vista' : 'Venda a prazo',
        v.cliente || '',
        nomeComVolume(perfumes.find((p) => p.id === v.perf_id)),
        v.qty,
        v.parcela_num ? `${v.parcela_num} de ${v.parcela_total}` : '',
        v.venc ? fd(v.venc) : '',
        v.receita_valor,
        v.status === 'pago' ? 'Recebido' : 'Em aberto',
        v.vendedor || '',
      ]),
      // Lançamentos entram só sem filtro de situação ou modalidade.
      ...(filtro === 'todos' ? lancamentos : []).map((l) => [
        fd(l.data),
        l.tipo === 'entrada' ? 'Entrada' : 'Despesa',
        l.descricao || '',
        '',
        '',
        '',
        '',
        l.tipo === 'entrada' ? l.valor : -l.valor,
        '',
        '',
      ]),
    ];
    const url = URL.createObjectURL(new Blob([paraCsv(linhas)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `lune-caixa-${mes || 'ate-' + tod()}${filtro === 'todos' ? '' : '-' + filtro}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Select aria-label="Período" value={mes} onChange={(e) => setMes(e.target.value)} className="!py-[7px] !pr-8 !text-xs">
          <option value="">Todo o período</option>
          {mesesComMovimento(todasVendas, todosLancamentos).map((m) => (
            <option key={m} value={m}>
              {nomeMes(m)}
            </option>
          ))}
        </Select>
        <Btn size="sm" onClick={exportar}>
          <IconDownload size={16} /> Exportar planilha
        </Btn>
      </div>
      {mes && (
        <p className="mb-2.5 text-[11px] text-[var(--text-hint)]">
          Mostrando {nomeMes(mes)}. As vendas entram no mês em que foram registradas, mesmo que a parcela tenha sido paga depois.
        </p>
      )}
      <div className="mb-3.5 grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard label={mes ? 'Saldo do período' : 'Total em caixa'} value={fmt(cx)} icon={<IconCash size={14} />} sub="vendas pagas + lançamentos" color="green" />
        <StatCard label="Custo acumulado" value={fmt(cu)} icon={<IconMinus size={14} />} sub="insumos consumidos" color="red" />
        <StatCard label="Lucro líquido" value={fmt(lu)} icon={<IconTrendingUp size={14} />} sub="receita − custo − despesas" color="purple" />
      </div>

      <Card className="mb-3.5">
        <CardHeader
          title="Lançamentos"
          icon={<IconCash size={17} />}
          action={
            <Btn variant="primary" size="sm" onClick={() => { setEditando(null); setLancamentoModalOpen(true); }}>
              <IconPlus size={16} /> Novo
            </Btn>
          }
        />
        {!lancamentos.length ? (
          <p className="py-5 text-center text-[13px] text-[var(--text-hint)]">Nenhum lançamento manual</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr>
                  {['Data', 'Tipo', 'Descrição', 'Valor', 'Ações'].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap border-b border-[var(--border)] bg-[var(--tbl-head)] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-[var(--text-hint)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lancamentos.map((l) => (
                  <tr key={l.id} className="border-b border-[var(--tbl-border)] last:border-0 hover:bg-[var(--tbl-hover)]">
                    <td className="px-3 py-2.5 text-[var(--text)]">{fd(l.data)}</td>
                    <td className="px-3 py-2.5">
                      <Badge color={l.tipo === 'entrada' ? 'green' : 'red'}>{l.tipo === 'entrada' ? 'Entrada' : 'Despesa'}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--text)]">{l.descricao || '—'}</td>
                    <td className="px-3 py-2.5 font-semibold" style={{ color: l.tipo === 'entrada' ? 'var(--green)' : 'var(--red)' }}>
                      {l.tipo === 'entrada' ? '+' : '−'} {fmt(l.valor)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Btn size="xs" className="mr-1.5" aria-label="Editar lançamento" onClick={() => { setEditando(l); setLancamentoModalOpen(true); }}>
                        <IconEdit size={14} />
                      </Btn>
                      <Btn size="xs" variant="danger" onClick={() => handleDeleteLancamento(l.id)}>
                        <IconTrash size={14} />
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Histórico"
          icon={<IconHistory size={17} />}
          action={
            <Select value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)} className="!py-[7px] !pr-8 !text-xs">
              <option value="todos">Todos</option>
              <option value="avista">À vista</option>
              <option value="prazo">A prazo</option>
              <option value="pago">Pagos</option>
              <option value="pendente">Pendentes</option>
            </Select>
          }
        />

        {/* Desktop table */}
        <div className="hidden overflow-x-auto rounded-lg border border-[var(--border)] md:block">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                {['Data', 'Perfume', 'Qtd', 'Tipo', 'Cliente', 'Receita', 'Custo', 'Lucro', 'Status'].map((h) => (
                  <th
                    key={h}
                    className="whitespace-nowrap border-b border-[var(--border)] bg-[var(--tbl-head)] px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-[var(--text-hint)]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!lista.length ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-[13px] text-[var(--text-hint)]">
                    Nenhuma venda
                  </td>
                </tr>
              ) : (
                lista.map((v) => {
                  const p = perfumes.find((p) => p.id === v.perf_id);
                  return (
                    <tr key={v.id} className="border-b border-[var(--tbl-border)] last:border-0 hover:bg-[var(--tbl-hover)]">
                      <td className="px-3 py-2.5 text-[var(--text)]">{fd(v.data)}</td>
                      <td className="px-3 py-2.5 text-[var(--text)]">
                        <strong>{nomeComVolume(p)}</strong>
                        {v.parcela_num && v.parcela_total ? (
                          <div className="mt-0.5 text-[11px] text-[var(--text-hint)]">Parcela {v.parcela_num}/{v.parcela_total}</div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{v.qty}</td>
                      <td className="px-3 py-2.5">
                        <Badge color={ehPresente(v) ? 'purple' : v.tipo === 'avista' ? 'green' : 'amber'}>{ehPresente(v) ? 'Presente' : v.tipo === 'avista' ? 'À vista' : 'A prazo'}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{v.cliente || '—'}</td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{fmt(v.receita_valor)}</td>
                      <td className="px-3 py-2.5" style={{ color: 'var(--red)' }}>
                        {fmt(v.custo_valor)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold" style={{ color: v.lucro_valor >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {fmt(v.lucro_valor)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge color={v.status === 'pago' ? 'green' : 'red'}>{v.status === 'pago' ? 'Pago' : 'Pendente'}</Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile list */}
        <div className="md:hidden">
          {!lista.length ? (
            <p className="py-5 text-center text-[13px] text-[var(--text-hint)]">Nenhuma venda</p>
          ) : (
            lista.map((v) => {
              const p = perfumes.find((p) => p.id === v.perf_id);
              return (
                <div key={v.id} className="mb-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow)]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[var(--text)]">{nomeComVolume(p)}</div>
                      <div className="mt-[3px] text-xs text-[var(--text-muted)]">
                        {fd(v.data)}
                        {v.cliente ? ` · ${v.cliente}` : ''}
                        {v.parcela_num && v.parcela_total ? ` · Parcela ${v.parcela_num}/${v.parcela_total}` : ''}
                      </div>
                    </div>
                    <Badge color={v.status === 'pago' ? 'green' : 'amber'}>{v.status === 'pago' ? 'Pago' : 'Pendente'}</Badge>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                    <div>
                      <div className="text-[11px] text-[var(--text-hint)]">Receita</div>
                      <div className="mt-[1px] text-[13px] font-medium" style={{ color: 'var(--green)' }}>
                        {fmt(v.receita_valor)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-hint)]">Custo</div>
                      <div className="mt-[1px] text-[13px] font-medium" style={{ color: 'var(--red)' }}>
                        {fmt(v.custo_valor)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-hint)]">Lucro</div>
                      <div className="mt-[1px] text-[13px] font-medium" style={{ color: v.lucro_valor >= 0 ? 'var(--green)' : 'var(--red)' }}>
                        {fmt(v.lucro_valor)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-hint)]">Tipo</div>
                      <div className="mt-[1px]">
                        <Badge color={ehPresente(v) ? 'purple' : v.tipo === 'avista' ? 'green' : 'amber'}>{ehPresente(v) ? 'Presente' : v.tipo === 'avista' ? 'À vista' : 'A prazo'}</Badge>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <LancamentoModal open={lancamentoModalOpen} onClose={() => setLancamentoModalOpen(false)} editing={editando} />
    </div>
  );
}
