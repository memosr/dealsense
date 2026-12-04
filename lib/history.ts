// Fiyat geçmişi: veri modeli ve cihazdaki kayıt işlemleri.
import type { ProductSnapshot, ShippingInfo, Site } from './product';

export interface PricePoint {
  /** Kayıt zamanı (ms) */
  t: number;
  /** Sitenin gösterdiği fiyat */
  p: number;
  /** Sitenin üstü çizili gösterdiği "önceki fiyat" (varsa) */
  r?: number;
}

export interface ProductHistory {
  site: Site;
  id: string;
  name: string;
  url: string;
  currency: string;
  /** Son okunan ürün puanı (varsa) */
  rating?: number;
  /** Son okunan değerlendirme sayısı (varsa) */
  ratingCount?: number;
  /** Son okunan yorum sayısı (varsa) */
  reviewCount?: number;
  /** Son okunan kargo bilgisi (varsa) */
  shipping?: ShippingInfo;
  /** Son okunan üyelik fiyatı (ör. Migros "Money ile"). Yoksa alan silinir. */
  memberPrice?: number;
  /** Listeye eklenme zamanı (ms) */
  addedAt?: number;
  points: PricePoint[];
}

export const CONSENT_KEY = 'settings:consent';

const PRODUCT_PREFIX = 'product:';

export function historyKey(site: string, id: string): string {
  return `${PRODUCT_PREFIX}${site}:${id}`;
}

function sameDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

/**
 * Yeni fiyatı geçmişe ekler. Saf fonksiyondur, kayıt yapmaz.
 * Kural: fiyat ya da üstü çizili fiyat değiştiyse her zaman eklenir;
 * değişmediyse günde en fazla bir nokta tutulur.
 */
export function addPoint(
  history: ProductHistory | undefined,
  snapshot: ProductSnapshot,
  now: number,
): ProductHistory {
  const base: ProductHistory = history ?? {
    site: snapshot.site,
    id: snapshot.id,
    name: snapshot.name,
    url: snapshot.url,
    currency: snapshot.currency,
    addedAt: now,
    points: [],
  };

  const points = [...base.points];
  const last = points[points.length - 1];
  const unchangedToday =
    last && last.p === snapshot.price && last.r === snapshot.ref && sameDay(last.t, now);
  if (!unchangedToday) {
    const point: PricePoint = { t: now, p: snapshot.price };
    if (snapshot.ref !== undefined) point.r = snapshot.ref;
    points.push(point);
  }

  return {
    ...base,
    name: snapshot.name || base.name,
    url: snapshot.url,
    currency: snapshot.currency,
    // Puan, sayılar ve kargo her okumada güncellenir; okunamadıysa eski değer korunur.
    ...(snapshot.rating !== undefined ? { rating: snapshot.rating } : {}),
    ...(snapshot.ratingCount !== undefined ? { ratingCount: snapshot.ratingCount } : {}),
    ...(snapshot.reviewCount !== undefined ? { reviewCount: snapshot.reviewCount } : {}),
    ...(snapshot.shipping !== undefined ? { shipping: snapshot.shipping } : {}),
    memberPrice: snapshot.memberPrice,
    points,
  };
}

export async function hasConsent(): Promise<boolean> {
  const result = await browser.storage.local.get(CONSENT_KEY);
  return result[CONSENT_KEY] === true;
}

export async function setConsent(value: boolean): Promise<void> {
  await browser.storage.local.set({ [CONSENT_KEY]: value });
}

export async function getHistory(site: string, id: string): Promise<ProductHistory | undefined> {
  const key = historyKey(site, id);
  const result = await browser.storage.local.get(key);
  return result[key] as ProductHistory | undefined;
}

export async function saveSnapshot(snapshot: ProductSnapshot): Promise<ProductHistory> {
  const current = await getHistory(snapshot.site, snapshot.id);
  const next = addPoint(current, snapshot, Date.now());
  await browser.storage.local.set({ [historyKey(snapshot.site, snapshot.id)]: next });
  return next;
}

/** Listeye eklenmiş (takip edilen) tüm ürünler, en son eklenen başta. */
export async function listHistories(): Promise<Array<{ key: string; history: ProductHistory }>> {
  const all = await browser.storage.local.get(null);
  return Object.entries(all)
    .filter(([key]) => key.startsWith(PRODUCT_PREFIX))
    .map(([key, value]) => ({ key, history: value as ProductHistory }))
    .sort((a, b) => (b.history.addedAt ?? 0) - (a.history.addedAt ?? 0));
}

export function isProductKey(key: string): boolean {
  return key.startsWith(PRODUCT_PREFIX);
}

export async function removeHistory(key: string): Promise<void> {
  if (isProductKey(key)) await browser.storage.local.remove(key);
}
