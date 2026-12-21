import type { AllItem, Essencia, Insumo, ItemTipo, Perfume, ReceitaItem } from './types';

// Referência fixa de estoque "cheio" para essências, usada para sinalizar
// e priorizar itens com pouco estoque (independente do estoque_inicial de cada uma).
// Perfume original da marca (não é inspirado): a etiqueta sai sem "Fragrância inspirada em".
export const FORNECEDOR_ORIGINAL = 'Lune Perfumes';
export const ehOriginal = (fornecedor?: string | null) =>
  (fornecedor ?? '').trim().toLowerCase() === FORNECEDOR_ORIGINAL.toLowerCase();

export const ESSENCIA_ESTOQUE_REF = 500;

// Abaixo disto o item aparece no aviso de estoque baixo.
export const ESSENCIA_ESTOQUE_BAIXO_ML = 100;
export const INSUMO_ESTOQUE_BAIXO = 20;

export function sortByEstoqueAsc<T extends { estoque: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.estoque - b.estoque);
}

export function gi(tipo: ItemTipo, id: number, ess: Essencia[], ins: Insumo[]): Essencia | Insumo | undefined {
  return tipo === 'essencia' ? ess.find((x) => x.id === id) : ins.find((x) => x.id === id);
}

export function allItems(ess: Essencia[], ins: Insumo[]): AllItem[] {
  return [
    ...ess.map((e) => ({ tipo: 'essencia' as const, id: e.id, nome: e.nome + ' (ess.)', unit: e.unit, tu: 'ml' })),
    ...ins.map((i) => ({ tipo: 'insumo' as const, id: i.id, nome: i.nome, unit: i.unit, tu: i.tipo })),
  ];
}

// Itens de insumo que toda receita de produção costuma usar — pré-preenchidos
// ao criar um novo perfume (o usuário pode editar/remover livremente).
const RECEITA_PADRAO_INSUMOS = ['Rótulo', 'Frasco', 'Etiqueta', 'Caixa'];

export function buildDefaultReceita(ess: Essencia[], ins: Insumo[]): ReceitaItem[] {
  const rows: ReceitaItem[] = [];
  if (ess.length) rows.push({ tipo: 'essencia', itemId: ess[0].id, qtd: 0 });
  RECEITA_PADRAO_INSUMOS.forEach((nome) => {
    const needle = nome.toLowerCase();
    const match = ins.find((i) => i.nome.trim().toLowerCase().includes(needle));
    if (match) rows.push({ tipo: 'insumo', itemId: match.id, qtd: 1 });
  });
  return rows;
}

export function receitaOf(p: Perfume): ReceitaItem[] {
  return Array.isArray(p.receita) ? p.receita : JSON.parse((p.receita as unknown as string) || '[]');
}

export function custo1(p: Perfume, ess: Essencia[], ins: Insumo[]): number {
  let c = 0;
  const rec = receitaOf(p);
  rec.forEach((r) => {
    const it = gi(r.tipo, r.itemId ?? r.item_id ?? 0, ess, ins);
    if (it) c += it.unit * (r.qtd || 0);
  });
  return c;
}
