export function br(s: string | number | null | undefined): number {
  if (typeof s === 'number') return s;
  return parseFloat((s || '').toString().replace(/\./g, '').replace(',', '.')) || 0;
}

export function fmt(v: number | null | undefined): string {
  return (
    'R$ ' +
    parseFloat((v || 0).toString())
      .toFixed(2)
      .replace('.', ',')
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  );
}

export function fq(v: number | null | undefined, t: string | null | undefined): string {
  return parseFloat((v || 0).toString()).toFixed(0) + (t === 'ml' ? ' ml' : ' un');
}

// Data no fuso do aparelho (toISOString usa UTC e adianta o dia à noite no Brasil).
export function dataLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function tod(): string {
  return dataLocal(new Date());
}

export function fd(d: string | null | undefined): string {
  if (!d) return '—';
  const p = d.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}
