import { describe, expect, it } from 'vitest';
import { isShippingFree, parseShipping } from '@/lib/product';
import { ratingLine, shippingLine, shippingShort } from '@/lib/labels';

// Metinler Aralık 2026'da canlı sayfalarda görülen ifadelerdir.
describe('parseShipping', () => {
  it('ücretsiz kargo ifadelerini tanır', () => {
    expect(parseShipping('Ücretsiz Kargo')).toEqual({ kind: 'free' });
    expect(parseShipping('Kargo Bedava')).toEqual({ kind: 'free' });
    expect(parseShipping('KARGOBEDAVA')).toEqual({ kind: 'free' });
    expect(parseShipping('ÜCRETSİZ teslimat 7 Aralık Pazartesi')).toEqual({ kind: 'free' });
  });
  it('eşikli ifadeleri tanır', () => {
    expect(parseShipping('350 TL ve Üzeri Kargo Bedava')).toEqual({ kind: 'threshold', threshold: 350 });
    expect(parseShipping('11 saat 54dk içinde sipariş verirsen bugün kargoda | 300 TL üzeri kargo bedava')).toEqual({
      kind: 'threshold',
      threshold: 300,
    });
    expect(parseShipping('1.500 TL ve üzeri ücretsiz kargo')).toEqual({ kind: 'threshold', threshold: 1500 });
    expect(parseShipping('300 TL üzeri siparişlerde ÜCRETSİZ kargo')).toEqual({ kind: 'threshold', threshold: 300 });
  });
  it('kargo bilgisi yoksa null döner', () => {
    expect(parseShipping('Tahmini 7 Aralık Pazartesi günü kargoda')).toBeNull();
    expect(parseShipping('Teslimat Adresi Şişli, İstanbul')).toBeNull();
    expect(parseShipping('')).toBeNull();
    expect(parseShipping(null)).toBeNull();
  });
});

describe('parseRating', () => {
  it('puanı metinden okur', async () => {
    const { parseRating } = await import('@/lib/product');
    expect(parseRating('5 yıldız üzerinden 4,7')).toBe(4.7);
    expect(parseRating('4,3 5 yıldız üzerinden 4,3')).toBe(4.3);
    expect(parseRating('yok')).toBeUndefined();
    expect(parseRating('1.830')).toBeUndefined();
  });
});

describe('isShippingFree', () => {
  it('eşiği fiyatla karşılaştırır', () => {
    expect(isShippingFree({ kind: 'threshold', threshold: 300 }, 2194)).toBe(true);
    expect(isShippingFree({ kind: 'threshold', threshold: 350 }, 132.1)).toBe(false);
    expect(isShippingFree({ kind: 'free' }, 10)).toBe(true);
    expect(isShippingFree(undefined, 10)).toBeNull();
  });
});

describe('etiketler', () => {
  it('puan satırını kurar', () => {
    expect(ratingLine(4.5, 89, 48)).toBe('★ 4,5 · 89 değerlendirme · 48 yorum');
    expect(ratingLine(4.6, 2607)).toBe('★ 4,6 · 2.607 değerlendirme');
    expect(ratingLine(undefined, 10)).toBeNull();
  });
  it('kargo satırını kurar, bilinmiyorsa göstermez', () => {
    expect(shippingLine({ kind: 'free' }, 100)).toBe('Kargo ücretsiz');
    expect(shippingLine({ kind: 'threshold', threshold: 300 }, 2194)).toBe('Kargo ücretsiz (300 TL ve üzeri)');
    expect(shippingLine({ kind: 'threshold', threshold: 350 }, 132.1)).toBe('Kargo ücretli: 350 TL ve üzeri siparişte ücretsiz');
    expect(shippingLine(undefined, 100)).toBeNull();
  });
  it('karşılaştırma için kısa kargo metni', () => {
    expect(shippingShort({ kind: 'threshold', threshold: 350 }, 132.1)).toBe('350 TL üzeri ücretsiz');
    expect(shippingShort({ kind: 'threshold', threshold: 300 }, 400)).toBe('Ücretsiz');
    expect(shippingShort(undefined, 400)).toBe('-');
  });
});
