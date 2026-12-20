import type { Cliente, Lancamento, Venda } from './types';

export function normalizar(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Busca sem diferenciar maiúsculas nem acentos; todas as palavras precisam aparecer. */
export function buscar<T>(lista: T[], termo: string, campos: (item: T) => (string | null | undefined)[]): T[] {
  const palavras = normalizar(termo).split(/\s+/).filter(Boolean);
  if (!palavras.length) return lista;
  return lista.filter((item) => {
    const texto = normalizar(campos(item).filter(Boolean).join(' '));
    return palavras.every((p) => texto.includes(p));
  });
}

export interface Cobranca {
  chave: string;
  nome: string;
  telefone: string | null;
  total: number;
  parcelas: number;
  vencimentoMaisAntigo: string;
  diasAtraso: number;
}

/** Quem tem valor em aberto com vencimento anterior a hoje, do mais atrasado ao menos. */
export function cobrancasVencidas(vendas: Venda[], clientes: Cliente[], hoje: string): Cobranca[] {
  const porCliente = new Map<string, Cobranca>();
  for (const v of vendas) {
    if (v.status !== 'pendente' || !v.venc || v.venc >= hoje) continue;
    const chave = v.cliente_id != null ? `id:${v.cliente_id}` : `nome:${v.cliente || '—'}`;
    const cli = clientes.find((c) => c.id === v.cliente_id);
    const c = porCliente.get(chave) ?? {
      chave,
      nome: cli?.nome || v.cliente || '—',
      telefone: cli?.telefone || null,
      total: 0,
      parcelas: 0,
      vencimentoMaisAntigo: v.venc,
      diasAtraso: 0,
    };
    c.total = Math.round((c.total + v.receita_valor) * 100) / 100;
    c.parcelas += 1;
    if (v.venc < c.vencimentoMaisAntigo) c.vencimentoMaisAntigo = v.venc;
    c.diasAtraso = Math.round((Date.parse(hoje) - Date.parse(c.vencimentoMaisAntigo)) / 86400000);
    porCliente.set(chave, c);
  }
  return [...porCliente.values()].sort((a, b) => b.diasAtraso - a.diasAtraso);
}

/** Link do WhatsApp com a mensagem pronta; null se o telefone não serve. */
export function linkWhatsApp(telefone: string | null, mensagem: string): string | null {
  let n = (telefone || '').replace(/\D/g, '');
  if (n.length === 10 || n.length === 11) n = '55' + n;
  if (!n.startsWith('55') || n.length < 12 || n.length > 13) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(mensagem)}`;
}

/** Meses (AAAA-MM) que têm venda ou lançamento, do mais recente ao mais antigo. */
export function mesesComMovimento(vendas: Venda[], lancamentos: Lancamento[]): string[] {
  const meses = new Set([...vendas, ...lancamentos].map((x) => (x.data || '').slice(0, 7)).filter(Boolean));
  return [...meses].sort().reverse();
}

/** CSV no formato que o Excel em português abre direto (ponto e vírgula, vírgula decimal). */
export function paraCsv(linhas: (string | number)[][]): string {
  const celula = (v: string | number) => {
    if (typeof v === 'number') return v.toFixed(2).replace('.', ',').replace(/,00$/, '');
    // Texto começando com = + - @ seria executado como fórmula pela planilha.
    const t = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '\ufeff' + linhas.map((l) => l.map(celula).join(';')).join('\r\n');
}
