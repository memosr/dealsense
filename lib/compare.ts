// Karşılaştırma Sepeti: seçilen ürünleri yan yana koymak için saf fonksiyonlar.
import type { ProductHistory } from './history';
import { priceStats } from './chart';
import { evaluateDiscount } from './discount';
import type { DiscountStatus } from './discount';

export const MAX_COMPARE = 3;

export interface CompareColumn {
  key: string;
  history: ProductHistory;
  current: number | null;
  lowestSeen: number | null;
  highestSeen: number | null;
  status: DiscountStatus;
  rating: number | null;
  lastSeen: number | null;
}

export interface Comparison {
  columns: CompareColumn[];
  /** En ucuz güncel fiyatlı sütunların anahtarları */
  cheapest: string[];
  /** En yüksek puanlı sütunların anahtarları */
  bestRated: string[];
}

export const STATUS_LABEL: Record<DiscountStatus, string> = {
  'no-claim': 'İndirim iddiası yok',
  insufficient: 'Veri az',
  suspicious: 'Şüpheli indirim',
  consistent: 'Çelişki yok',
};

function keysOfExtreme(columns: CompareColumn[], pick: (c: CompareColumn) => number | null, mode: 'min' | 'max') {
  const values = columns.map(pick).filter((v): v is number => v !== null);
  if (values.length < 2) return [];
  const target = mode === 'min' ? Math.min(...values) : Math.max(...values);
  // Herkes eşitse "en iyi" diye bir şey işaretlemeyiz.
  if (values.every((v) => v === target)) return [];
  return columns.filter((c) => pick(c) === target).map((c) => c.key);
}

export function buildComparison(items: Array<{ key: string; history: ProductHistory }>): Comparison {
  const columns: CompareColumn[] = items.slice(0, MAX_COMPARE).map(({ key, history }) => {
    const stats = priceStats(history.points);
    const last = history.points.reduce<number | null>((max, pt) => (max === null || pt.t > max ? pt.t : max), null);
    return {
      key,
      history,
      current: stats?.current ?? null,
      lowestSeen: stats?.min ?? null,
      highestSeen: stats?.max ?? null,
      status: evaluateDiscount(history.points).status,
      rating: history.rating ?? null,
      lastSeen: last,
    };
  });

  return {
    columns,
    cheapest: keysOfExtreme(columns, (c) => c.current, 'min'),
    bestRated: keysOfExtreme(columns, (c) => c.rating, 'max'),
  };
}
