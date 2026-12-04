// "Bu indirim gerçek mi?" kontrolü.
//
// Kural (Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği, 1 Ağustos 2026'dan itibaren):
// indirimden önceki fiyat, indirimin başladığı tarihten önceki son 10 gün içindeki en düşük fiyat olmalı.
//
// Önemli: Sadece kullanıcının ürüne baktığı günleri biliyoruz. Bu yüzden bir indirimi asla
// "gerçek" ilan etmeyiz; en fazla "kayıtlarımızla çelişmiyor" deriz.
import type { PricePoint } from './history';

export const LOOKBACK_DAYS = 10;
const DAY = 24 * 60 * 60 * 1000;

export type DiscountStatus =
  /** Sayfada üstü çizili fiyat yok: değerlendirilecek bir indirim iddiası yok. */
  | 'no-claim'
  /** İndirimden önceki 10 günü yeterince görmedik. */
  | 'insufficient'
  /** Üstü çizili fiyat, indirimden önceki 10 günde gördüğümüz bir fiyattan yüksek. */
  | 'suspicious'
  /** Gördüğümüz kayıtlar üstü çizili fiyatla çelişmiyor. */
  | 'consistent';

export interface DiscountVerdict {
  status: DiscountStatus;
  /** Güncel fiyat */
  current?: number;
  /** Sitenin üstü çizili gösterdiği fiyat */
  claimed?: number;
  /** İndirimin başladığını ilk gördüğümüz zaman */
  discountSeenSince?: number;
  /** İndirimden önceki 10 günde gördüğümüz en düşük fiyat ve zamanı */
  lowestBefore?: { p: number; t: number };
  /** İndirimden önceki 10 günde kaç kayıt var */
  samplesBefore?: number;
}

/** Yuvarlama farkları için tolerans: 1 TL ya da %0,5 (hangisi büyükse). */
function tolerance(price: number): number {
  return Math.max(1, price * 0.005);
}

export function evaluateDiscount(points: PricePoint[], lookbackDays = LOOKBACK_DAYS): DiscountVerdict {
  const sorted = [...points].sort((a, b) => a.t - b.t);
  const last = sorted[sorted.length - 1];
  if (!last || last.r === undefined) return { status: 'no-claim', current: last?.p };

  const claimed = last.r;

  // İndirimin başlangıcı: sondan geriye doğru, üstü çizili fiyat gösterilen kesintisiz kayıtların ilki.
  let startIndex = sorted.length - 1;
  while (startIndex > 0 && sorted[startIndex - 1]!.r !== undefined) startIndex--;
  const start = sorted[startIndex]!.t;
  const windowStart = start - lookbackDays * DAY;

  const before = sorted.slice(0, startIndex).filter((pt) => pt.t >= windowStart);
  const base: DiscountVerdict = {
    status: 'insufficient',
    current: last.p,
    claimed,
    discountSeenSince: start,
    samplesBefore: before.length,
  };

  if (before.length > 0) {
    const lowest = before.reduce((min, pt) => (pt.p < min.p ? pt : min));
    base.lowestBefore = { p: lowest.p, t: lowest.t };

    // Kesin bir gözlem: indirimden önceki 10 günde, sitenin "önceki fiyat" dediğinden daha ucuz gördük.
    if (claimed - lowest.p > tolerance(lowest.p)) return { ...base, status: 'suspicious' };

    // 10 günün başını görmüşsek (ilk kaydımız pencerenin başında ya da daha eski) çelişki yok diyebiliriz.
    const firstSeen = sorted[0]!.t;
    if (firstSeen <= windowStart + DAY) return { ...base, status: 'consistent' };
  }

  return base;
}
