import { describe, expect, it } from 'vitest';
import { parsePrice, snapshotFromLdJson, trendyolProductId } from '@/lib/product';

const URL_OK = 'https://www.trendyol.com/nutriful/ibn-i-sina-macunu-p-746559802?boutiqueId=61';

const ld = (sku: string, price: unknown) =>
  JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Nutriful Macun',
    sku,
    offers: { '@type': 'Offer', price, priceCurrency: 'TRY' },
  });

describe('trendyolProductId', () => {
  it('ürün numarasını bulur', () => {
    expect(trendyolProductId(URL_OK)).toBe('746559802');
  });
  it('ürün sayfası değilse null döner', () => {
    expect(trendyolProductId('https://www.trendyol.com/sr?q=telefon')).toBeNull();
    expect(trendyolProductId('https://www.hepsiburada.com/x-p-123')).toBeNull();
  });
});

describe('parsePrice', () => {
  it('farklı biçimleri okur', () => {
    expect(parsePrice('350.00')).toBe(350);
    expect(parsePrice('36.999,00TL')).toBe(36999);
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
  it('ürün özetini çıkarır ve adresi temizler', () => {
    const snap = snapshotFromLdJson(URL_OK, ['{bozuk', ld('746559802', '350.00')]);
    expect(snap).toEqual({
      site: 'trendyol',
      id: '746559802',
      name: 'Nutriful Macun',
      price: 350,
      currency: 'TRY',
      url: 'https://www.trendyol.com/nutriful/ibn-i-sina-macunu-p-746559802',
    });
  });
  it('başka ürünün verisi kalmışsa kaydetmez', () => {
    expect(snapshotFromLdJson(URL_OK, [ld('111', '350.00')])).toBeNull();
  });
  it('@graph içindeki ürünü de bulur', () => {
    const graph = JSON.stringify({ '@graph': [{ '@type': 'WebPage' }, JSON.parse(ld('746559802', 99))] });
    expect(snapshotFromLdJson(URL_OK, [graph])?.price).toBe(99);
  });
});
