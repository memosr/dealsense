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
  /** Ürün puanı (varsa) */
  rating?: number;
  currency: string;
  url: string;
}

/** Sayfadan okunan ham metinler. İçerik betiği doldurur, bu dosyadaki fonksiyonlar yorumlar. */
export interface PageData {
  ldTexts: string[];
  /** Ana ürün kutusundaki güncel fiyat metni */
  priceText?: string | null;
  /** Ana ürün kutusundaki üstü çizili fiyat metni */
  referenceText?: string | null;
  /** Sayfa başlığındaki ürün adı */
  nameText?: string | null;
}

export const SITE_LABEL: Record<Site, string> = {
  trendyol: 'Trendyol',
  hepsiburada: 'Hepsiburada',
};

/**
 * Sayfadaki elemanların seçicileri. Sadece ana ürünün fiyat kutusunu hedefler;
 * önerilen ürün kutularındaki fiyatlar yanlışlıkla okunmasın diye genel seçici kullanılmaz.
 * Site tasarımı değişirse burayı güncelle.
 */
export const SELECTORS: Record<Site, { price: string[]; reference: string[]; name: string[] }> = {
  trendyol: {
    price: ['.price-wrapper .price-view .discounted', '.price-wrapper .discounted', '.campaign-price-wrapper .new-price'],
    reference: ['.price-wrapper .price-view .original', '.price-wrapper .original', '.campaign-price-content .old-price'],
    name: ['h1.product-title', 'h1'],
  },
  hepsiburada: {
    price: ['[data-test-id="default-price"]'],
    reference: ['[data-test-id="prev-price"]'],
    name: ['h1'],
  },
};

/**
 * Adresten site ve ürün kodunu çıkarır.
 * Trendyol:    .../urun-adi-p-746559802
 * Hepsiburada: .../urun-adi-p-HBCV0000DF0F59  ya da  .../urun-adi-pm-HB00000GW86F
 */
export function detectProduct(url: string): ProductRef | null {
  try {
    const { protocol, hostname, pathname } = new URL(url);
    if (protocol !== 'https:') return null;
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

  // "350 TL(1,46 TL / Ml)" gibi metinlerde sadece ilk fiyatı al.
  const first = value.match(/\d[\d.,]*/)?.[0];
  if (!first) return null;
  let text = first.replace(/[.,]$/, '');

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

function firstOffer(product: Record<string, any>): Record<string, any> | undefined {
  return Array.isArray(product.offers) ? product.offers[0] : product.offers;
}

/** JSON-LD ürün nesnesinden fiyat ve para birimini okur. */
export function readOffer(product: Record<string, any>): { price: number; currency: string } | null {
  const offers = firstOffer(product);
  if (!offers) return null;
  const price = parsePrice(offers.price ?? offers.lowPrice);
  if (price === null) return null;
  return { price, currency: String(offers.priceCurrency ?? 'TRY') };
}

function parseJsonBlocks(texts: string[]): unknown[] {
  const blocks: unknown[] = [];
  for (const text of texts) {
    try {
      blocks.push(JSON.parse(text));
    } catch {
      // Bozuk JSON bloğunu atla.
    }
  }
  return blocks;
}

/**
 * JSON-LD verisi bu ürüne mi ait? Site bazen sayfayı yenilemeden ürün değiştirir
 * (ör. renk seçimi) ve eski ürünün verisi sayfada kalır.
 */
function ldBelongsTo(product: Record<string, any>, ref: ProductRef): boolean {
  if (product.sku != null && String(product.sku) === ref.id) return true;
  const ldUrl = firstOffer(product)?.url ?? product.url;
  return typeof ldUrl === 'string' && detectProduct(ldUrl)?.id === ref.id;
}

/**
 * Sayfadan ürün özeti üretir.
 * 1) JSON-LD bu ürüne aitse onu kullanır (en sağlam kaynak).
 * 2) Değilse ana fiyat kutusundaki metinden okur.
 * 3) Hepsiburada "-pm-" adreslerinde ürün kodu adresle farklı olabildiği için, başka kaynak yoksa JSON-LD'ye güvenir.
 */
export function buildSnapshot(url: string, page: PageData): ProductSnapshot | null {
  const ref = detectProduct(url);
  if (!ref) return null;

  const product = findLdProduct(parseJsonBlocks(page.ldTexts));
  const domPrice = parsePrice(page.priceText ?? undefined);
  const cleanUrl = url.split(/[?#]/)[0] ?? url;

  let snapshot: ProductSnapshot | null = null;

  const fromLd = (p: Record<string, any>): ProductSnapshot | null => {
    const offer = readOffer(p);
    if (!offer) return null;
    const result: ProductSnapshot = {
      ...ref,
      name: String(p.name ?? page.nameText ?? '').trim(),
      price: offer.price,
      currency: offer.currency,
      url: cleanUrl,
    };
    const rating = Number(p.aggregateRating?.ratingValue);
    if (Number.isFinite(rating) && rating > 0) result.rating = rating;
    return result;
  };

  if (product && ldBelongsTo(product, ref)) {
    snapshot = fromLd(product);
  }
  if (!snapshot && domPrice !== null) {
    snapshot = {
      ...ref,
      name: (page.nameText ?? '').trim(),
      price: domPrice,
      currency: 'TRY',
      url: cleanUrl,
    };
  }
  if (!snapshot && product && ref.site === 'hepsiburada' && /-pm-/.test(url)) {
    snapshot = fromLd(product);
  }
  if (!snapshot) return null;

  // Üstü çizili fiyat sadece güncel fiyattan yüksekse anlamlıdır.
  const referencePrice = parsePrice(page.referenceText ?? undefined);
  if (referencePrice !== null && referencePrice > snapshot.price) snapshot.ref = referencePrice;

  return snapshot;
}
