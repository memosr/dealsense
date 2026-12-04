// Ürün sayfasından fiyat okumak için saf (test edilebilir) fonksiyonlar.

export type Site = 'trendyol' | 'hepsiburada' | 'amazon' | 'n11' | 'migros';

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
  /** Değerlendirme (puan veren) sayısı */
  ratingCount?: number;
  /** Yazılı yorum sayısı */
  reviewCount?: number;
  /** Sayfada görünen kargo bilgisi */
  shipping?: ShippingInfo;
  /** Üyelik/sadakat kartı fiyatı (ör. Migros "Money ile"). Fiyat geçmişine girmez, ayrı gösterilir. */
  memberPrice?: number;
  currency: string;
  url: string;
}

/**
 * Kargo bilgisi sadece sayfada görünen ifadeden okunur.
 * Not: JSON-LD'deki kargo ücreti, ürün ücretsiz kargolu olsa bile ücret gösterebildiği için kullanılmaz.
 */
export type ShippingInfo =
  /** "Ücretsiz Kargo" / "Kargo Bedava" */
  | { kind: 'free' }
  /** "350 TL ve üzeri kargo bedava" */
  | { kind: 'threshold'; threshold: number };

/** Sayfadan okunan ham metinler. İçerik betiği doldurur, bu dosyadaki fonksiyonlar yorumlar. */
export interface PageData {
  ldTexts: string[];
  /** Ana ürün kutusundaki güncel fiyat metni */
  priceText?: string | null;
  /** Ana ürün kutusundaki üstü çizili fiyat metni */
  referenceText?: string | null;
  /** Sayfa başlığındaki ürün adı */
  nameText?: string | null;
  /** Ana ürünün kargo/teslimat kutusundaki metin */
  shippingText?: string | null;
  /** JSON-LD yoksa sayfadaki puan metni (ör. "5 yıldız üzerinden 4,7") */
  ratingText?: string | null;
  /** JSON-LD yoksa sayfadaki değerlendirme sayısı metni (ör. "(1.830)") */
  ratingCountText?: string | null;
  /** Sayfadaki üyelik fiyatı metni (ör. Migros "Money ile") */
  memberPriceText?: string | null;
  /** Sayfanın kendi belirttiği ürün kodu (ör. Amazon ASIN). Adresle uyuşmazsa sayfa güncel değildir. */
  domId?: string | null;
}

export const SITE_LABEL: Record<Site, string> = {
  trendyol: 'Trendyol',
  hepsiburada: 'Hepsiburada',
  amazon: 'Amazon',
  n11: 'n11',
  migros: 'Migros',
};

/** Üyelik fiyatının panelde nasıl adlandırılacağı. */
export const MEMBER_PRICE_LABEL: Partial<Record<Site, string>> = {
  migros: 'Money ile',
};

export interface SiteSelectors {
  price: string[];
  reference: string[];
  name: string[];
  /** Kargo için birden fazla kutunun metni birleştirilir. Boşsa kargo okunmaz. */
  shipping: string[];
  /** Puan: önce "title" özelliği, yoksa metin okunur. */
  rating?: string[];
  ratingCount?: string[];
  memberPrice?: string[];
  /** Ürün kodunu taşıyan <input> (değeri okunur). */
  idInput?: string;
}

/**
 * Sayfadaki elemanların seçicileri. Sadece ana ürünün fiyat kutusunu hedefler;
 * önerilen ürün kutularındaki fiyatlar yanlışlıkla okunmasın diye genel seçici kullanılmaz.
 * Site tasarımı değişirse burayı güncelle.
 */
export const SELECTORS: Record<Site, SiteSelectors> = {
  trendyol: {
    price: ['.price-wrapper .price-view .discounted', '.price-wrapper .discounted', '.campaign-price-wrapper .new-price'],
    reference: ['.price-wrapper .price-view .original', '.price-wrapper .original', '.campaign-price-content .old-price'],
    name: ['h1.product-title', 'h1'],
    // Kargo için birden fazla kutunun metni birleştirilir.
    shipping: ['[data-testid="delivery-info-free-shipping-badge"]', '[data-testid="delivery-info-card"]'],
  },
  hepsiburada: {
    price: ['[data-test-id="default-price"]'],
    reference: ['[data-test-id="prev-price"]'],
    name: ['h1'],
    shipping: ['[data-test-id="campaigns"]', '[data-test-id="delivery-options"]', '[data-test-id="shipment-content"]'],
  },
  amazon: {
    // Amazon'da JSON-LD yok; her şey sayfa elemanlarından okunur.
    price: [
      '#corePriceDisplay_desktop_feature_div .priceToPay',
      '#corePriceDisplay_desktop_feature_div .apex-pricetopay-value',
      '#corePrice_feature_div .a-price .a-offscreen',
      '#corePrice_desktop .a-price .a-offscreen',
    ],
    reference: [
      '#corePriceDisplay_desktop_feature_div .basisPrice .a-offscreen',
      '#corePriceDisplay_desktop_feature_div .apex-basisprice-value .a-offscreen',
      '#corePriceDisplay_desktop_feature_div [data-a-strike="true"] .a-offscreen',
    ],
    name: ['#productTitle'],
    shipping: ['#mir-layout-DELIVERY_BLOCK'],
    rating: ['#acrPopover'],
    ratingCount: ['#acrCustomerReviewText'],
    idInput: '#ASIN',
  },
  n11: {
    price: ['.product-summary .price-wrapper .newPrice', '.price-wrapper .newPrice'],
    reference: ['.product-summary .price-wrapper .oldPrice', '.price-wrapper .oldPrice'],
    name: ['.product-summary h1', 'h1.title', 'h1'],
    // Sayfadaki "Ücretsiz Kargo" yazıları diğer satıcılara ait; ana ürün için güvenilir bir ifade yok.
    shipping: [],
  },
  migros: {
    price: ['.name-price-wrapper .single-price-amount', '.name-price-wrapper .price-content .price', '.name-price-wrapper .price'],
    // Migros üstü çizili "önceki fiyat" göstermiyor; "Money ile" fiyatı ayrı tutulur.
    reference: [],
    name: ['.name-price-wrapper h1', 'h1'],
    // Market teslimat ücreti sepet tutarına bağlı; ürün sayfasından okunmaz.
    shipping: [],
    memberPrice: ['.name-price-wrapper .sale-price'],
  },
};

/**
 * Adresten site ve ürün kodunu çıkarır.
 * Trendyol:    .../urun-adi-p-746559802
 * Hepsiburada: .../urun-adi-p-HBCV0000DF0F59  ya da  .../urun-adi-pm-HB00000GW86F
 * Amazon:      .../dp/B09T9P4MSL  ya da  .../gp/product/B09T9P4MSL
 * n11:         /urun/urun-adi-49869745
 * Migros:      /urun-adi-p-1d95434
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
    if (hostname === 'www.amazon.com.tr') {
      const id = pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/)?.[1];
      return id ? { site: 'amazon', id } : null;
    }
    if (hostname === 'www.n11.com') {
      const id = pathname.match(/^\/urun\/[^/]*-(\d+)\/?$/)?.[1];
      return id ? { site: 'n11', id } : null;
    }
    if (hostname === 'www.migros.com.tr') {
      const id = pathname.match(/-p-([0-9a-f]+)\/?$/)?.[1];
      return id ? { site: 'migros', id } : null;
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

/**
 * Sayfadaki kargo metnini yorumlar.
 * "350 TL ve Üzeri Kargo Bedava", "300 TL üzeri kargo bedava" -> eşik
 * "Ücretsiz Kargo", "Kargo Bedava" -> ücretsiz
 * Başka bir şey -> bilinmiyor (null)
 */
export function parseShipping(text: string | null | undefined): ShippingInfo | null {
  if (!text) return null;
  // "ÜCRETSİZ" gibi büyük harfli Türkçe metinler için Türkçe küçük harfe çevir.
  const t = text.replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR');
  const free = '(?:kargo\\s*bedava|bedava\\s*kargo|ücretsiz\\s*(?:kargo|teslimat))';
  const threshold = t.match(new RegExp(`(\\d[\\d.,]*)\\s*tl\\s*(?:ve\\s*)?(?:üzeri|üstü)[^|]{0,40}?${free}`));
  if (threshold) {
    const value = parsePrice(threshold[1]);
    if (value !== null) return { kind: 'threshold', threshold: value };
  }
  if (new RegExp(free).test(t)) return { kind: 'free' };
  return null;
}

/** "5 yıldız üzerinden 4,7" ya da "4,3" gibi metinden puanı okur (0-5 arası). */
export function parseRating(text: string | null | undefined): number | undefined {
  const numbers = text?.match(/\d+(?:[.,]\d+)?/g);
  const last = numbers?.[numbers.length - 1];
  // "1.830" gibi binlik ayırıcılı sayılar puan değildir.
  if (!last || /\.\d{3}$/.test(last)) return undefined;
  const value = Number(last.replace(',', '.'));
  return value > 0 && value <= 5 ? value : undefined;
}

/** Bu fiyatta kargo ücretsiz mi? Bilinmiyorsa null. */
export function isShippingFree(shipping: ShippingInfo | undefined, price: number): boolean | null {
  if (!shipping) return null;
  if (shipping.kind === 'free') return true;
  return price >= shipping.threshold;
}

function hasType(obj: Record<string, any>, type: string): boolean {
  const t = obj['@type'];
  return t === type || (Array.isArray(t) && t.includes(type));
}

/** Tüm JSON-LD nesnelerini düz bir listeye açar (@graph ve hasVariant dahil). */
export function collectLdNodes(blocks: unknown[]): Record<string, any>[] {
  const out: Record<string, any>[] = [];
  const queue: unknown[] = [...blocks];
  while (queue.length) {
    const item = queue.shift();
    if (Array.isArray(item)) {
      queue.push(...item);
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, any>;
      out.push(obj);
      if (Array.isArray(obj['@graph'])) queue.push(...obj['@graph']);
      if (Array.isArray(obj.hasVariant)) queue.push(...obj.hasVariant);
    }
  }
  return out;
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

/** Varyantlı ürün grubu bu ürünü içeriyor mu? (Eski ürünün grubu kullanılmasın diye.) */
function groupBelongsTo(group: Record<string, any>, ref: ProductRef): boolean {
  if (String(group.productGroupID ?? '') === ref.id || String(group.sku ?? '') === ref.id) return true;
  const variants: unknown[] = Array.isArray(group.hasVariant) ? group.hasVariant : [];
  return variants.some((v) => v && typeof v === 'object' && ldBelongsTo(v as Record<string, any>, ref));
}

function positiveNumber(value: unknown): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Puan, değerlendirme ve yorum sayısı. Önce ürünün kendisi, yoksa ürün grubu. */
function readRatings(...sources: Array<Record<string, any> | undefined>) {
  for (const src of sources) {
    const r = src?.aggregateRating;
    if (!r) continue;
    const rating = positiveNumber(r.ratingValue);
    if (rating === undefined) continue;
    const ratingCount = positiveNumber(r.ratingCount);
    const reviewCount = positiveNumber(r.reviewCount);
    return {
      rating,
      ...(ratingCount !== undefined ? { ratingCount } : {}),
      ...(reviewCount !== undefined ? { reviewCount } : {}),
    };
  }
  return {};
}

/**
 * Sayfadan ürün özeti üretir.
 * 1) JSON-LD'de bu ürüne ait bir "Product" varsa onu kullanır (en sağlam kaynak).
 * 2) Yoksa ana fiyat kutusundaki metinden okur. Puanı, sadece bu ürünü içeren ürün grubundan alır.
 * 3) Hepsiburada "-pm-" adreslerinde ürün kodu adresle farklı olabildiği için, başka kaynak yoksa JSON-LD'ye güvenir.
 */
export function buildSnapshot(url: string, page: PageData): ProductSnapshot | null {
  const ref = detectProduct(url);
  if (!ref) return null;
  // Sayfa kendi ürün kodunu söylüyorsa ve adresle uyuşmuyorsa sayfa henüz güncellenmemiştir.
  if (page.domId && page.domId.trim() !== ref.id) return null;

  const nodes = collectLdNodes(parseJsonBlocks(page.ldTexts));
  const products = nodes.filter((n) => hasType(n, 'Product'));
  const group = nodes.find((n) => hasType(n, 'ProductGroup') && groupBelongsTo(n, ref));
  const own = products.find((p) => ldBelongsTo(p, ref));
  const domPrice = parsePrice(page.priceText ?? undefined);
  const domName = (page.nameText ?? '').trim();
  const cleanUrl = url.split(/[?#]/)[0] ?? url;

  const fromLd = (p: Record<string, any>): ProductSnapshot | null => {
    const offer = readOffer(p);
    if (!offer) return null;
    return {
      ...ref,
      name: String(p.name ?? group?.name ?? domName).trim(),
      price: offer.price,
      currency: offer.currency,
      url: cleanUrl,
      ...readRatings(p, group),
    };
  };

  let snapshot: ProductSnapshot | null = own ? fromLd(own) : null;

  if (!snapshot && domPrice !== null) {
    snapshot = {
      ...ref,
      name: domName || String(group?.name ?? '').trim(),
      price: domPrice,
      currency: 'TRY',
      url: cleanUrl,
      ...readRatings(group),
    };
  }
  if (!snapshot && products[0] && ref.site === 'hepsiburada' && /-pm-/.test(url)) {
    snapshot = fromLd(products[0]);
  }
  if (!snapshot) return null;

  // Üstü çizili fiyat sadece güncel fiyattan yüksekse anlamlıdır.
  const referencePrice = parsePrice(page.referenceText ?? undefined);
  if (referencePrice !== null && referencePrice > snapshot.price) snapshot.ref = referencePrice;

  // JSON-LD'de puan yoksa sayfadaki puanı kullan (ör. Amazon).
  if (snapshot.rating === undefined) {
    const rating = parseRating(page.ratingText);
    if (rating !== undefined) {
      snapshot.rating = rating;
      const count = parsePrice(page.ratingCountText ?? undefined);
      if (count !== null && Number.isInteger(count)) snapshot.ratingCount = count;
    }
  }

  const shipping = parseShipping(page.shippingText);
  if (shipping) snapshot.shipping = shipping;

  const memberPrice = parsePrice(page.memberPriceText ?? undefined);
  if (memberPrice !== null && memberPrice < snapshot.price) snapshot.memberPrice = memberPrice;

  return snapshot;
}
