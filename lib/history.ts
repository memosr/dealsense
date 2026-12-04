// Fiyat geçmişi: veri modeli ve cihazdaki kayıt işlemleri.
import type { ProductSnapshot, Site } from './product';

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
  points: PricePoint[];
}

export const CONSENT_KEY = 'settings:consent';

export function historyKey(site: string, id: string): string {
  return `product:${site}:${id}`;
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
