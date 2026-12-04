import { describe, expect, it } from 'vitest';
import { MAX_COMPARE, buildComparison } from '@/lib/compare';
import type { ProductHistory } from '@/lib/history';

const h = (id: string, prices: number[], extra: Partial<ProductHistory> = {}): { key: string; history: ProductHistory } => ({
  key: `product:trendyol:${id}`,
  history: {
    site: 'trendyol',
    id,
    name: `Ürün ${id}`,
    url: `https://www.trendyol.com/x-p-${id}`,
    currency: 'TRY',
    points: prices.map((p, i) => ({ t: 1_000 + i, p })),
    ...extra,
  },
});

describe('buildComparison', () => {
  it('en ucuz güncel fiyatı ve en yüksek puanı işaretler', () => {
    const c = buildComparison([h('1', [500, 450], { rating: 4.1 }), h('2', [420], { rating: 4.6 }), h('3', [600])]);
    expect(c.columns.map((x) => x.current)).toEqual([450, 420, 600]);
    expect(c.cheapest).toEqual(['product:trendyol:2']);
    expect(c.bestRated).toEqual(['product:trendyol:2']);
    expect(c.columns[0]!.lowestSeen).toBe(450);
    expect(c.columns[0]!.highestSeen).toBe(500);
  });
  it('herkes eşitse "en iyi" işaretlemez', () => {
    const c = buildComparison([h('1', [500]), h('2', [500])]);
    expect(c.cheapest).toEqual([]);
    expect(c.bestRated).toEqual([]);
  });
  it(`en fazla ${MAX_COMPARE} ürün alır`, () => {
    const c = buildComparison([h('1', [1]), h('2', [2]), h('3', [3]), h('4', [4])]);
    expect(c.columns).toHaveLength(MAX_COMPARE);
  });
  it('en çok değerlendirilen işaretlenir', () => {
    const c = buildComparison([h('1', [1], { ratingCount: 10 }), h('2', [2], { ratingCount: 500 })]);
    expect(c.mostRated).toEqual(['product:trendyol:2']);
  });
  it('herkesin kargosu ücretsizse kargo satırında işaret yok', () => {
    const free = { shipping: { kind: 'free' as const } };
    expect(buildComparison([h('1', [1], free), h('2', [2], free)]).freeShipping).toEqual([]);
    expect(buildComparison([h('1', [1], free), h('2', [2])]).freeShipping).toEqual(['product:trendyol:1']);
  });
  it('fiyat kaydı olmayan ürün çökertmez', () => {
    const c = buildComparison([h('1', []), h('2', [5])]);
    expect(c.columns[0]!.current).toBeNull();
    expect(c.cheapest).toEqual([]);
  });
  it('farklı para birimlerinde en ucuz işaretlenmez', () => {
    const c = buildComparison([h('1', [10]), h('2', [5], { currency: 'USD' })]);
    expect(c.cheapest).toEqual([]);
  });
});
