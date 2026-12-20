'use client';

import { useState } from 'react';
import { IconUsers, IconPlus, IconEdit, IconTrash } from '@tabler/icons-react';
import { useData } from '@/context/DataContext';
import CampoBusca from '@/components/shared/CampoBusca';
import { buscar } from '@/lib/relatorio';
import { Btn, Card, CardHeader, formatCPF, formatPhoneBR } from '@/components/shared/ui';
import ClienteModal from '@/components/clientes/ClienteModal';
import ClienteComprasModal from '@/components/clientes/ClienteComprasModal';
import { fmt } from '@/lib/format';
import { statsPorCliente } from '@/lib/vendasGrouping';
import type { Cliente } from '@/lib/types';

function ClienteExtras({ c }: { c: Cliente }) {
  if (!c.instagram && !c.endereco) return null;
  return (
    <div className="mt-0.5 text-[11px] text-[var(--text-hint)]">
      {[c.instagram, c.endereco].filter(Boolean).join(' · ')}
    </div>
  );
}

export default function ClientesPage() {
  const { clientes, vendas, perfumes, deleteCliente } = useData();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Cliente | null>(null);
  const [comprasCliente, setComprasCliente] = useState<Cliente | null>(null);
  const stats = statsPorCliente(vendas);

  const [busca, setBusca] = useState('');
  const lista = buscar(clientes, busca, (c) => [c.nome, c.telefone, c.cpf, c.email, c.instagram]);

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(c: Cliente) {
    setEditing(c);
    setModalOpen(true);
  }
  async function handleDelete(id: number) {
    if (!confirm('Excluir este cliente?')) return;
    await deleteCliente(id);
  }

  return (
    <div>
      <Card>
        <CardHeader
          title="Clientes"
          icon={<IconUsers size={17} />}
          action={
            <Btn variant="primary" size="sm" onClick={openNew}>
              <IconPlus size={16} /> Novo
            </Btn>
          }
        />

        <CampoBusca value={busca} onChange={setBusca} placeholder="Buscar por nome, telefone, CPF ou e-mail..." />

        {/* Desktop table */}
        <div className="hidden overflow-x-auto rounded-lg border border-[var(--border)] md:block">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                {['Nome', 'Telefone', 'CPF', 'E-mail', 'Perfumes comprados', 'Total recebido', 'Ações'].map((h) => (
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
                  <td colSpan={7} className="p-8 text-center text-[13px] text-[var(--text-hint)]">
                    <IconUsers size={24} className="mx-auto mb-1.5" />
                    {busca ? 'Nada encontrado' : 'Nenhum cliente'}
                  </td>
                </tr>
              ) : (
                lista.map((c) => {
                  const s = stats.get(c.id);
                  return (
                    <tr
                      key={c.id}
                      className="cursor-pointer border-b border-[var(--tbl-border)] last:border-0 hover:bg-[var(--tbl-hover)]"
                      onClick={() => setComprasCliente(c)}
                    >
                      <td className="px-3 py-2.5 text-[var(--text)]">
                        <strong>{c.nome}</strong>
                        <ClienteExtras c={c} />
                      </td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{c.telefone ? formatPhoneBR(c.telefone) : '—'}</td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{c.cpf ? formatCPF(c.cpf) : '—'}</td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{c.email || '—'}</td>
                      <td className="px-3 py-2.5 text-[var(--text)]">{s?.perfumesComprados || 0}</td>
                      <td className="px-3 py-2.5 font-medium" style={{ color: 'var(--green)' }}>
                        {fmt(s?.totalRecebido || 0)}
                      </td>
                      <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex gap-1.5">
                          <Btn size="xs" onClick={() => openEdit(c)}>
                            <IconEdit size={14} />
                          </Btn>
                          <Btn size="xs" variant="danger" onClick={() => handleDelete(c.id)}>
                            <IconTrash size={14} />
                          </Btn>
                        </div>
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
            <p className="py-5 text-center text-[13px] text-[var(--text-hint)]">{busca ? 'Nada encontrado' : 'Nenhum cliente cadastrado'}</p>
          ) : (
            lista.map((c) => {
              const s = stats.get(c.id);
              return (
                <div
                  key={c.id}
                  className="mb-2.5 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow)]"
                  onClick={() => setComprasCliente(c)}
                >
                  <div className="text-sm font-semibold text-[var(--text)]">{c.nome}</div>
                  <div className="mt-[3px] text-xs text-[var(--text-muted)]">{c.telefone ? formatPhoneBR(c.telefone) : 'Sem telefone'}</div>
                  {c.cpf && <div className="mt-0.5 text-xs text-[var(--text-hint)]">CPF: {formatCPF(c.cpf)}</div>}
                  {c.email && <div className="mt-0.5 text-xs text-[var(--text-hint)]">{c.email}</div>}
                  <ClienteExtras c={c} />
                  <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-[var(--border)] pt-2.5">
                    <div>
                      <div className="text-[11px] text-[var(--text-hint)]">Perfumes comprados</div>
                      <div className="mt-[1px] text-[13px] font-medium text-[var(--text)]">{s?.perfumesComprados || 0}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-hint)]">Total recebido</div>
                      <div className="mt-[1px] text-[13px] font-medium" style={{ color: 'var(--green)' }}>
                        {fmt(s?.totalRecebido || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-1.5 border-t border-[var(--border)] pt-2.5" onClick={(e) => e.stopPropagation()}>
                    <Btn size="sm" className="flex-1" onClick={() => openEdit(c)}>
                      <IconEdit size={14} /> Editar
                    </Btn>
                    <Btn size="sm" variant="danger" onClick={() => handleDelete(c.id)}>
                      <IconTrash size={14} />
                    </Btn>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      <ClienteModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} />
      <ClienteComprasModal cliente={comprasCliente} vendas={vendas} perfumes={perfumes} onClose={() => setComprasCliente(null)} />
    </div>
  );
}
