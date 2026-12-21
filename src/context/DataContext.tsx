'use client';

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useToast } from './ToastContext';
import * as q from '@/lib/queries';
import { receitaOf } from '@/lib/business';
import { deltasDeEstoque, dividirValor, redistribuirValores } from '@/lib/vendaLogic';
import { dataLocal, fmt, tod } from '@/lib/format';
import type { Cliente, Essencia, Genero, Insumo, Lancamento, LancamentoTipo, Perfume, ReceitaItem, Venda, VendaStatus, Vendedor } from '@/lib/types';

type SyncStatus = 'spin' | 'ok' | 'err';

function mensagemErro(e: unknown) {
  const { code, message } = e as { code?: string; message?: string };
  // 23503: o registro é usado por outro (ex.: perfume que já tem vendas).
  if (code === '23503') return 'Não é possível excluir: já existem vendas ligadas a este item.';
  return 'Erro: ' + (message || 'não foi possível concluir');
}

interface DataContextValue {
  essencias: Essencia[];
  insumos: Insumo[];
  perfumes: Perfume[];
  vendas: Venda[];
  clientes: Cliente[];
  vendedores: Vendedor[];
  lancamentos: Lancamento[];
  syncStatus: SyncStatus;
  syncMsg: string;
  loading: boolean;
  loadAll: () => Promise<void>;

  saveEssencia: (id: number | null, body: Omit<Essencia, 'id' | 'created_at'>) => Promise<boolean>;
  deleteEssencia: (id: number) => Promise<void>;

  saveInsumo: (id: number | null, body: Omit<Insumo, 'id' | 'created_at'>) => Promise<boolean>;
  deleteInsumo: (id: number) => Promise<void>;

  reporEstoque: (
    tipo: 'essencia' | 'insumo',
    id: number,
    addQ: number,
    novoCusto: number
  ) => Promise<void>;

  savePerfume: (
    id: number | null,
    body: { nome: string; marca: string; genero: Genero; inspiracao: string; fornecedor?: string | null; ml: number; preco: number; receita: ReceitaItem[] }
  ) => Promise<boolean>;
  deletePerfume: (id: number) => Promise<void>;

  saveCliente: (id: number | null, body: Omit<Cliente, 'id' | 'created_at'>) => Promise<boolean>;
  deleteCliente: (id: number) => Promise<void>;

  saveVendedor: (id: number | null, body: Omit<Vendedor, 'id' | 'created_at'>) => Promise<boolean>;
  deleteVendedor: (id: number) => Promise<void>;

  saveLancamento: (id: number | null, body: { tipo: LancamentoTipo; descricao: string; valor: number; data: string }) => Promise<boolean>;
  deleteLancamento: (id: number) => Promise<void>;

  deleteVendaCompra: (itens: Venda[]) => Promise<void>;
  editarVendaCompra: (
    itens: Venda[],
    updates: {
      perfId: number;
      qty: number;
      precoUnit: number;
      cliente: string;
      clienteId: number | null;
      vendedor: string;
      vendedorId: number | null;
      recebedor?: string;
      venc?: string;
    }
  ) => Promise<boolean>;

  vender: (params: {
    perfId: number;
    qty: number;
    tipo: 'avista' | 'prazo';
    cliente: string;
    clienteId: number | null;
    vendedor?: string;
    vendedorId?: number | null;
    recebedor?: string;
    venc: string;
    parcelado: boolean;
    parcelas: number;
    precoUnit?: number;
  }) => Promise<boolean>;
  baixarVenda: (id: number, valorRecebido: number) => Promise<boolean>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [essencias, setEssencias] = useState<Essencia[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [perfumes, setPerfumes] = useState<Perfume[]>([]);
  const [vendas, setVendas] = useState<Venda[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [vendedores, setVendedores] = useState<Vendedor[]>([]);
  const [lancamentos, setLancamentos] = useState<Lancamento[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('spin');
  const [syncMsg, setSyncMsg] = useState('Conectando...');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setSyncStatus('spin');
    setSyncMsg('Sincronizando...');
    try {
      const [ess, ins, perf, vend, cli, vdr, lanc] = await Promise.all([
        q.getEssencias(),
        q.getInsumos(),
        q.getPerfumes(),
        q.getVendas(),
        q.getClientes(),
        q.getVendedores(),
        q.getLancamentos(),
      ]);
      setEssencias(ess);
      setInsumos(ins);
      setPerfumes(perf);
      setVendas(vend);
      setClientes(cli);
      setVendedores(vdr);
      setLancamentos(lanc);
      setSyncStatus('ok');
      setSyncMsg('Sincronizado');
      setLoading(false);
    } catch {
      setSyncStatus('err');
      setSyncMsg('Erro de conexão');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    loadAll();
  }, [loadAll]);

  async function saveEssencia(id: number | null, body: Omit<Essencia, 'id' | 'created_at'>) {
    try {
      if (id) {
        const r = await q.updateEssencia(id, body);
        setEssencias((prev) => prev.map((x) => (x.id === id ? r : x)));
        toast('Essência atualizada!', 'ok');
      } else {
        const r = await q.createEssencia(body);
        setEssencias((prev) => [...prev, r]);
        toast('Essência cadastrada!', 'ok');
      }
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function deleteEssenciaFn(id: number) {
    try {
      await q.deleteEssencia(id);
      setEssencias((prev) => prev.filter((x) => x.id !== id));
      toast('Removida');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  async function saveInsumo(id: number | null, body: Omit<Insumo, 'id' | 'created_at'>) {
    try {
      if (id) {
        const r = await q.updateInsumo(id, body);
        setInsumos((prev) => prev.map((x) => (x.id === id ? r : x)));
        toast('Insumo atualizado!', 'ok');
      } else {
        const r = await q.createInsumo(body);
        setInsumos((prev) => [...prev, r]);
        toast('Insumo cadastrado!', 'ok');
      }
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function deleteInsumoFn(id: number) {
    try {
      await q.deleteInsumo(id);
      setInsumos((prev) => prev.filter((x) => x.id !== id));
      toast('Removido');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  async function reporEstoque(tipo: 'essencia' | 'insumo', id: number, addQ: number, novoCusto: number) {
    const tabela = tipo === 'essencia' ? 'essencias' : 'insumos';
    const lista = tipo === 'essencia' ? essencias : insumos;
    const item = lista.find((x) => x.id === id);
    if (!item) return;
    const nEst = item.estoque + (addQ || 0);
    const nCstF = novoCusto > 0 ? novoCusto : item.custo;
    // Com estoque negativo, o custo se refere ao lote que está entrando.
    const base = item.estoque < 0 ? addQ : nEst;
    const nUnit = base > 0 ? nCstF / base : item.unit;
    try {
      const r = await q.repor(tabela, id, { estoque: nEst, custo: nCstF, unit: nUnit });
      if (tipo === 'essencia') {
        setEssencias((prev) => prev.map((x) => (x.id === id ? (r as Essencia) : x)));
      } else {
        setInsumos((prev) => prev.map((x) => (x.id === id ? (r as Insumo) : x)));
      }
      toast('Estoque atualizado!', 'ok');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  async function savePerfume(
    id: number | null,
    body: { nome: string; marca: string; genero: Genero; inspiracao: string; fornecedor?: string | null; ml: number; preco: number; receita: ReceitaItem[] }
  ) {
    try {
      if (id) {
        const r = await q.updatePerfume(id, body);
        setPerfumes((prev) => prev.map((x) => (x.id === id ? r : x)));
        toast('Perfume atualizado!', 'ok');
      } else {
        const r = await q.createPerfume(body);
        setPerfumes((prev) => [...prev, r]);
        toast('Perfume cadastrado!', 'ok');
      }
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function deletePerfumeFn(id: number) {
    try {
      await q.deletePerfume(id);
      setPerfumes((prev) => prev.filter((x) => x.id !== id));
      toast('Removido');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  async function saveCliente(id: number | null, body: Omit<Cliente, 'id' | 'created_at'>) {
    try {
      if (id) {
        const r = await q.updateCliente(id, body);
        setClientes((prev) => prev.map((x) => (x.id === id ? r : x)));
        toast('Cliente atualizado!', 'ok');
      } else {
        const r = await q.createCliente(body);
        setClientes((prev) => [...prev, r]);
        toast('Cliente cadastrado!', 'ok');
      }
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function deleteClienteFn(id: number) {
    try {
      await q.deleteCliente(id);
      setClientes((prev) => prev.filter((x) => x.id !== id));
      toast('Removido');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  async function saveVendedor(id: number | null, body: Omit<Vendedor, 'id' | 'created_at'>) {
    try {
      if (id) {
        const r = await q.updateVendedor(id, body);
        setVendedores((prev) => prev.map((x) => (x.id === id ? r : x)));
        toast('Vendedor atualizado!', 'ok');
      } else {
        const r = await q.createVendedor(body);
        setVendedores((prev) => [...prev, r]);
        toast('Vendedor cadastrado!', 'ok');
      }
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function deleteVendedorFn(id: number) {
    try {
      await q.deleteVendedor(id);
      setVendedores((prev) => prev.filter((x) => x.id !== id));
      toast('Removido');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  async function saveLancamento(id: number | null, body: { tipo: LancamentoTipo; descricao: string; valor: number; data: string }) {
    try {
      const r = id ? await q.updateLancamento(id, body) : await q.createLancamento(body);
      setLancamentos((prev) => (id ? prev.map((x) => (x.id === id ? r : x)) : [r, ...prev]).sort((a, b) => b.data.localeCompare(a.data)));
      toast(id ? 'Lançamento atualizado!' : 'Lançamento registrado!', 'ok');
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function deleteLancamentoFn(id: number) {
    try {
      await q.deleteLancamento(id);
      setLancamentos((prev) => prev.filter((x) => x.id !== id));
      toast('Removido');
    } catch (e) {
      toast(mensagemErro(e), 'err');
    }
  }

  function receitaDoPerfume(perfId: number) {
    const p = perfumes.find((x) => x.id === perfId);
    return p ? receitaOf(p) : [];
  }

  // Venda e estoque são gravados juntos no banco; a tela reflete o que ele devolveu.
  async function aplicar(op: q.Operacao) {
    const r = await q.aplicarOperacao(op);
    const excluidas = new Set(op.excluir ?? []);
    setVendas((prev) => {
      const porId = new Map(r.vendas.map((v) => [v.id, v]));
      const existentes = new Set(prev.map((v) => v.id));
      const novas = r.vendas.filter((v) => !existentes.has(v.id));
      return [...novas, ...prev.filter((v) => !excluidas.has(v.id)).map((v) => porId.get(v.id) ?? v)];
    });
    const atualizar = <T extends { id: number; estoque: number }>(lista: T[], mudancas: { id: number; estoque: number }[]) =>
      lista.map((x) => {
        const m = mudancas.find((y) => y.id === x.id);
        return m ? { ...x, estoque: m.estoque } : x;
      });
    setEssencias((prev) => atualizar(prev, r.essencias));
    setInsumos((prev) => atualizar(prev, r.insumos));
    return r;
  }

  async function deleteVendaCompra(itens: Venda[]) {
    if (!itens.length) return;
    try {
      await aplicar({
        excluir: itens.map((v) => v.id),
        estoque: deltasDeEstoque([{ receita: receitaDoPerfume(itens[0].perf_id), qty: itens[0].qty, sinal: 1 }]),
      });
      toast('Venda excluída, estoque devolvido.', 'ok');
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
    }
  }

  async function editarVendaCompra(
    itens: Venda[],
    updates: {
      perfId: number;
      qty: number;
      precoUnit: number;
      cliente: string;
      clienteId: number | null;
      vendedor: string;
      vendedorId: number | null;
      recebedor?: string;
      venc?: string;
    }
  ) {
    if (!itens.length) return false;
    const { perfId, qty, precoUnit, cliente, clienteId, vendedor, vendedorId, recebedor, venc } = updates;
    const oldPerfId = itens[0].perf_id;
    const oldQty = itens[0].qty;

    try {
      const valores = redistribuirValores(itens, precoUnit * qty);
      const atualizar = itens.map((v) => {
        const valor = valores.get(v.id);
        return {
          id: v.id,
          perf_id: perfId,
          qty,
          cliente: cliente || '',
          cliente_id: clienteId,
          vendedor: vendedor || null,
          vendedor_id: vendedorId,
          recebedor: recebedor?.trim() || null,
          ...(itens.length === 1 && venc !== undefined ? { venc: venc || null } : {}),
          ...(valor !== undefined ? { receita_valor: valor, lucro_valor: valor } : {}),
        };
      });
      const estoque =
        perfId !== oldPerfId || qty !== oldQty
          ? deltasDeEstoque([
              { receita: receitaDoPerfume(oldPerfId), qty: oldQty, sinal: 1 },
              { receita: receitaDoPerfume(perfId), qty, sinal: -1 },
            ])
          : [];
      await aplicar({ atualizar, estoque });
      toast('Venda atualizada!', 'ok');
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function vender(params: {
    perfId: number;
    qty: number;
    tipo: 'avista' | 'prazo';
    cliente: string;
    clienteId: number | null;
    vendedor?: string;
    vendedorId?: number | null;
    recebedor?: string;
    venc: string;
    parcelado: boolean;
    parcelas: number;
    precoUnit?: number;
  }) {
    const { perfId, qty, tipo, cliente, clienteId, vendedor, vendedorId, recebedor, venc, parcelado, parcelas, precoUnit } = params;
    const p = perfumes.find((x) => x.id === perfId);
    if (!p) return false;
    // O custo da receita não é mais deduzido automaticamente na venda — o valor
    // contabilizado é a receita bruta. Custos entram separadamente no Caixa.
    const rv = (precoUnit ?? p.preco) * qty;
    const numParcelas = tipo === 'prazo' && parcelado && parcelas > 1 ? parcelas : 1;

    const comum = {
      perf_id: perfId,
      qty,
      tipo,
      cliente: cliente || '',
      cliente_id: clienteId,
      vendedor: vendedor || null,
      vendedor_id: vendedorId ?? null,
      ...(recebedor?.trim() ? { recebedor: recebedor.trim() } : {}),
      data: tod(),
      custo_valor: 0,
    };

    try {
      let inserir: q.VendaInsert[];
      if (numParcelas > 1) {
        const vencBase = new Date(venc + 'T00:00:00');
        inserir = dividirValor(rv, numParcelas).map((valor, i) => {
          const d = new Date(vencBase);
          d.setDate(d.getDate() + 30 * i);
          return {
            ...comum,
            status: 'pendente',
            venc: dataLocal(d),
            parcela_num: i + 1,
            parcela_total: numParcelas,
            receita_valor: valor,
            lucro_valor: valor,
          };
        });
      } else {
        inserir = [
          {
            ...comum,
            status: tipo === 'avista' ? 'pago' : 'pendente',
            venc: venc || null,
            parcela_num: null,
            parcela_total: null,
            receita_valor: rv,
            lucro_valor: rv,
          },
        ];
      }

      const r = await aplicar({ inserir, estoque: deltasDeEstoque([{ receita: receitaOf(p), qty, sinal: -1 }]) });
      const msg = rv === 0 && tipo === 'avista' ? 'Presente registrado! ✓' : tipo === 'avista' ? 'Venda realizada! ✓' : numParcelas > 1 ? `Venda parcelada em ${numParcelas}x registrada!` : 'Venda a prazo registrada!';
      const negativo = [...r.essencias, ...r.insumos].some((x) => x.estoque < 0);
      toast(negativo ? `${msg} Atenção: há item com estoque negativo.` : msg, 'ok');
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  async function baixarVenda(id: number, valorRecebido: number) {
    const venda = vendas.find((v) => v.id === id);
    if (!venda) return false;
    const total = venda.receita_valor;
    const recebidoCents = Math.round(Math.min(Math.max(valorRecebido, 0), total) * 100);
    const remanescenteCents = Math.round(total * 100) - recebidoCents;

    try {
      if (remanescenteCents <= 0) {
        const status: VendaStatus = 'pago';
        await aplicar({ atualizar: [{ id, status }] });
        toast('Recebido! Caixa atualizado.', 'ok');
        return true;
      }

      const remanescente = remanescenteCents / 100;
      const recebido = recebidoCents / 100;
      await aplicar({
        atualizar: [{ id, receita_valor: remanescente, lucro_valor: remanescente }],
        inserir: [
          {
            perf_id: venda.perf_id,
            qty: venda.qty,
            tipo: venda.tipo,
            cliente: venda.cliente || '',
            cliente_id: venda.cliente_id,
            vendedor: venda.vendedor || null,
            vendedor_id: venda.vendedor_id,
            ...(venda.recebedor ? { recebedor: venda.recebedor } : {}),
            data: tod(),
            status: 'pago',
            venc: venda.venc,
            parcela_num: venda.parcela_num,
            parcela_total: venda.parcela_total,
            receita_valor: recebido,
            custo_valor: 0,
            lucro_valor: recebido,
            // Mesma data de criação: é o que mantém as duas linhas na mesma compra.
            created_at: venda.created_at,
          },
        ],
      });
      toast(`Recebido ${fmt(recebido)}! Restam ${fmt(remanescente)} em aberto.`, 'ok');
      return true;
    } catch (e) {
      toast('Erro: ' + (e as Error).message, 'err');
      return false;
    }
  }

  return (
    <DataContext.Provider
      value={{
        essencias,
        insumos,
        perfumes,
        vendas,
        clientes,
        vendedores,
        lancamentos,
        syncStatus,
        syncMsg,
        loading,
        loadAll,
        saveEssencia,
        deleteEssencia: deleteEssenciaFn,
        saveInsumo,
        deleteInsumo: deleteInsumoFn,
        reporEstoque,
        savePerfume,
        deletePerfume: deletePerfumeFn,
        saveCliente,
        deleteCliente: deleteClienteFn,
        saveVendedor,
        deleteVendedor: deleteVendedorFn,
        saveLancamento,
        deleteLancamento: deleteLancamentoFn,
        deleteVendaCompra,
        editarVendaCompra,
        vender,
        baixarVenda,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
