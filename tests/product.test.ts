import { describe, expect, it } from 'vitest';
import { MAX_NAME_LENGTH, buildSnapshot, detectProduct, parseLdPrice, parsePrice, parseRating, sanitizeCurrency } from '@/lib/product';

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
    offers: { '@type': 'Offer', price, priceCurrency: 'TRY' },
    ...extra,
  });

describe('detectProduct', () => {
  it('Trendyol ürün kodunu bulur', () => {
    expect(detectProduct(TY_URL)).toEqual({ site: 'trendyol', id: '746559802' });
  });
  it('Hepsiburada -p- ve -pm- adreslerini bulur', () => {
    expect(detectProduct(HB_P_URL)).toEqual({ site: 'hepsiburada', id: 'HBCV0000DF0F59' });
    expect(detectProduct(HB_PM_URL)).toEqual({ site: 'hepsiburada', id: 'HB00000GW86F' });
  });
  it('Amazon, n11 ve Migros ürün kodlarını bulur', () => {
    expect(detectProduct('https://www.amazon.com.tr/ROG-STRIX/dp/B09T9P4MSL?th=1')).toEqual({ site: 'amazon', id: 'B09T9P4MSL' });
    expect(detectProduct('https://www.amazon.com.tr/gp/product/B09T9P4MSL/')).toEqual({ site: 'amazon', id: 'B09T9P4MSL' });
    expect(detectProduct('https://www.n11.com/urun/jbl-live-670-bt-nc-kulaklik-49869745?magaza=x&renk=mavi')).toEqual({ site: 'n11', id: '49869745' });
    expect(detectProduct('https://www.migros.com.tr/super-maylo-kagit-havlu-16li-p-1d95434')).toEqual({ site: 'migros', id: '1d95434' });
  });
  it('ürün sayfası değilse null döner', () => {
    expect(detectProduct('https://www.trendyol.com/sr?q=telefon')).toBeNull();
    expect(detectProduct('https://www.hepsiburada.com/ara?q=kulaklik')).toBeNull();
    expect(detectProduct('https://www.amazon.com.tr/s?k=kulaklik')).toBeNull();
    expect(detectProduct('https://www.n11.com/arama?q=kulaklik')).toBeNull();
    expect(detectProduct('https://www.migros.com.tr/sut-kahvaltilik-c-4')).toBeNull();
    expect(detectProduct('https://www.migros.com.tr/migroskop-urunleri-dt-3')).toBeNull();
    expect(detectProduct('https://www.sahibinden.com/ilan/x-123')).toBeNull();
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
  it('Hepsiburada -pm-: ürün kodu farklı, verideki adres eşleşiyorsa kabul eder (canlıda böyle)', () => {
    const page = (offers: Record<string, unknown>) => [ld('HBV00000GW86G', '440.00', { offers: { price: '440.00', priceCurrency: 'TRY', ...offers } })];
    expect(snapshotFromLdJson(HB_PM_URL, page({ url: HB_PM_URL }))?.price).toBe(440);
    // Adres yoksa ve fiyat kutusu da yoksa güvenemeyiz (eski ürünün verisi olabilir)
    expect(snapshotFromLdJson(HB_PM_URL, page({}))).toBeNull();
    expect(buildSnapshot(HB_PM_URL, { ldTexts: page({}), priceText: '440,00 TL' })?.price).toBe(440);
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

describe('Amazon, n11 ve Migros sayfaları', () => {
  // Yapılar Aralık 2026'da canlı sayfalarda görülen metinlerdir.
  const AMZ = 'https://www.amazon.com.tr/ROG-STRIX/dp/B09T9P4MSL?th=1';
  it('Amazon: fiyat, önceki fiyat, puan, değerlendirme ve ücretsiz teslimat', () => {
    const snap = buildSnapshot(AMZ, {
      ldTexts: [],
      priceText: '11.599,00TL',
      referenceText: '11.999,00TL',
      nameText: 'ROG STRIX 1200P',
      ratingText: '5 yıldız üzerinden 4,7',
      ratingCountText: '(1.830)',
      shippingText: 'ÜCRETSİZ teslimat 7 Aralık Pazartesi',
      domId: 'B09T9P4MSL',
    });
    expect(snap).toMatchObject({
      site: 'amazon',
      id: 'B09T9P4MSL',
      price: 11599,
      ref: 11999,
      rating: 4.7,
      ratingCount: 1830,
      shipping: { kind: 'free' },
      url: 'https://www.amazon.com.tr/ROG-STRIX/dp/B09T9P4MSL',
    });
  });
  it('Amazon: sayfadaki ürün kodu adresle uyuşmuyorsa kaydetmez', () => {
    expect(buildSnapshot(AMZ, { ldTexts: [], priceText: '100 TL', domId: 'B000000000' })).toBeNull();
  });
  it('n11: JSON-LD ürün kodu farklı ama adresi bu ürünü gösteriyor', () => {
    const url = 'https://www.n11.com/urun/jbl-live-670-kulaklik-49869745?magaza=x';
    const snap = buildSnapshot(url, {
      ldTexts: [
        JSON.stringify({
          '@type': 'Product',
          sku: '127351473862',
          name: 'JBL Live 670',
          offers: { price: '3999.00', priceCurrency: 'TRY', url: 'https://www.n11.com/urun/jbl-live-670-kulaklik-49869745' },
          aggregateRating: { ratingValue: '5.0', ratingCount: '5', reviewCount: '4' },
        }),
      ],
      referenceText: '6.299 TL',
    });
    expect(snap).toMatchObject({ site: 'n11', id: '49869745', price: 3999, ref: 6299, rating: 5, ratingCount: 5, reviewCount: 4 });
  });
  it('Migros: normal fiyat geçmişe, Money fiyatı ayrı', () => {
    const snap = buildSnapshot('https://www.migros.com.tr/super-maylo-kagit-havlu-16li-p-1d95434', {
      ldTexts: [],
      priceText: '399,95 TL',
      memberPriceText: '199,95 TL',
      nameText: "Süper Maylo Kağıt Havlu 16'lı",
    });
    expect(snap).toMatchObject({ site: 'migros', price: 399.95, memberPrice: 199.95 });
    expect(snap?.ref).toBeUndefined();
  });
});

// Claude Code incelemesindeki bulgular (K1, Ö4, Ö5, küçük 3 ve 4)
describe('inceleme bulguları', () => {
  it('K1: geçersiz para birimi TRY olur', () => {
    expect(sanitizeCurrency('TL')).toBe('TRY');
    expect(sanitizeCurrency('₺')).toBe('TRY');
    expect(sanitizeCurrency('')).toBe('TRY');
    expect(sanitizeCurrency(undefined)).toBe('TRY');
    expect(sanitizeCurrency('usd')).toBe('USD');
    const snap = buildSnapshot(TY_URL, {
      ldTexts: [JSON.stringify({ '@type': 'Product', sku: '746559802', offers: { price: '10', priceCurrency: 'TL' } })],
    });
    expect(snap?.currency).toBe('TRY');
  });
  it('Ö5: TL işaretine bitişik sayıyı tercih eder', () => {
    expect(parsePrice('%20 indirim 1.249,90 TL')).toBe(1249.9);
    expect(parsePrice('Sepette %5 1.249,90 ₺')).toBe(1249.9);
    expect(parsePrice('₺1.249,90')).toBe(1249.9);
    expect(parsePrice('1,299 TL')).toBe(1299);
    expect(parsePrice('1,29 TL')).toBe(1.29);
  });
  it('Ö5: JSON-LD fiyatı her zaman nokta ondalıklıdır', () => {
    expect(parseLdPrice('350.000')).toBe(350);
    expect(parseLdPrice('868.3')).toBe(868.3);
    expect(parseLdPrice(42)).toBe(42);
    expect(parseLdPrice('0')).toBeNull();
    const snap = buildSnapshot(TY_URL, { ldTexts: [ld('746559802', '350.000')] });
    expect(snap?.price).toBe(350);
  });
  it('AggregateOffer.lowPrice kullanılmaz, fiyat kutusuna dönülür', () => {
    const agg = JSON.stringify({
      '@type': 'Product',
      sku: '746559802',
      offers: { '@type': 'AggregateOffer', lowPrice: '100', highPrice: '900', priceCurrency: 'TRY' },
    });
    expect(buildSnapshot(TY_URL, { ldTexts: [agg] })).toBeNull();
    expect(buildSnapshot(TY_URL, { ldTexts: [agg], priceText: '450 TL' })?.price).toBe(450);
  });
  it('dizi biçimindeki offers okunur', () => {
    const arr = JSON.stringify({ '@type': 'Product', sku: '746559802', offers: [{ price: '120.5', priceCurrency: 'TRY' }] });
    expect(buildSnapshot(TY_URL, { ldTexts: [arr] })?.price).toBe(120.5);
  });
  it('Ö4: canonical başka ürünü gösteriyorsa sayfa güncel değildir', () => {
    const page = { ldTexts: [], priceText: '599 TL', nameText: 'Yeni' };
    expect(buildSnapshot(TY_URL, { ...page, canonicalUrl: 'https://www.trendyol.com/eski-urun-p-111' })).toBeNull();
    expect(buildSnapshot(TY_URL, { ...page, canonicalUrl: 'https://www.trendyol.com/nutriful/x-p-746559802' })?.price).toBe(599);
    // canonical ürün sayfası değilse (ör. ana sayfa) karar vermez
    expect(buildSnapshot(TY_URL, { ...page, canonicalUrl: 'https://www.trendyol.com/' })?.price).toBe(599);
  });
  it('küçük 3: ürün adı uzunluğu sınırlıdır', () => {
    const snap = buildSnapshot(TY_URL, { ldTexts: [], priceText: '10 TL', nameText: 'a'.repeat(200_000) });
    expect(snap?.name).toHaveLength(MAX_NAME_LENGTH);
  });
  it('küçük 4: İngilizce Amazon puanı', () => {
    expect(parseRating('4.7 out of 5 stars')).toBe(4.7);
    expect(parseRating('5 yıldız üzerinden 4,7')).toBe(4.7);
    expect(parseRating('4,3 5 yıldız üzerinden 4,3')).toBe(4.3);
  });
});
