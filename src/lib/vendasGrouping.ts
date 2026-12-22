import type { Perfume, Venda } from './types';

export interface CompraGroup {
  key: string;
  perfumeNome: string;
  qty: number;
  parcelaTotal: number | null;
  itens: Venda[];
}

export interface ClienteGroup {
  key: string;
  clienteNome: string;
  compras: CompraGroup[];
}

// Linhas da mesma compra são criadas juntas e têm o mesmo created_at (o recebimento
// parcial copia o da original). Duas compras iguais no mesmo dia ficam separadas.
export function chaveDaCompra(v: Venda): string {
  const clienteKey = v.cliente_id != null ? `id:${v.cliente_id}` : `nome:${v.cliente || '—'}`;
  return `${v.perf_id}|${clienteKey}|${v.parcela_total ?? 'unica'}|${v.created_at ?? v.data}`;
}

export function contarVendasDistintas(vendas: Venda[]): number {
  return new Set(vendas.map(chaveDaCompra)).size;
}

export interface ClienteStats {
  perfumesComprados: number;
  totalRecebido: number;
  totalVendido: number;
}

// Perfumes comprados soma a quantidade de cada compra distinta uma única vez
// (evita contar 3x uma compra parcelada em 3x); total recebido soma o valor
// de toda parcela/venda já paga daquele cliente, enquanto total vendido soma
// o valor de toda venda (paga ou pendente).
export function statsPorCliente(vendas: Venda[]): Map<number, ClienteStats> {
  const stats = new Map<number, ClienteStats>();
  const comprasVistas = new Set<string>();

  for (const v of vendas) {
    if (v.cliente_id == null) continue;
    if (!stats.has(v.cliente_id)) stats.set(v.cliente_id, { perfumesComprados: 0, totalRecebido: 0, totalVendido: 0 });
    const s = stats.get(v.cliente_id)!;

    const compraKey = chaveDaCompra(v);
    if (!comprasVistas.has(compraKey)) {
      comprasVistas.add(compraKey);
      s.perfumesComprados += v.qty;
    }
    s.totalVendido += v.receita_valor || 0;
    if (v.status === 'pago') s.totalRecebido += v.receita_valor || 0;
  }
  return stats;
}

// Mesma lógica de statsPorCliente, mas agrupando por vendedor.
export function statsPorVendedor(vendas: Venda[]): Map<number, ClienteStats> {
  const stats = new Map<number, ClienteStats>();
  const comprasVistas = new Set<string>();

  for (const v of vendas) {
    if (v.vendedor_id == null) continue;
    if (!stats.has(v.vendedor_id)) stats.set(v.vendedor_id, { perfumesComprados: 0, totalRecebido: 0, totalVendido: 0 });
    const s = stats.get(v.vendedor_id)!;

    const compraKey = chaveDaCompra(v);
    if (!comprasVistas.has(compraKey)) {
      comprasVistas.add(compraKey);
      s.perfumesComprados += v.qty;
    }
    s.totalVendido += v.receita_valor || 0;
    if (v.status === 'pago') s.totalRecebido += v.receita_valor || 0;
  }
  return stats;
}

export function agruparPorClienteECompra(vendas: Venda[], perfumes: Perfume[]): ClienteGroup[] {
  const clientesMap = new Map<string, ClienteGroup>();

  for (const v of vendas) {
    const clienteKey = v.cliente_id != null ? `id:${v.cliente_id}` : `nome:${v.cliente || '—'}`;
    if (!clientesMap.has(clienteKey)) {
      clientesMap.set(clienteKey, { key: clienteKey, clienteNome: v.cliente || '—', compras: [] });
    }
    const clienteGroup = clientesMap.get(clienteKey)!;

    const compraKey = chaveDaCompra(v);
    let compra = clienteGroup.compras.find((c) => c.key === compraKey);
    if (!compra) {
      const p = perfumes.find((p) => p.id === v.perf_id);
      compra = { key: compraKey, perfumeNome: nomeComVolume(p), qty: v.qty, parcelaTotal: v.parcela_total, itens: [] };
      clienteGroup.compras.push(compra);
    }
    compra.itens.push(v);
  }

  const clientes = [...clientesMap.values()];
  clientes.forEach((c) => {
    c.compras.forEach((compra) => compra.itens.sort((a, b) => (a.parcela_num || 0) - (b.parcela_num || 0)));
    c.compras.sort((a, b) => (a.itens[0]?.venc || '').localeCompare(b.itens[0]?.venc || ''));
  });
  clientes.sort((a, b) => a.clienteNome.localeCompare(b.clienteNome, 'pt-BR'));
  return clientes;
}

// Nas telas, o volume aparece ao lado do nome quando não é o frasco padrão de 100 ml.
// Não faz parte do nome: a etiqueta sai só com o nome.
export function nomeComVolume(p?: Perfume): string {
  if (!p) return '—';
  return p.ml === 100 || /\d ?ml$/i.test(p.nome) ? p.nome : `${p.nome} (${p.ml} ml)`;
}

// Presente: venda à vista de valor zero (baixa o estoque, não entra dinheiro).
export function ehPresente(v: Venda): boolean {
  return v.tipo === 'avista' && Math.round((v.receita_valor || 0) * 100) === 0;
}

export interface ResumoVendas {
  compras: number;
  unidades: number;
  vendido: number;
  recebido: number;
  aReceber: number;
  vencido: number;
  presentes: number;
}

export function resumoVendas(vendas: Venda[], hoje: string): ResumoVendas {
  const compras = new Map<string, Venda>();
  let vendido = 0,
    recebido = 0,
    vencido = 0;
  for (const v of vendas) {
    compras.set(chaveDaCompra(v), v);
    const cents = Math.round((v.receita_valor || 0) * 100);
    vendido += cents;
    if (v.status === 'pago') recebido += cents;
    else if (v.venc && v.venc < hoje) vencido += cents;
  }
  const lista = [...compras.values()];
  const presentes = lista.filter(ehPresente);
  return {
    compras: lista.length - presentes.length,
    unidades: lista.reduce((s, v) => s + v.qty, 0),
    vendido: vendido / 100,
    recebido: recebido / 100,
    aReceber: (vendido - recebido) / 100,
    vencido: vencido / 100,
    presentes: presentes.length,
  };
}

export type Situacao = 'receber' | 'paga' | 'presente';

export interface Compra {
  key: string;
  clienteNome: string;
  perfId: number;
  perfumeNome: string;
  qty: number;
  vendedor: string | null;
  recebedor: string | null;
  tipo: Venda['tipo'];
  data: string;
  itens: Venda[];
  total: number;
  aberto: number;
  parcelaTotal: number;
  parcelasPagas: number;
  proximoVenc: string | null;
  situacao: Situacao;
}

/** Uma linha por compra, com a situação dela: ainda a receber, quitada ou presente. */
export function listarCompras(vendas: Venda[], perfumes: Perfume[]): Compra[] {
  const grupos = new Map<string, Venda[]>();
  for (const v of vendas) {
    const k = chaveDaCompra(v);
    grupos.set(k, [...(grupos.get(k) ?? []), v]);
  }
  return [...grupos].map(([key, linhas]) => {
    const itens = [...linhas].sort((a, b) => (a.parcela_num || 0) - (b.parcela_num || 0) || a.id - b.id);
    const v = itens[0];
    const abertas = itens.filter((x) => x.status === 'pendente');
    const soma = (l: Venda[]) => l.reduce((s, x) => s + Math.round((x.receita_valor || 0) * 100), 0) / 100;
    const parcelaTotal = v.parcela_total || 1;
    return {
      key,
      clienteNome: v.cliente || '—',
      perfId: v.perf_id,
      perfumeNome: perfumes.find((p) => p.id === v.perf_id)?.nome ?? '—',
      qty: v.qty,
      vendedor: v.vendedor,
      recebedor: v.recebedor?.trim() || null,
      tipo: v.tipo,
      // O recebimento parcial tem data própria; a da compra é a mais antiga.
      data: itens.map((x) => x.data).sort()[0],
      itens,
      total: soma(itens),
      aberto: soma(abertas),
      parcelaTotal,
      parcelasPagas: parcelaTotal - new Set(abertas.map((x) => x.parcela_num ?? 1)).size,
      proximoVenc: abertas.map((x) => x.venc).filter((d): d is string => !!d).sort()[0] ?? null,
      situacao: abertas.length ? 'receber' : ehPresente(v) ? 'presente' : 'paga',
    };
  });
}
