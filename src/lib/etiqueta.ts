// Gera a etiqueta de um frasco (14mm x 40mm) como PNG, renderizada em canvas.
// Usa a fonte real Panton (arquivos em /public/fonts), carregada sob demanda.
const DPI = 300;
const MM_TO_PX = (mm: number) => Math.round((mm / 25.4) * DPI);

const LARGURA_MM = 40;
const ALTURA_MM = 14;

// Tamanho de fonte de referência do Photoshop (4,24 pt) convertido para px
// na mesma resolução (300dpi) usada para gerar o canvas em alta definição.
const TAMANHO_FONTE_PT = 4.24;
const TAMANHO_FONTE_PX = (TAMANHO_FONTE_PT / 72) * DPI;

const FONTE = 'Panton';
const FONTE_FALLBACK = `"${FONTE}", "Helvetica Neue", Arial, sans-serif`;

let fontesCarregadas: Promise<void> | null = null;

function garantirFonteCarregada(): Promise<void> {
  if (!fontesCarregadas) {
    fontesCarregadas = (async () => {
      try {
        const [light, bold] = await Promise.all([
          new FontFace(FONTE, 'url(/fonts/Panton-LightItalic.ttf)', { style: 'italic', weight: '300' }).load(),
          new FontFace(FONTE, 'url(/fonts/Panton-Bold.ttf)', { style: 'normal', weight: '700' }).load(),
        ]);
        document.fonts.add(light);
        document.fonts.add(bold);
      } catch {
        // segue com a fonte de fallback caso o arquivo não carregue
      }
    })();
  }
  return fontesCarregadas;
}

const BG_URL = '/etiqueta-bg-lune.png';
let bgCarregado: Promise<HTMLImageElement | null> | null = null;

function carregarImagemFundo(): Promise<HTMLImageElement | null> {
  if (!bgCarregado) {
    bgCarregado = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = BG_URL;
    });
  }
  return bgCarregado;
}

// A fonte Panton (versão trial) não tem os glifos acentuados do português —
// letras como "â"/"ç"/"ã" saem como caractere quebrado. Removemos os acentos
// do texto renderizado para evitar isso.
function semAcentos(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function ajustarFonte(ctx: CanvasRenderingContext2D, texto: string, larguraMax: number, fontePadrao: number, prefixo: string): number {
  let tamanho = fontePadrao;
  ctx.font = `${prefixo} ${tamanho}px ${FONTE_FALLBACK}`;
  while (ctx.measureText(texto).width > larguraMax && tamanho > 6) {
    tamanho -= 1;
    ctx.font = `${prefixo} ${tamanho}px ${FONTE_FALLBACK}`;
  }
  return tamanho;
}

export type ModeloEtiqueta = 'horizontal' | 'vertical';

interface Faixa {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

// Localiza no PNG de fundo as duas linhas do logo ("LU" em cima, "NE" embaixo).
function localizarLogo(bg: HTMLImageElement): { lu: Faixa; ne: Faixa } | null {
  const c = document.createElement('canvas');
  c.width = bg.width;
  c.height = bg.height;
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(bg, 0, 0);
  const { data } = cx.getImageData(0, 0, c.width, c.height);
  const tinta = (x: number, y: number) => {
    const i = (y * c.width + x) * 4;
    return data[i + 3] > 40 && (data[i] + data[i + 1] + data[i + 2]) / 3 < 170;
  };
  const linhas: boolean[] = [];
  for (let y = 0; y < c.height; y++) {
    let ink = false;
    for (let x = 0; x < c.width && !ink; x++) ink = tinta(x, y);
    linhas.push(ink);
  }
  const primeira = linhas.indexOf(true);
  const ultima = linhas.lastIndexOf(true);
  if (primeira < 0) return null;
  // Maior intervalo sem tinta entre as duas linhas de letras.
  let melhor = { ini: 0, tam: 0 };
  for (let y = primeira; y <= ultima; ) {
    if (linhas[y]) {
      y++;
      continue;
    }
    const ini = y;
    while (y <= ultima && !linhas[y]) y++;
    if (y - ini > melhor.tam) melhor = { ini, tam: y - ini };
  }
  if (!melhor.tam) return null;
  const faixa = (y0: number, y1: number): Faixa => {
    let x0 = c.width,
      x1 = -1;
    for (let y = y0; y <= y1; y++)
      for (let x = 0; x < c.width; x++)
        if (tinta(x, y)) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
        }
    return { x0, x1: x1 + 1, y0, y1: y1 + 1 };
  };
  return { lu: faixa(primeira, melhor.ini - 1), ne: faixa(melhor.ini + melhor.tam, ultima) };
}

// Modelo 2: "LU" e "NE" giram 90° no sentido horário e ficam um embaixo do outro,
// de modo que LUNE se lê na vertical, de cima para baixo.
function desenharLogoVertical(ctx: CanvasRenderingContext2D, bg: HTMLImageElement, w: number, h: number) {
  const logo = localizarLogo(bg);
  if (!logo) return;
  const { lu, ne } = logo;
  const sx = w / bg.width;
  const sy = h / bg.height;
  const xMin = Math.min(lu.x0, ne.x0);
  const xMax = Math.max(lu.x1, ne.x1);

  // Apaga o logo original (o fundo é esticado até o tamanho da etiqueta).
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(xMin * sx - 4, lu.y0 * sy - 4, (xMax - xMin) * sx + 8, (ne.y1 - lu.y0) * sy + 8);

  const alturaLinha = Math.max(lu.y1 - lu.y0, ne.y1 - ne.y0);
  const espaco = alturaLinha * 0.35 * sx;
  const comprimento = (f: Faixa) => (f.x1 - f.x0) * sx;
  const total = comprimento(lu) + espaco + comprimento(ne);
  const k = Math.min(1, (h * 0.8) / total);
  const centroX = ((xMin + xMax) / 2) * sx;

  let topo = (h - total * k) / 2;
  for (const f of [lu, ne]) {
    const larg = (f.x1 - f.x0) * sx * k;
    const alt = (f.y1 - f.y0) * sx * k;
    ctx.save();
    ctx.translate(centroX, topo + larg / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(bg, f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0, -larg / 2, -alt / 2, larg, alt);
    ctx.restore();
    topo += larg + espaco * k;
  }
}

export async function gerarEtiquetaPng(clienteNome: string, perfumeNome: string, modelo: ModeloEtiqueta = 'horizontal', original = false): Promise<Blob> {
  const [, bg] = await Promise.all([garantirFonteCarregada(), carregarImagemFundo()]);

  const w = MM_TO_PX(LARGURA_MM);
  const h = MM_TO_PX(ALTURA_MM);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  if (bg) {
    ctx.drawImage(bg, 0, 0, w, h);
    if (modelo === 'vertical') desenharLogoVertical(ctx, bg, w, h);
  }
  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'middle';

  const padEsq = Math.round(w * 0.045);
  const padDir = Math.round(w * 0.04);
  const larguraLogo = w * 0.19;
  const larguraTexto = w - padEsq - padDir - larguraLogo;

  const linha1 = 'Produzido e envazado especialmente para';
  const linha2 = semAcentos(clienteNome.trim() || 'Cliente');
  const linha3 = semAcentos('Fragrância inspirada em');
  const linha4 = semAcentos(perfumeNome.trim().toUpperCase());

  ctx.textAlign = 'left';

  const f1 = ajustarFonte(ctx, linha1, larguraTexto, TAMANHO_FONTE_PX, 'italic 300');
  const f2 = ajustarFonte(ctx, linha2, larguraTexto, TAMANHO_FONTE_PX, '700');
  const f3 = ajustarFonte(ctx, linha3, larguraTexto, TAMANHO_FONTE_PX, 'italic 300');
  const f4 = ajustarFonte(ctx, linha4, larguraTexto, TAMANHO_FONTE_PX, '700');

  const y1 = h * 0.255;
  const y2 = h * 0.395;
  const y3 = h * 0.605;
  // Original: sem a linha "inspirada em"; o nome do perfume sobe para o lugar dela.
  const y4 = original ? h * 0.65 : h * 0.745;

  ctx.font = `italic 300 ${f1}px ${FONTE_FALLBACK}`;
  ctx.fillText(linha1, padEsq, y1, larguraTexto);

  ctx.font = `700 ${f2}px ${FONTE_FALLBACK}`;
  ctx.fillText(linha2, padEsq, y2, larguraTexto);

  if (!original) {
    ctx.font = `italic 300 ${f3}px ${FONTE_FALLBACK}`;
    ctx.fillText(linha3, padEsq, y3, larguraTexto);
  }

  ctx.font = `700 ${f4}px ${FONTE_FALLBACK}`;
  ctx.fillText(linha4, padEsq, y4, larguraTexto);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Falha ao gerar imagem da etiqueta'));
    }, 'image/png');
  });
}

export async function baixarEtiqueta(clienteNome: string, perfumeNome: string, modelo: ModeloEtiqueta = 'horizontal', original = false): Promise<void> {
  const blob = await gerarEtiquetaPng(clienteNome, perfumeNome, modelo, original);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const nomeArquivo = `etiqueta-${modelo}-${perfumeNome}-${clienteNome || 'cliente'}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  a.download = `${nomeArquivo}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
