import { describe, expect, it } from 'vitest';
import { addPoint as addPointOrNull } from '@/lib/history';
import type { ProductHistory } from '@/lib/history';

const addPoint = (h: ProductHistory | undefined, ...rest: [ProductSnapshot, number]) => addPointOrNull(h, ...rest)!;
import type { ProductSnapshot } from '@/lib/product';

const snap = (price: number, ref?: number): ProductSnapshot => ({
  site: 'trendyol',
  id: '1',
  name: 'Ürün',
  price,
  ...(ref !== undefined ? { ref } : {}),
  currency: 'TRY',
  url: 'https://www.trendyol.com/x-p-1',
});

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date('2026-12-01T10:00:00').getTime();

describe('addPoint', () => {
  it('ilk kaydı oluşturur', () => {
    const h = addPoint(undefined, snap(100), T0);
    expect(h.points).toEqual([{ t: T0, p: 100 }]);
  });
  it('aynı gün aynı fiyatı tekrar eklemez', () => {
    let h = addPoint(undefined, snap(100), T0);
    h = addPoint(h, snap(100), T0 + 60_000);
    expect(h.points).toHaveLength(1);
  });
  it('fiyat değişince aynı gün de ekler', () => {
    let h = addPoint(undefined, snap(100), T0);
    h = addPoint(h, snap(90), T0 + 60_000);
    expect(h.points.map((x) => x.p)).toEqual([100, 90]);
  });
  it('ertesi gün aynı fiyatı yeni nokta olarak ekler', () => {
    let h = addPoint(undefined, snap(100), T0);
    h = addPoint(h, snap(100), T0 + DAY);
    expect(h.points).toHaveLength(2);
  });
  it('üstü çizili fiyat ortaya çıkınca aynı gün de ekler ve saklar', () => {
    let h = addPoint(undefined, snap(100), T0);
    h = addPoint(h, snap(100, 120), T0 + 60_000);
    expect(h.points).toEqual([
      { t: T0, p: 100 },
      { t: T0 + 60_000, p: 100, r: 120 },
    ]);
  });
});
