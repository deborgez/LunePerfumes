'use client';

import { useMemo, useState } from 'react';
import './catalogo.css';

type Genero = 'feminino' | 'masculino' | 'compartilhavel';
interface Perfume {
  id: number;
  nome: string;
  marca: string | null;
  genero: Genero;
  preco: number;
  tipo: string | null;
  ml?: number;
  preco25?: number;
}

const SUFIXO_25 = / 25ml$/;

const eh25 = (p: Perfume) => p.ml === 25 || SUFIXO_25.test(p.nome);

// No cadastro, a versão de 25ml é um perfume à parte, com o mesmo nome. Aqui ela vira
// um segundo preço na linha do perfume de 100ml, com a mesma marca e gênero.
function juntar25ml(lista: Perfume[]): Perfume[] {
  const chave = (nome: string, p: Perfume) => `${nome}|${p.marca}|${p.genero}`;
  const de100 = new Map<string, Perfume>();
  for (const p of lista) if (!eh25(p)) de100.set(chave(p.nome, p), { ...p });
  const sozinhas: Perfume[] = [];
  for (const p of lista) {
    if (!eh25(p)) continue;
    const base = de100.get(chave(p.nome.replace(SUFIXO_25, ''), p));
    if (base) base.preco25 = p.preco;
    else sozinhas.push(p);
  }
  return [...de100.values(), ...sozinhas];
}

const GENERO_LABEL: Record<Genero, string> = {
  feminino: 'Feminino',
  masculino: 'Masculino',
  compartilhavel: 'Compartilhável',
};
const GENERO_INITIAL: Record<Genero, string> = {
  feminino: 'F',
  masculino: 'M',
  compartilhavel: 'C',
};
const GENERO_ORDER: Genero[] = ['feminino', 'masculino', 'compartilhavel'];

type GeneroFiltro = Genero | 'all';

function fmtPreco(v: number) {
  return v.toFixed(2).replace('.', ',');
}

function groupByMarca(perfumes: Perfume[]) {
  const marcas = new Map<string, Perfume[]>();
  for (const p of perfumes) {
    const key = p.marca && p.marca !== 'Não identificada' ? p.marca : 'Outras fragrâncias';
    if (!marcas.has(key)) marcas.set(key, []);
    marcas.get(key)!.push(p);
  }
  return [...marcas.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
}

export default function CatalogoClient({ perfumes: todos }: { perfumes: Perfume[] }) {
  const perfumes = useMemo(() => juntar25ml(todos), [todos]);
  const [q, setQ] = useState('');
  const [activeGenero, setActiveGenero] = useState<GeneroFiltro>('all');

  const counts = useMemo(() => {
    const c: Record<GeneroFiltro, number> = { all: perfumes.length, feminino: 0, masculino: 0, compartilhavel: 0 };
    perfumes.forEach((p) => {
      c[p.genero] = (c[p.genero] || 0) + 1;
    });
    return c;
  }, [perfumes]);

  const term = q.trim().toLowerCase();

  const sections = useMemo(() => {
    return GENERO_ORDER.map((genero) => {
      const doGenero = perfumes
        .filter((p) => p.genero === genero)
        .filter((p) => !term || p.nome.toLowerCase().includes(term) || (p.marca || '').toLowerCase().includes(term))
        .sort((a, b) => {
          const ma = a.marca && a.marca !== 'Não identificada' ? a.marca : 'zzz';
          const mb = b.marca && b.marca !== 'Não identificada' ? b.marca : 'zzz';
          if (ma !== mb) return ma.localeCompare(mb, 'pt-BR');
          return a.nome.localeCompare(b.nome, 'pt-BR');
        });
      return { genero, itens: doGenero, marcas: groupByMarca(doGenero) };
    }).filter((s) => activeGenero === 'all' || activeGenero === s.genero);
  }, [perfumes, term, activeGenero]);

  const anyVisible = sections.some((s) => s.itens.length > 0);

  return (
    <div className="catalogo-page">
      <div className="wrap">
        <header className="top">
          <div className="brandline">
            <span className="wordmark">
              <span className="logo">LUNE</span>
              <span className="sub">Perfumes</span>
            </span>
            <span className="tagline">Catálogo</span>
          </div>
          <p className="subhead">Fragrâncias inspiradas nas grandes casas de perfumaria — {perfumes.length} opções, frascos de 100ml{perfumes.some((p) => p.preco25) ? ' e 25ml' : ''}.</p>
          <p className="top-note">⏳ Prazo de produção: até 25 dias</p>
          <div className="controls">
            <label className="search">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Buscar perfume ou marca…"
                autoComplete="off"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <div className="chips" role="group" aria-label="Filtrar por gênero">
              <button className={`chip${activeGenero === 'all' ? ' active' : ''}`} onClick={() => setActiveGenero('all')}>
                Todos <span className="n">{counts.all}</span>
              </button>
              {GENERO_ORDER.map((g) => (
                <button key={g} className={`chip${activeGenero === g ? ' active' : ''}`} onClick={() => setActiveGenero(g)}>
                  {GENERO_LABEL[g]} <span className="n">{counts[g]}</span>
                </button>
              ))}
            </div>
          </div>
        </header>

        <main>
          {!anyVisible ? (
            <p className="empty-state">Nenhuma fragrância encontrada para essa busca.</p>
          ) : (
            sections.map((sec) =>
              sec.itens.length === 0 ? null : (
                <section key={sec.genero} className={`genero-section g-${sec.genero}`}>
                  <div className="genero-head">
                    <h2>{GENERO_LABEL[sec.genero]}</h2>
                    <span className="genero-count">{sec.itens.length} fragrâncias</span>
                  </div>
                  {sec.marcas.map(([marca, itens]) => (
                    <div key={marca} className="brand-group">
                      <h3 className="brand-name">{marca}</h3>
                      <ul className="item-list">
                        {itens.map((p) => (
                          <li key={p.id} className="item-row">
                            <span className="item-main">
                              <span className="item-name">
                                <span className={`item-genero item-genero--${p.genero}`} title={GENERO_LABEL[p.genero]}>
                                  {GENERO_INITIAL[p.genero]}
                                </span>
                                {p.nome}
                              </span>
                              <span className="item-meta">
                                {p.preco25 != null ? p.tipo || '\u00a0' : `${eh25(p) ? '25ml' : '100ml'}${p.tipo ? ` · ${p.tipo}` : ''}`}
                              </span>
                            </span>
                            <span className="item-price">
                              {p.preco25 != null ? (
                                <>
                                  <span className="item-price-linha">
                                    <span className="item-price-ml">100ml</span> R$ {fmtPreco(p.preco)}
                                  </span>
                                  <span className="item-price-linha">
                                    <span className="item-price-ml">25ml</span> R$ {fmtPreco(p.preco25)}
                                  </span>
                                </>
                              ) : (
                                <>R$ {fmtPreco(p.preco)}</>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              )
            )
          )}
        </main>
      </div>

      <footer>
        Lune Perfumes · preços sujeitos a alteração sem aviso prévio
      </footer>
    </div>
  );
}
