// Harici kütüphane olmadan basit bir fiyat grafiği (SVG) üretir.
// Sadece sayılar ve tarihler kullanılır; sayfadan gelen metin SVG'ye girmez.
import type { PricePoint } from './history';

export interface ChartOptions {
  width?: number;
  height?: number;
  now?: number;
}

const fmtShort = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
const fmtDate = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit' });

/**
 * Basamaklı çizgi grafiği: fiyat bir sonraki değişime kadar sabit kalır.
 * Son nokta "şimdi"ye kadar uzatılır.
 */
export function priceChartSvg(points: PricePoint[], options: ChartOptions = {}): string {
  const width = options.width ?? 320;
  const height = options.height ?? 160;
  const pad = { top: 12, right: 12, bottom: 24, left: 48 };

  if (points.length === 0) return '';

  const sorted = [...points].sort((a, b) => a.t - b.t);
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const end = Math.max(options.now ?? last.t, last.t);
  const start = first.t;
  const span = Math.max(end - start, 60 * 60 * 1000); // en az 1 saat

  const prices = sorted.map((pt) => pt.p);
  let min = Math.min(...prices);
  let max = Math.max(...prices);
  if (min === max) {
    min = min * 0.95;
    max = max * 1.05;
  }

  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (t: number) => pad.left + ((t - start) / span) * innerW;
  const y = (p: number) => pad.top + (1 - (p - min) / (max - min)) * innerH;
  const r = (n: number) => Math.round(n * 10) / 10;

  // Basamaklı yol
  let d = `M${r(x(first.t))},${r(y(first.p))}`;
  for (let i = 1; i < sorted.length; i++) {
    const pt = sorted[i]!;
    d += ` H${r(x(pt.t))} V${r(y(pt.p))}`;
  }
  d += ` H${r(x(end))}`;

  const dots = sorted
    .map((pt) => `<circle cx="${r(x(pt.t))}" cy="${r(y(pt.p))}" r="3" class="dot"/>`)
    .join('');

  const yLabels = [max, (max + min) / 2, min]
    .map(
      (p) =>
        `<text x="${pad.left - 6}" y="${r(y(p)) + 4}" text-anchor="end" class="label">${fmtShort.format(p)}</text>` +
        `<line x1="${pad.left}" x2="${width - pad.right}" y1="${r(y(p))}" y2="${r(y(p))}" class="grid"/>`,
    )
    .join('');

  const xLabels =
    `<text x="${pad.left}" y="${height - 6}" class="label">${fmtDate.format(start)}</text>` +
    `<text x="${width - pad.right}" y="${height - 6}" text-anchor="end" class="label">${fmtDate.format(end)}</text>`;

  return (
    `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Fiyat geçmişi grafiği" xmlns="http://www.w3.org/2000/svg">` +
    yLabels +
    xLabels +
    `<path d="${d}" class="line" fill="none"/>` +
    dots +
    `</svg>`
  );
}

export interface PriceStats {
  current: number;
  min: number;
  max: number;
  count: number;
  since: number;
}

export function priceStats(points: PricePoint[]): PriceStats | null {
  if (points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.t - b.t);
  const prices = sorted.map((pt) => pt.p);
  return {
    current: sorted[sorted.length - 1]!.p,
    min: Math.min(...prices),
    max: Math.max(...prices),
    count: sorted.length,
    since: sorted[0]!.t,
  };
}
