// "Bu indirim gerçek mi?" kontrolü.
//
// Kural: Ticari Reklam ve Haksız Ticari Uygulamalar Yönetmeliği'nde 1 Ağustos 2026'da yürürlüğe giren
// değişiklikle, indirimli satış reklamlarında indirimin başlangıcından önceki son 10 gün içinde uygulanan
// en düşük fiyat, indirimden önceki fiyat olarak esas alınır.
// Kaynak: T.C. Ticaret Bakanlığı duyurusu, https://ticaret.gov.tr/haberler
// (Resmî Gazete'deki yönetmelik metni Aşama 5'te ayrıca kontrol edilecek.)
//
// Önemli: Sadece kullanıcının ürüne baktığı günleri biliyoruz. Bu yüzden bir indirimi asla
// "gerçek" ilan etmeyiz; en fazla "kayıtlarımızla çelişmiyor" deriz.
import type { PricePoint } from './history';

export const LOOKBACK_DAYS = 10;
const DAY = 24 * 60 * 60 * 1000;

/**
 * "Pencerenin başını gördük" diyebilmek için pencere başlangıcına ne kadar yakın bir kayıt gerekir.
 * Pencere içinde ilk 1 gün, ya da pencereden en fazla 2 gün önceki son kayıt.
 */
const COVER_INSIDE = DAY;
const COVER_BEFORE = 2 * DAY;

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
  const cheaperThanClaim = (p: number) => claimed - p > tolerance(p);

  // İndirimin başlangıcı: sondan geriye doğru, üstü çizili fiyat gösterilen kesintisiz kayıtların ilki.
  let startIndex = sorted.length - 1;
  while (startIndex > 0 && sorted[startIndex - 1]!.r !== undefined) startIndex--;
  const start = sorted[startIndex]!.t;
  const windowStart = start - lookbackDays * DAY;

  const earlier = sorted.slice(0, startIndex);
  const inside = earlier.filter((pt) => pt.t >= windowStart);
  const beforeWindow = earlier.filter((pt) => pt.t < windowStart).at(-1);

  const verdict: DiscountVerdict = {
    status: 'insufficient',
    current: last.p,
    claimed,
    discountSeenSince: start,
    samplesBefore: inside.length,
  };

  if (inside.length > 0) {
    const lowest = inside.reduce((min, pt) => (pt.p < min.p ? pt : min));
    verdict.lowestBefore = { p: lowest.p, t: lowest.t };
    // Kesin bir gözlem: indirimden önceki 10 günde, sitenin "önceki fiyat" dediğinden daha ucuz gördük.
    if (cheaperThanClaim(lowest.p)) return { ...verdict, status: 'suspicious' };
  }

  // "Çelişmiyor" diyebilmek için pencerenin başındaki fiyatı bilmeliyiz:
  // - ya pencerenin ilk gününde bir kaydımız var,
  // - ya da pencereden hemen önce (en fazla 2 gün) bir kaydımız var ve o fiyat iddiadan ucuz değil.
  // Pencereden önceki son kayıt iddiadan ucuzsa, fiyatın pencere başında hâlâ o seviyede olup
  // olmadığını bilemeyiz: "şüpheli" de "çelişmiyor" da diyemeyiz (yetersiz veri).
  const coveredInside = inside.some((pt) => pt.t <= windowStart + COVER_INSIDE);
  const coveredBefore =
    beforeWindow !== undefined && windowStart - beforeWindow.t <= COVER_BEFORE && !cheaperThanClaim(beforeWindow.p);

  if (inside.length > 0 && (coveredInside || coveredBefore)) {
    return { ...verdict, status: 'consistent' };
  }
  return verdict;
}
