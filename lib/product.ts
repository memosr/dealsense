// Ürün sayfasından fiyat okumak için saf (test edilebilir) fonksiyonlar.

export interface ProductSnapshot {
  site: 'trendyol';
  id: string;
  name: string;
  price: number;
  currency: string;
  url: string;
}

/** Trendyol ürün adresinden ürün numarasını çıkarır: ".../urun-adi-p-746559802" -> "746559802" */
export function trendyolProductId(url: string): string | null {
  try {
    const { hostname, pathname } = new URL(url);
    if (!hostname.endsWith('trendyol.com')) return null;
    const match = pathname.match(/-p-(\d+)(?:\/|$)/);
    return match?.[1] ?? null;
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

/** Sayfanın JSON-LD metinlerinden ürün özeti üretir. */
export function snapshotFromLdJson(url: string, ldTexts: string[]): ProductSnapshot | null {
  const id = trendyolProductId(url);
  if (!id) return null;

  const blocks: unknown[] = [];
  for (const text of ldTexts) {
    try {
      blocks.push(JSON.parse(text));
    } catch {
      // Bozuk JSON bloğunu atla.
    }
  }

  const product = findLdProduct(blocks);
  if (!product) return null;
  // Sayfa yenilenmeden ürün değiştiyse eski ürünün verisi kalmış olabilir: eşleşmiyorsa kaydetme.
  if (product.sku != null && String(product.sku) !== id) return null;
  const offer = readOffer(product);
  if (!offer) return null;

  return {
    site: 'trendyol',
    id,
    name: String(product.name ?? '').trim(),
    price: offer.price,
    currency: offer.currency,
    url: url.split(/[?#]/)[0] ?? url,
  };
}
