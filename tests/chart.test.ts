import { describe, expect, it } from 'vitest';
import { priceChartSvg, priceStats } from '@/lib/chart';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date('2026-12-01T10:00:00').getTime();

describe('priceStats', () => {
  it('boş geçmişte null döner', () => {
    expect(priceStats([])).toBeNull();
  });
  it('en düşük, en yüksek ve güncel fiyatı bulur', () => {
    const stats = priceStats([
      { t: T0 + DAY, p: 80 },
      { t: T0, p: 100 },
      { t: T0 + 2 * DAY, p: 120 },
    ]);
    expect(stats).toEqual({ current: 120, min: 80, max: 120, count: 3, since: T0 });
  });
});

describe('priceChartSvg', () => {
  it('boş geçmişte boş metin döner', () => {
    expect(priceChartSvg([])).toBe('');
  });
  it('tek noktada da geçerli SVG üretir', () => {
    const svg = priceChartSvg([{ t: T0, p: 350 }], { now: T0 });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<circle');
    expect(svg).not.toContain('NaN');
  });
  it('her nokta için bir işaret çizer', () => {
    const svg = priceChartSvg(
      [
        { t: T0, p: 100 },
        { t: T0 + DAY, p: 90 },
        { t: T0 + 2 * DAY, p: 95 },
      ],
      { now: T0 + 3 * DAY },
    );
    expect(svg.match(/<circle/g)).toHaveLength(3);
    expect(svg).not.toContain('NaN');
  });
});
