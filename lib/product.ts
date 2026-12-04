// Ürün sayfasından fiyat okumak için saf (test edilebilir) fonksiyonlar.

export type Site = 'trendyol' | 'hepsiburada';

export interface ProductRef {
  site: Site;
  id: string;
}

export interface ProductSnapshot extends ProductRef {
  name: string;
  /** Sitenin gösterdiği güncel fiyat */
  price: number;
  /** Sitenin üstü çizili gösterdiği "önceki fiyat" (varsa) */
  ref?: number;
  currency: string;
  url: string;
}

export const SITE_LABEL: Record<Site, string> = {
  trendyol: 'Trendyol',
  hepsiburada: 'Hepsiburada',
};

/** Sitenin üstü çizili fiyatı gösterdiği elemanlar. Site tasarımı değişirse burayı güncelle. */
export const REFERENCE_PRICE_SELECTORS: Record<Site, string[]> = {
  trendyol: ['.campaign-price-content .old-price', '.old-price', '.prc-org'],
  hepsiburada: ['[data-test-id="prev-price"]'],
};

/**
 * Adresten site ve ürün kodunu çıkarır.
 * Trendyol:    .../urun-adi-p-746559802
 * Hepsiburada: .../urun-adi-p-HBCV0000DF0F59  ya da  .../urun-adi-pm-HB00000GW86F
 */
export function detectProduct(url: string): ProductRef | null {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname === 'www.trendyol.com') {
      const id = pathname.match(/-p-(\d+)(?:\/|$)/)?.[1];
      return id ? { site: 'trendyol', id } : null;
    }
    if (hostname === 'www.hepsiburada.com') {
      const id = pathname.match(/-pm?-([A-Z0-9]+)(?:\/|$)/)?.[1];
      return id ? { site: 'hepsiburada', id } : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** "350.00", "36.999,00 TL", 350 gibi değerleri sayıya çevirir. Anlaşılmazsa null döner. */
export function parsePrice(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== 'string') return null;

  let text = value.replace(/[^\d.,]/g, '');
  if (!text) return null;

  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  if (lastComma > lastDot) {
    // Türkçe biçim: 36.999,00
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (lastDot > -1 && lastComma === -1 && /\.\d{3}$/.test(text)) {
    // "1.020" gibi: nokta binlik ayırıcı (Türkçe, kuruşsuz)
    text = text.replace(/\./g, '');
  } else {
    // İngilizce biçim: 36,999.00 ya da 350.00
    text = text.replace(/,/g, '');
  }

  const price = Number(text);
  return Number.isFinite(price) && price > 0 ? price : null;
}

/** JSON-LD bloklarının içinden ilk "Product" nesnesini bulur. */
export function findLdProduct(blocks: unknown[]): Record<string, any> | null {
  const queue: unknown[] = [...blocks];
  while (queue.length) {
    const item = queue.shift();
    if (Array.isArray(item)) {
      queue.push(...item);
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, any>;
      const type = obj['@type'];
      if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) return obj;
      if (Array.isArray(obj['@graph'])) queue.push(...obj['@graph']);
    }
  }
  return null;
}

/** JSON-LD ürün nesnesinden fiyat ve para birimini okur. */
export function readOffer(product: Record<string, any>): { price: number; currency: string } | null {
  const offers = Array.isArray(product.offers) ? product.offers[0] : product.offers;
  if (!offers) return null;
  const price = parsePrice(offers.price ?? offers.lowPrice);
  if (price === null) return null;
  return { price, currency: String(offers.priceCurrency ?? 'TRY') };
}

/**
 * Sayfa yenilenmeden ürün değiştiyse eski ürünün verisi kalmış olabilir.
 * Ürün kodu adresle eşleşmiyorsa kaydetmeyiz.
 * Not: Hepsiburada'nın "-pm-" adreslerinde adres kodu ile ürün kodu farklı olabildiği için orada kontrol yapılmaz.
 */
function skuMatches(ref: ProductRef, url: string, sku: unknown): boolean {
  if (sku == null) return true;
  if (ref.site === 'hepsiburada' && /-pm-/.test(url)) return true;
  return String(sku) === ref.id;
}

/** Sayfanın JSON-LD metinlerinden ürün özeti üretir. */
export function snapshotFromLdJson(
  url: string,
  ldTexts: string[],
  referenceText?: string | null,
): ProductSnapshot | null {
  const ref = detectProduct(url);
  if (!ref) return null;

  const blocks: unknown[] = [];
  for (const text of ldTexts) {
    try {
      blocks.push(JSON.parse(text));
    } catch {
      // Bozuk JSON bloğunu atla.
    }
  }

  const product = findLdProduct(blocks);
  if (!product || !skuMatches(ref, url, product.sku)) return null;
  const offer = readOffer(product);
  if (!offer) return null;

  const snapshot: ProductSnapshot = {
    ...ref,
    name: String(product.name ?? '').trim(),
    price: offer.price,
    currency: offer.currency,
    url: url.split(/[?#]/)[0] ?? url,
  };

  // Üstü çizili fiyat sadece güncel fiyattan yüksekse anlamlıdır.
  const referencePrice = parsePrice(referenceText ?? undefined);
  if (referencePrice !== null && referencePrice > offer.price) snapshot.ref = referencePrice;

  return snapshot;
}
