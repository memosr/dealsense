import { describe, expect, it } from 'vitest';
import { evaluateDiscount } from '@/lib/discount';
import type { PricePoint } from '@/lib/history';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-05T12:00:00').getTime();
const d = (daysAgo: number) => NOW - daysAgo * DAY;

describe('evaluateDiscount', () => {
  it('üstü çizili fiyat yoksa iddia yok', () => {
    expect(evaluateDiscount([{ t: d(1), p: 100 }]).status).toBe('no-claim');
    expect(evaluateDiscount([]).status).toBe('no-claim');
  });

  it('önce yükseltip sonra indirim: şüpheli', () => {
    const points: PricePoint[] = [
      { t: d(8), p: 799 }, // indirimden önce ucuzdu
      { t: d(5), p: 999 }, // fiyat yükseltildi
      { t: d(1), p: 899, r: 999 }, // "999'dan 899'a indirim"
    ];
    const v = evaluateDiscount(points);
    expect(v.status).toBe('suspicious');
    expect(v.lowestBefore).toEqual({ p: 799, t: d(8) });
    expect(v.claimed).toBe(999);
  });

  it('10 günü gördük ve çelişki yok: tutarlı', () => {
    const points: PricePoint[] = [
      { t: d(12), p: 1000 },
      { t: d(7), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('consistent');
  });

  it('indirimden önce kaydımız yoksa yetersiz veri', () => {
    const v = evaluateDiscount([{ t: d(2), p: 850, r: 1000 }, { t: d(0), p: 850, r: 1000 }]);
    expect(v.status).toBe('insufficient');
    expect(v.discountSeenSince).toBe(d(2));
  });

  it('10 günün sadece bir kısmını gördüysek ve çelişki yoksa yetersiz veri', () => {
    const points: PricePoint[] = [
      { t: d(4), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('insufficient');
  });

  it('kısmi veride bile daha ucuz fiyat gördüysek şüpheli', () => {
    const points: PricePoint[] = [
      { t: d(4), p: 700 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('suspicious');
  });

  it('indirim günlerindeki düşük fiyatı "önceki fiyat" sanmaz', () => {
    const points: PricePoint[] = [
      { t: d(15), p: 1000 },
      { t: d(9), p: 1000 },
      { t: d(3), p: 850, r: 1000 },
      { t: d(1), p: 800, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('consistent');
  });

  it('10 günden eski ucuz fiyat hesaba katılmaz', () => {
    const points: PricePoint[] = [
      { t: d(20), p: 500 },
      { t: d(12), p: 1000 },
      { t: d(6), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('consistent');
  });

  it('küçük yuvarlama farkını şüpheli saymaz', () => {
    const points: PricePoint[] = [
      { t: d(10), p: 913.9 },
      { t: d(1), p: 868.3, r: 914 },
    ];
    expect(evaluateDiscount(points).status).toBe('consistent');
  });

  // Claude Code incelemesi Ö3: doğrulanmış iki karşı örnek
  it('pencereden hemen önce ucuz fiyat görülmüşse "çelişmiyor" demez (A)', () => {
    const points: PricePoint[] = [
      { t: d(12), p: 500 },
      { t: d(2), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('insufficient');
  });
  it('çok eski bir kayıt pencereyi kapsamış saymaz (B)', () => {
    const points: PricePoint[] = [
      { t: d(30), p: 1000 },
      { t: d(2), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('insufficient');
  });
  it('pencereden hemen önceki kayıt iddiayla uyumluysa kapsamış sayar', () => {
    const points: PricePoint[] = [
      { t: d(12), p: 1000 },
      { t: d(4), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('consistent');
  });
  it('pencere başında kayıt varsa daha önceki ucuz fiyat sonucu değiştirmez', () => {
    const points: PricePoint[] = [
      { t: d(13), p: 500 },
      { t: d(10.5), p: 1000 },
      { t: d(5), p: 1000 },
      { t: d(1), p: 850, r: 1000 },
    ];
    expect(evaluateDiscount(points).status).toBe('consistent');
  });
});
