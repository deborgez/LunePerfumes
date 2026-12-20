'use client';

import { IconBrandWhatsapp } from '@tabler/icons-react';
import { fd, fmt, tod } from '@/lib/format';
import { cobrancasVencidas, linkWhatsApp } from '@/lib/relatorio';
import type { Cliente, Venda } from '@/lib/types';

export default function Cobrancas({ vendas, clientes }: { vendas: Venda[]; clientes: Cliente[] }) {
  const lista = cobrancasVencidas(vendas, clientes, tod());
  if (!lista.length) return <p className="py-2 text-[13px] text-[var(--text-hint)]">Nenhuma parcela vencida.</p>;

  return (
    <div>
      {lista.map((c) => {
        const mensagem = `Olá, ${c.nome.split(' ')[0]}! Passando para lembrar do valor de ${fmt(c.total)} em aberto na Lune Perfumes, com vencimento em ${fd(c.vencimentoMaisAntigo)}.`;
        const link = linkWhatsApp(c.telefone, mensagem);
        return (
          <div key={c.chave} className="flex items-center gap-2.5 border-b border-[var(--border)] py-2.5 last:border-0">
            <div className="flex-1">
              <div className="text-[13px] font-medium text-[var(--text)]">{c.nome}</div>
              <div className="mt-0.5 text-[11px] text-[var(--text-hint)]">
                {c.parcelas} em aberto · vencida há {c.diasAtraso} dia{c.diasAtraso > 1 ? 's' : ''} ({fd(c.vencimentoMaisAntigo)})
              </div>
            </div>
            <span className="text-[13px] font-semibold text-[var(--red)]">{fmt(c.total)}</span>
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--green)] px-2.5 py-[5px] text-[11px] font-medium text-white"
              >
                <IconBrandWhatsapp size={14} /> Cobrar
              </a>
            ) : (
              <span className="text-[11px] text-[var(--text-hint)]">sem telefone</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
