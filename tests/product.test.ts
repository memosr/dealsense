import { describe, expect, it } from 'vitest';
import { buildSnapshot, detectProduct, parsePrice } from '@/lib/product';

const snapshotFromLdJson = (url: string, ldTexts: string[], referenceText?: string | null) =>
  buildSnapshot(url, { ldTexts, referenceText });

const TY_URL = 'https://www.trendyol.com/nutriful/ibn-i-sina-macunu-p-746559802?boutiqueId=61';
const HB_P_URL = 'https://www.hepsiburada.com/jbl-tune-730bt-p-HBCV0000DF0F59';
const HB_PM_URL = 'https://www.hepsiburada.com/menard-tsukika-cream-pm-HB00000GW86F';

const ld = (sku: string, price: unknown, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Örnek Ürün',
    sku,
    ...extra,
    offers: { '@type': 'Offer', price, priceCurrency: 'TRY' },
  });

describe('detectProduct', () => {
  it('Trendyol ürün kodunu bulur', () => {
    expect(detectProduct(TY_URL)).toEqual({ site: 'trendyol', id: '746559802' });
  });
  it('Hepsiburada -p- ve -pm- adreslerini bulur', () => {
    expect(detectProduct(HB_P_URL)).toEqual({ site: 'hepsiburada', id: 'HBCV0000DF0F59' });
    expect(detectProduct(HB_PM_URL)).toEqual({ site: 'hepsiburada', id: 'HB00000GW86F' });
  });
  it('ürün sayfası değilse null döner', () => {
    expect(detectProduct('https://www.trendyol.com/sr?q=telefon')).toBeNull();
    expect(detectProduct('https://www.hepsiburada.com/ara?q=kulaklik')).toBeNull();
    expect(detectProduct('https://www.amazon.com.tr/dp/B0CCSVYWMH')).toBeNull();
    expect(detectProduct('bozuk adres')).toBeNull();
  });
});

describe('parsePrice', () => {
  it('farklı biçimleri okur', () => {
    expect(parsePrice('350.00')).toBe(350);
    expect(parsePrice('868.3')).toBe(868.3);
    expect(parsePrice('36.999,00TL')).toBe(36999);
    expect(parsePrice('2.194,00 TL')).toBe(2194);
    expect(parsePrice('1.020 TL')).toBe(1020);
    expect(parsePrice('914 TL')).toBe(914);
    expect(parsePrice('350 TL(1,46 TL / Ml)')).toBe(350);
    expect(parsePrice('1,299.90')).toBe(1299.9);
    expect(parsePrice(42)).toBe(42);
  });
  it('geçersiz değerde null döner', () => {
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('ücretsiz')).toBeNull();
    expect(parsePrice(0)).toBeNull();
    expect(parsePrice(undefined)).toBeNull();
  });
});

describe('snapshotFromLdJson', () => {
  it('Trendyol ürün özetini çıkarır ve adresi temizler', () => {
    const snap = snapshotFromLdJson(TY_URL, ['{bozuk', ld('746559802', '350.00')]);
    expect(snap).toEqual({
      site: 'trendyol',
      id: '746559802',
      name: 'Örnek Ürün',
      price: 350,
      currency: 'TRY',
      url: 'https://www.trendyol.com/nutriful/ibn-i-sina-macunu-p-746559802',
    });
  });
  it('başka ürünün verisi kalmışsa kaydetmez', () => {
    expect(snapshotFromLdJson(TY_URL, [ld('111', '350.00')])).toBeNull();
    expect(snapshotFromLdJson(HB_P_URL, [ld('HBCV999', '350.00')])).toBeNull();
  });
  it('başka ürünün verisi kalmışsa sayfadaki fiyat kutusundan okur', () => {
    const snap = buildSnapshot(TY_URL, {
      ldTexts: [ld('111', '350.00')],
      priceText: '1.249,90 TL',
      referenceText: '1.499 TL',
      nameText: ' Yeni Renk Ürün ',
    });
    expect(snap).toEqual({
      site: 'trendyol',
      id: '746559802',
      name: 'Yeni Renk Ürün',
      price: 1249.9,
      ref: 1499,
      currency: 'TRY',
      url: 'https://www.trendyol.com/nutriful/ibn-i-sina-macunu-p-746559802',
    });
  });
  it('JSON-LD adresi bu ürünü gösteriyorsa ürün kodu farklı olsa da kabul eder', () => {
    const snap = buildSnapshot(HB_PM_URL, {
      ldTexts: [ld('HBV00000GW86G', '440.00', { offers: { price: '440.00', priceCurrency: 'TRY', url: HB_PM_URL } })],
      priceText: null,
    });
    expect(snap?.price).toBe(440);
  });
  it('puanı okur', () => {
    const snap = buildSnapshot(TY_URL, { ldTexts: [ld('746559802', '350.00', { aggregateRating: { ratingValue: 3.9 } })] });
    expect(snap?.rating).toBe(3.9);
  });
  it('ne JSON-LD ne fiyat kutusu varsa null döner', () => {
    expect(buildSnapshot(TY_URL, { ldTexts: [], priceText: null })).toBeNull();
  });
  it('Hepsiburada -pm- adresinde farklı ürün kodunu kabul eder', () => {
    const snap = snapshotFromLdJson(HB_PM_URL, [ld('HBV00000GW86G', '440.00')]);
    expect(snap?.site).toBe('hepsiburada');
    expect(snap?.id).toBe('HB00000GW86F');
    expect(snap?.price).toBe(440);
  });
  it('@graph içindeki ürünü de bulur', () => {
    const graph = JSON.stringify({ '@graph': [{ '@type': 'WebPage' }, JSON.parse(ld('746559802', 99))] });
    expect(snapshotFromLdJson(TY_URL, [graph])?.price).toBe(99);
  });
  it('üstü çizili fiyatı sadece güncel fiyattan yüksekse alır', () => {
    expect(snapshotFromLdJson(HB_P_URL, [ld('HBCV0000DF0F59', '2194.00')], '3.999 TL')?.ref).toBe(3999);
    expect(snapshotFromLdJson(HB_P_URL, [ld('HBCV0000DF0F59', '2194.00')], '2.000 TL')?.ref).toBeUndefined();
    expect(snapshotFromLdJson(HB_P_URL, [ld('HBCV0000DF0F59', '2194.00')], null)?.ref).toBeUndefined();
  });
});

describe('puan, değerlendirme ve ürün grubu', () => {
  it('ürünün kendi puanını ve sayılarını okur', () => {
    const snap = buildSnapshot(TY_URL, {
      ldTexts: [ld('746559802', '350.00', { aggregateRating: { ratingValue: 4.5, ratingCount: 89, reviewCount: 48 } })],
    });
    expect(snap).toMatchObject({ rating: 4.5, ratingCount: 89, reviewCount: 48 });
  });

  // Canlı sayfada görülen yapı: ürün kodu = grup kodu, varyantlar başka kodlarla.
  const group = (groupId: string) =>
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ProductGroup',
      productGroupID: groupId,
      sku: groupId,
      name: 'Örnek Kablo Koruyucu',
      aggregateRating: { ratingValue: 4.6, ratingCount: 2607, reviewCount: 1016 },
      hasVariant: [
        { '@type': 'Product', sku: '1158949280', offers: { price: '151.9', priceCurrency: 'TRY' } },
        { '@type': 'Product', sku: '757653233', offers: { price: '130.88', priceCurrency: 'TRY' } },
      ],
    });
  const GROUP_URL = 'https://www.trendyol.com/ornek/kablo-koruyucu-p-1078166090';

  it('ürün grubundaki puanı alır, fiyatı fiyat kutusundan okur', () => {
    const snap = buildSnapshot(GROUP_URL, {
      ldTexts: [group('1078166090')],
      priceText: '132,10 TL',
      referenceText: '139,05 TL',
      nameText: 'Örnek Kablo Koruyucu Pembe',
      shippingText: '350 TL ve Üzeri Kargo Bedava | Teslimat Adresi',
    });
    expect(snap).toMatchObject({
      id: '1078166090',
      name: 'Örnek Kablo Koruyucu Pembe',
      price: 132.1,
      ref: 139.05,
      rating: 4.6,
      ratingCount: 2607,
      reviewCount: 1016,
      shipping: { kind: 'threshold', threshold: 350 },
    });
  });
  it('varyant sayfasında gruptaki kendi varyantının fiyatını kullanır', () => {
    const snap = buildSnapshot('https://www.trendyol.com/ornek/kablo-koruyucu-p-757653233', { ldTexts: [group('1078166090')] });
    expect(snap).toMatchObject({ price: 130.88, rating: 4.6 });
  });
  it('başka ürünün grubundan puan almaz (sayfa yenilenmeden geçiş)', () => {
    const snap = buildSnapshot(TY_URL, { ldTexts: [group('1078166090')], priceText: '599 TL', nameText: 'Yeni Ürün' });
    expect(snap?.price).toBe(599);
    expect(snap?.rating).toBeUndefined();
  });
});
