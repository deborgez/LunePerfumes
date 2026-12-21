import { supabase } from './supabase';
import type { Cliente, Essencia, Genero, Insumo, Lancamento, Perfume, ReceitaItem, Venda, Vendedor } from './types';
import type { DeltaEstoque } from './vendaLogic';

// O Supabase devolve no máximo 1000 linhas por consulta; busca em páginas até acabar.
const PAGINA = 1000;
async function todas<T>(tabela: string, colunas: string, ordem: string, ascending: boolean): Promise<T[]> {
  const linhas: T[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from(tabela)
      .select(colunas)
      .order(ordem, { ascending })
      .order('id', { ascending })
      .range(linhas.length, linhas.length + PAGINA - 1);
    if (error) throw error;
    linhas.push(...((data || []) as T[]));
    if (!data || data.length < PAGINA) return linhas;
  }
}

export function getEssencias(): Promise<Essencia[]> {
  return todas<Essencia>('essencias', '*', 'created_at', true);
}
export function getInsumos(): Promise<Insumo[]> {
  return todas<Insumo>('insumos', '*', 'created_at', true);
}
export function getPerfumes(): Promise<Perfume[]> {
  return todas<Perfume>('perfumes', '*', 'created_at', true);
}
export function getVendas(): Promise<Venda[]> {
  return todas<Venda>('vendas', '*', 'created_at', false);
}
export function getClientes(): Promise<Cliente[]> {
  return todas<Cliente>('clientes', '*', 'nome', true);
}
export function getVendedores(): Promise<Vendedor[]> {
  return todas<Vendedor>('vendedores', '*', 'nome', true);
}
export function getLancamentos(): Promise<Lancamento[]> {
  return todas<Lancamento>('lancamentos', '*', 'data', false);
}

export async function createEssencia(body: Omit<Essencia, 'id' | 'created_at'>): Promise<Essencia> {
  const { data, error } = await supabase.from('essencias').insert(body).select();
  if (error) throw error;
  return data![0];
}
export async function updateEssencia(id: number, body: Partial<Essencia>): Promise<Essencia> {
  const { data, error } = await supabase.from('essencias').update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
export async function deleteEssencia(id: number): Promise<void> {
  const { error } = await supabase.from('essencias').delete().eq('id', id);
  if (error) throw error;
}

export async function createInsumo(body: Omit<Insumo, 'id' | 'created_at'>): Promise<Insumo> {
  const { data, error } = await supabase.from('insumos').insert(body).select();
  if (error) throw error;
  return data![0];
}
export async function updateInsumo(id: number, body: Partial<Insumo>): Promise<Insumo> {
  const { data, error } = await supabase.from('insumos').update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
export async function deleteInsumo(id: number): Promise<void> {
  const { error } = await supabase.from('insumos').delete().eq('id', id);
  if (error) throw error;
}

export async function createPerfume(body: {
  nome: string;
  marca: string;
  genero: Genero;
  inspiracao: string;
  fornecedor?: string | null;
  ml: number;
  preco: number;
  receita: ReceitaItem[];
}): Promise<Perfume> {
  const { data, error } = await supabase.from('perfumes').insert(body).select();
  if (error) throw error;
  return data![0];
}
export async function updatePerfume(
  id: number,
  body: { nome: string; marca: string; genero: Genero; inspiracao: string; fornecedor?: string | null; ml: number; preco: number; receita: ReceitaItem[] }
): Promise<Perfume> {
  const { data, error } = await supabase.from('perfumes').update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
export async function deletePerfume(id: number): Promise<void> {
  const { error } = await supabase.from('perfumes').delete().eq('id', id);
  if (error) throw error;
}

export interface VendaInsert {
  perf_id: number;
  qty: number;
  tipo: string;
  cliente: string;
  cliente_id: number | null;
  vendedor: string | null;
  vendedor_id: number | null;
  recebedor?: string | null;
  data: string;
  status: string;
  venc: string | null;
  parcela_num: number | null;
  parcela_total: number | null;
  receita_valor: number;
  custo_valor: number;
  lucro_valor: number;
  created_at?: string;
}

export interface Operacao {
  inserir?: VendaInsert[];
  atualizar?: (Partial<Venda> & { id: number })[];
  excluir?: number[];
  estoque?: DeltaEstoque[];
}

export interface ResultadoOperacao {
  vendas: Venda[];
  essencias: { id: number; estoque: number }[];
  insumos: { id: number; estoque: number }[];
}

// Ver legacy/migration_vendas_transacao.sql.
export async function aplicarOperacao({ inserir = [], atualizar = [], excluir = [], estoque = [] }: Operacao): Promise<ResultadoOperacao> {
  const { data, error } = await supabase.rpc('aplicar_operacao', {
    p_inserir: inserir,
    p_atualizar: atualizar,
    p_excluir: excluir,
    p_estoque: estoque,
  });
  if (error) throw error;
  return data as ResultadoOperacao;
}

export async function createCliente(body: Omit<Cliente, 'id' | 'created_at'>): Promise<Cliente> {
  const { data, error } = await supabase.from('clientes').insert(body).select();
  if (error) throw error;
  return data![0];
}
export async function updateCliente(id: number, body: Partial<Cliente>): Promise<Cliente> {
  const { data, error } = await supabase.from('clientes').update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
export async function deleteCliente(id: number): Promise<void> {
  const { error } = await supabase.from('clientes').delete().eq('id', id);
  if (error) throw error;
}

export async function createVendedor(body: Omit<Vendedor, 'id' | 'created_at'>): Promise<Vendedor> {
  const { data, error } = await supabase.from('vendedores').insert(body).select();
  if (error) throw error;
  return data![0];
}
export async function updateVendedor(id: number, body: Partial<Vendedor>): Promise<Vendedor> {
  const { data, error } = await supabase.from('vendedores').update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
export async function deleteVendedor(id: number): Promise<void> {
  const { error } = await supabase.from('vendedores').delete().eq('id', id);
  if (error) throw error;
}

export async function createLancamento(body: Omit<Lancamento, 'id' | 'created_at'>): Promise<Lancamento> {
  const { data, error } = await supabase.from('lancamentos').insert(body).select();
  if (error) throw error;
  return data![0];
}
export async function updateLancamento(id: number, body: Partial<Lancamento>): Promise<Lancamento> {
  const { data, error } = await supabase.from('lancamentos').update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
export async function deleteLancamento(id: number): Promise<void> {
  const { error } = await supabase.from('lancamentos').delete().eq('id', id);
  if (error) throw error;
}

export async function repor(
  tabela: 'essencias' | 'insumos',
  id: number,
  body: { estoque: number; custo: number; unit: number }
): Promise<Essencia | Insumo> {
  const { data, error } = await supabase.from(tabela).update(body).eq('id', id).select();
  if (error) throw error;
  return data![0];
}
