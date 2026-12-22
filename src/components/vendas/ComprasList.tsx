'use client';

import { nomeComVolume } from '@/lib/vendasGrouping';
import { useState } from 'react';
import { IconCash, IconChevronDown, IconChevronUp, IconEdit, IconTag, IconTrash } from '@tabler/icons-react';
import { Badge, Btn } from '@/components/shared/ui';
import { useToast } from '@/context/ToastContext';
import { useData } from '@/context/DataContext';
import { ehOriginal } from '@/lib/business';
import { baixarEtiqueta, type ModeloEtiqueta } from '@/lib/etiqueta';
import { fd, fmt, tod } from '@/lib/format';
import type { Compra } from '@/lib/vendasGrouping';
import type { Venda } from '@/lib/types';
import VendaEditModal from './VendaEditModal';

function parcelasTexto(c: Compra) {
  if (c.parcelaTotal > 1) return `${c.parcelasPagas} de ${c.parcelaTotal} pagas`;
  if (c.situacao === 'receber' && c.aberto < c.total) return 'paga em parte';
  return c.tipo === 'avista' ? 'à vista' : 'a prazo';
}

export default function ComprasList({
  compras,
  onReceber,
  onExcluir,
}: {
  compras: Compra[];
  onReceber: (v: Venda) => void;
  onExcluir: (itens: Venda[]) => void;
}) {
  const toast = useToast();
  const { perfumes } = useData();
  const [aberta, setAberta] = useState<string | null>(null);
  const [editando, setEditando] = useState<Venda[] | null>(null);
  const hoje = tod();

  async function handleEtiqueta(c: Compra, modelo: ModeloEtiqueta) {
    try {
      // A etiqueta leva o nome de quem recebe; sem recebedor, o do comprador.
      const original = ehOriginal(perfumes.find((p) => p.id === c.perfId)?.fornecedor);
      await baixarEtiqueta(c.recebedor || c.clienteNome, c.perfumeNome, modelo, original);
    } catch {
      toast('Falha ao gerar a etiqueta', 'err');
    }
  }

  function handleExcluir(c: Compra) {
    if (!confirm(`Excluir a venda de "${nomeComVolume(perfumes.find((p) => p.id === c.perfId))}" para ${c.clienteNome}? O estoque consumido será devolvido.`)) return;
    onExcluir(c.itens);
  }

  return (
    <div>
      {compras.map((c) => {
        const expandida = aberta === c.key;
        const vencida = !!c.proximoVenc && c.proximoVenc < hoje;
        const proxima = c.itens.find((v) => v.status === 'pendente' && v.venc === c.proximoVenc) ?? c.itens.find((v) => v.status === 'pendente');
        return (
          <div key={c.key} className="border-b border-[var(--border)] last:border-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={expandida}
                onClick={() => setAberta(expandida ? null : c.key)}
                className="grid flex-1 grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 py-2.5 text-left md:grid-cols-[1.4fr_1.4fr_1fr_1fr_110px]"
              >
                <span className="text-[13px] font-semibold text-[var(--text)]">{c.clienteNome}</span>
                <span className="order-3 text-[12px] text-[var(--text-muted)] md:order-none">
                  {nomeComVolume(perfumes.find((p) => p.id === c.perfId))} ×{c.qty}
                </span>
                <span className="order-4 text-right text-[11px] text-[var(--text-hint)] md:order-none md:text-left">{parcelasTexto(c)}</span>
                <span
                  className={`order-5 text-[11px] md:order-none ${vencida ? 'font-semibold text-[var(--red)]' : 'text-[var(--text-hint)]'}`}
                >
                  {c.situacao === 'receber' ? (c.proximoVenc ? `${vencida ? 'Vencida em' : 'Vence'} ${fd(c.proximoVenc)}` : 'Sem vencimento') : fd(c.data)}
                </span>
                <span className="order-2 text-right text-[13px] font-semibold text-[var(--text)] md:order-none">
                  {c.situacao === 'presente' ? <Badge color="purple">Presente</Badge> : fmt(c.situacao === 'receber' ? c.aberto : c.total)}
                </span>
              </button>
              {c.situacao === 'receber' && proxima && (
                <Btn size="xs" variant="success" onClick={() => onReceber(proxima)}>
                  <IconCash size={14} /> Receber
                </Btn>
              )}
              <span className="text-[var(--text-hint)]" aria-hidden>
                {expandida ? <IconChevronUp size={16} /> : <IconChevronDown size={16} />}
              </span>
            </div>

            {expandida && (
              <div className="mb-2.5 rounded-lg bg-[var(--surface2)] p-3">
                <div className="mb-2 text-[11px] text-[var(--text-hint)]">
                  Vendida em {fd(c.data)}
                  {c.vendedor ? ` por ${c.vendedor}` : ''} · total {fmt(c.total)}
                </div>
                {c.recebedor && (
                  <div className="mb-2 text-[12px] text-[var(--text-muted)]">
                    Comprador: <b>{c.clienteNome}</b> · Recebedor (nome na etiqueta): <b>{c.recebedor}</b>
                  </div>
                )}
                {c.itens.map((v) => (
                  <div key={v.id} className="flex items-center gap-2.5 py-1">
                    <div className="flex-1 text-[12px] text-[var(--text-muted)]">
                      {v.parcela_num && v.parcela_total ? `Parcela ${v.parcela_num}/${v.parcela_total} · ` : ''}
                      {v.status === 'pendente' ? `vence ${fd(v.venc)}` : `lançada em ${fd(v.data)}`}
                    </div>
                    <Badge color={v.status === 'pago' ? 'green' : 'amber'}>
                      {fmt(v.receita_valor)} {v.status === 'pago' ? 'pago' : 'em aberto'}
                    </Badge>
                    {v.status === 'pendente' && (
                      <Btn size="xs" onClick={() => onReceber(v)}>
                        Receber
                      </Btn>
                    )}
                  </div>
                ))}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Btn size="xs" onClick={() => setEditando(c.itens)}>
                    <IconEdit size={14} /> Editar
                  </Btn>
                  <Btn size="xs" onClick={() => handleEtiqueta(c, 'horizontal')}>
                    <IconTag size={14} /> Etiqueta horizontal
                  </Btn>
                  <Btn size="xs" onClick={() => handleEtiqueta(c, 'vertical')}>
                    <IconTag size={14} /> Etiqueta vertical
                  </Btn>
                  <Btn size="xs" variant="danger" onClick={() => handleExcluir(c)}>
                    <IconTrash size={14} /> Excluir
                  </Btn>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <VendaEditModal itens={editando} onClose={() => setEditando(null)} />
    </div>
  );
}
