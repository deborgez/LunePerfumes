'use client';

import { nomeComVolume } from '@/lib/vendasGrouping';
import { useEffect, useState } from 'react';
import { IconCheck, IconShoppingCart } from '@tabler/icons-react';
import { Btn, Card, CardHeader, FormGroup, Input, MaskedDecimalInput, Select } from '@/components/shared/ui';
import SearchSelect from '@/components/shared/SearchSelect';
import RecebedorField from './RecebedorField';
import { useData } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import { gi, receitaOf } from '@/lib/business';
import { fmt } from '@/lib/format';

export default function VendaForm() {
  const { perfumes, essencias, insumos, clientes, vendedores, vender } = useData();
  const toast = useToast();

  const [perfId, setPerfId] = useState<number | ''>(perfumes[0]?.id ?? '');
  const [preco, setPreco] = useState(0);
  const [qty, setQty] = useState('1');
  const [tipo, setTipo] = useState<'avista' | 'prazo' | 'presente'>('avista');
  const presente = tipo === 'presente';
  const [clienteId, setClienteId] = useState<number | ''>('');
  const [vendedorId, setVendedorId] = useState<number | ''>('');
  const [recDiferente, setRecDiferente] = useState(false);
  const [recebedor, setRecebedor] = useState('');
  const [venc, setVenc] = useState('');
  const [parcelado, setParcelado] = useState(false);
  const [parcelas, setParcelas] = useState('2');
  const [saving, setSaving] = useState(false);

  const currentPerfId = perfId === '' ? perfumes[0]?.id : perfId;
  const p = perfumes.find((x) => x.id === currentPerfId);
  const qtyN = parseInt(qty) || 1;
  const parcelasN = Math.max(2, parseInt(parcelas) || 2);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset price field to the perfume's default when selection changes
    if (p) setPreco(p.preco);
  }, [p]);

  let resumo: { itens: { nome: string; qtd: string }[]; receita: number; custo: number; lucro: number; margem: number } | null = null;
  if (p) {
    let custo = 0;
    const rec = receitaOf(p);
    const itens = rec
      .map((r) => {
        const it = gi(r.tipo, r.itemId ?? r.item_id ?? 0, essencias, insumos);
        if (!it) return null;
        custo += it.unit * r.qtd;
        const unidade = r.tipo === 'essencia' || (it as { tipo?: string }).tipo === 'ml' ? ' ml' : ' un';
        return { nome: it.nome.split(' (')[0], qtd: `${r.qtd * qtyN}${unidade}` };
      })
      .filter((x): x is { nome: string; qtd: string } => x !== null);
    custo *= qtyN;
    const receita = presente ? 0 : preco * qtyN;
    const lucro = receita - custo;
    const margem = receita > 0 ? Math.round((lucro / receita) * 100) : 0;
    resumo = { itens, receita, custo, lucro, margem };
  }

  async function handleVender() {
    if (!currentPerfId) {
      toast('Selecione um perfume', 'err');
      return;
    }
    if (!clienteId) {
      toast('Selecione o cliente', 'err');
      return;
    }
    if (recDiferente && !recebedor.trim()) {
      toast('Informe o nome de quem vai receber', 'err');
      return;
    }
    if (tipo === 'prazo' && !venc) {
      toast(parcelado ? 'Informe o vencimento da 1ª parcela' : 'Informe o vencimento', 'err');
      return;
    }
    const cli = clientes.find((c) => c.id === clienteId);
    const vdr = vendedores.find((v) => v.id === vendedorId);
    setSaving(true);
    const ok = await vender({
      perfId: currentPerfId,
      qty: qtyN,
      tipo: presente ? 'avista' : tipo,
      cliente: cli?.nome || '',
      clienteId: clienteId || null,
      vendedor: vdr?.nome || '',
      vendedorId: vendedorId || null,
      recebedor: recDiferente ? recebedor.trim() : '',
      venc,
      parcelado,
      parcelas: parcelasN,
      precoUnit: presente ? 0 : preco,
    });
    setSaving(false);
    if (ok) {
      setQty('1');
      setClienteId('');
      setVendedorId('');
      setRecDiferente(false);
      setRecebedor('');
      setVenc('');
      setParcelado(false);
      setParcelas('2');
      // Para a próxima venda não sair zerada sem querer.
      if (presente) setTipo('avista');
    }
  }

  return (
    <Card>
      <CardHeader title="Nova venda" icon={<IconShoppingCart size={17} />} />
      <div className="mb-2.5">
        <FormGroup label="Perfume">
          {!perfumes.length ? (
            <Select disabled value="">
              <option value="">— Cadastre perfumes primeiro —</option>
            </Select>
          ) : (
            <SearchSelect
              options={perfumes.map((p) => ({ value: p.id, label: nomeComVolume(p), sublabel: `${p.marca} — ${fmt(p.preco)}` }))}
              value={currentPerfId ?? ''}
              onChange={setPerfId}
              placeholder="Buscar perfume..."
              emptyMessage="Nenhum perfume encontrado"
            />
          )}
        </FormGroup>
      </div>
      <div className="mb-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-3">
        <FormGroup label="Quantidade">
          <Input type="number" min={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
        </FormGroup>
        <FormGroup label="Valor unitário">
          {presente ? (
            <Input value="0,00" disabled aria-label="Valor unitário" />
          ) : (
            <MaskedDecimalInput value={preco} onChange={setPreco} placeholder="0,00" />
          )}
        </FormGroup>
        <FormGroup label="Modalidade">
          <Select value={tipo} onChange={(e) => setTipo(e.target.value as 'avista' | 'prazo' | 'presente')}>
            <option value="avista">À vista</option>
            <option value="prazo">A prazo</option>
            <option value="presente">Presente</option>
          </Select>
        </FormGroup>
      </div>

      <div className="mb-2.5">
        <FormGroup label="Comprador (cliente)">
          {!clientes.length ? (
            <Select disabled value="">
              <option value="">— Cadastre clientes primeiro —</option>
            </Select>
          ) : (
            <SearchSelect
              options={clientes.map((c) => ({ value: c.id, label: c.nome }))}
              value={clienteId}
              onChange={setClienteId}
              placeholder="Buscar cliente..."
              emptyMessage="Nenhum cliente encontrado"
              allowClear
            />
          )}
        </FormGroup>
      </div>

      <RecebedorField diferente={recDiferente} nome={recebedor} onDiferente={setRecDiferente} onNome={setRecebedor} />

      <div className="mb-2.5">
        <FormGroup label="Vendedor (opcional)">
          {!vendedores.length ? (
            <Select disabled value="">
              <option value="">— Nenhum vendedor cadastrado —</option>
            </Select>
          ) : (
            <SearchSelect
              options={vendedores.map((v) => ({ value: v.id, label: v.nome }))}
              value={vendedorId}
              onChange={setVendedorId}
              placeholder="Buscar vendedor..."
              emptyMessage="Nenhum vendedor encontrado"
              allowClear
            />
          )}
        </FormGroup>
      </div>

      {tipo === 'prazo' && (
        <div>
          <div className="my-3.5 h-px bg-[var(--border)]" />
          <div className="mb-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <FormGroup label={parcelado ? '1ª parcela vence em' : 'Vencimento'}>
              <Input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
            </FormGroup>
          </div>

          <label className="mb-2.5 flex items-center gap-2 text-[13px] text-[var(--text)]">
            <input type="checkbox" checked={parcelado} onChange={(e) => setParcelado(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
            Parcelado?
          </label>

          {parcelado && (
            <div className="mb-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <FormGroup label="Quantidade de parcelas">
                <Input type="number" min={2} inputMode="numeric" value={parcelas} onChange={(e) => setParcelas(e.target.value)} />
              </FormGroup>
            </div>
          )}
        </div>
      )}

      {resumo && (
        <div className="my-2.5 rounded-[10px] border border-[var(--resumo-border)] bg-[var(--resumo-bg)] p-3.5 text-[13px]">
          <div className="mb-2 text-xs text-[var(--text-muted)]">
            Insumos consumidos <span className="text-[var(--text-hint)]">(custo/lucro abaixo são apenas referência — o Caixa contabiliza só a receita)</span>:
          </div>
          <div className="mb-2.5">
            {resumo.itens.map((it, i) => (
              <span
                key={i}
                className="mr-1 mb-1 inline-block rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-[3px] text-xs text-[var(--text)]"
              >
                {it.nome}: {it.qtd}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <div>
              <div className="mb-[3px] text-[11px] text-[var(--text-hint)]">Receita</div>
              <div className="text-base font-semibold" style={{ color: 'var(--green)' }}>
                {fmt(resumo.receita)}
              </div>
            </div>
            <div>
              <div className="mb-[3px] text-[11px] text-[var(--text-hint)]">Custo</div>
              <div className="text-base font-semibold" style={{ color: 'var(--red)' }}>
                {fmt(resumo.custo)}
              </div>
            </div>
            <div>
              <div className="mb-[3px] text-[11px] text-[var(--text-hint)]">Lucro</div>
              <div className="text-base font-semibold" style={{ color: resumo.lucro >= 0 ? 'var(--brand)' : 'var(--red)' }}>
                {fmt(resumo.lucro)}
              </div>
            </div>
            <div>
              <div className="mb-[3px] text-[11px] text-[var(--text-hint)]">Margem</div>
              <div className="text-base font-semibold" style={{ color: resumo.margem >= 0 ? 'var(--brand)' : 'var(--red)' }}>
                {resumo.margem}%
              </div>
            </div>
          </div>
          {tipo === 'prazo' && parcelado && (
            <div className="mt-2.5 text-xs text-[var(--text-hint)]">
              {parcelasN}x de {fmt(resumo.receita / parcelasN)}, vencendo a cada 30 dias a partir da data informada.
            </div>
          )}
        </div>
      )}

      <Btn variant="success" full className="mt-3" onClick={handleVender} disabled={saving || !perfumes.length}>
        <IconCheck size={16} /> Confirmar venda
      </Btn>
    </Card>
  );
}
