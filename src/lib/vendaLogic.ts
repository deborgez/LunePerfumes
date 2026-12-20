import type { ItemTipo, ReceitaItem, Venda } from './types';

export interface DeltaEstoque {
  tipo: ItemTipo;
  id: number;
  delta: number;
}

/** Quanto o estoque muda: sinal -1 consome a receita, +1 devolve. Junta itens repetidos. */
export function deltasDeEstoque(movimentos: { receita: ReceitaItem[]; qty: number; sinal: 1 | -1 }[]): DeltaEstoque[] {
  const total = new Map<string, DeltaEstoque>();
  for (const { receita, qty, sinal } of movimentos) {
    for (const r of receita) {
      const id = r.itemId ?? r.item_id;
      if (id == null) continue;
      const chave = `${r.tipo}:${id}`;
      const atual = total.get(chave) ?? { tipo: r.tipo, id, delta: 0 };
      atual.delta += sinal * (r.qtd || 0) * qty;
      total.set(chave, atual);
    }
  }
  return [...total.values()].filter((d) => d.delta !== 0);
}

/** Divide um valor em n partes, em centavos; o resto vai na primeira. */
export function dividirValor(total: number, n: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? cents - base * n : 0)) / 100);
}

/**
 * Novos valores das linhas de uma compra quando o total é editado.
 * O que já foi recebido não muda; a diferença fica nas linhas em aberto.
 */
export function redistribuirValores(itens: Venda[], novoTotal: number): Map<number, number> {
  const emCentavos = (lista: Venda[]) => lista.reduce((s, v) => s + Math.round(v.receita_valor * 100), 0);
  const novo = Math.round(novoTotal * 100);
  if (novo === emCentavos(itens)) return new Map();
  if (itens.length === 1) return new Map([[itens[0].id, novo / 100]]);

  const abertas = itens.filter((v) => v.status === 'pendente').sort((a, b) => (a.parcela_num || 0) - (b.parcela_num || 0));
  if (!abertas.length) throw new Error('Esta compra já foi toda recebida; o valor não pode mais ser alterado.');
  const restante = novo - emCentavos(itens.filter((v) => v.status === 'pago'));
  if (restante < abertas.length) throw new Error('O novo total precisa ser maior que o valor já recebido.');

  const partes = dividirValor(restante / 100, abertas.length);
  return new Map(abertas.map((v, i) => [v.id, partes[i]]));
}
