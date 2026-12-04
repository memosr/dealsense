// Panelde gösterilen kısa metinler (saf fonksiyonlar, test edilebilir).
import { isShippingFree } from './product';
import type { ShippingInfo } from './product';

const fmtInt = new Intl.NumberFormat('tr-TR');
const fmtRating = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtMoney = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

export function formatRating(rating: number): string {
  return fmtRating.format(rating);
}

/** "★ 4,5 · 89 değerlendirme · 48 yorum". Puan yoksa null. */
export function ratingLine(rating?: number, ratingCount?: number, reviewCount?: number): string | null {
  if (rating === undefined) return null;
  const parts = [`★ ${formatRating(rating)}`];
  if (ratingCount !== undefined) parts.push(`${fmtInt.format(ratingCount)} değerlendirme`);
  if (reviewCount !== undefined) parts.push(`${fmtInt.format(reviewCount)} yorum`);
  return parts.join(' · ');
}

/** Kargo satırı. Sayfada kargo ifadesi yoksa null (tahmin etmeyiz). */
export function shippingLine(shipping: ShippingInfo | undefined, price: number): string | null {
  const free = isShippingFree(shipping, price);
  if (free === null || !shipping) return null;
  if (shipping.kind === 'free') return 'Kargo ücretsiz';
  const limit = `${fmtMoney.format(shipping.threshold)} TL`;
  return free
    ? `Kargo ücretsiz (${limit} ve üzeri)`
    : `Kargo ücretli: ${limit} ve üzeri siparişte ücretsiz`;
}

/** Karşılaştırma tablosu için kısa kargo metni. */
export function shippingShort(shipping: ShippingInfo | undefined, price: number | null): string {
  if (!shipping || price === null) return '-';
  const free = isShippingFree(shipping, price);
  if (shipping.kind === 'free' || free) return 'Ücretsiz';
  return `${fmtMoney.format(shipping.threshold)} TL üzeri ücretsiz`;
}

export function formatCount(n: number | undefined | null): string {
  return n === undefined || n === null ? '-' : fmtInt.format(n);
}
