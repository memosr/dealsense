// Yan panel, içerik betiği ve arka plan betiği arasındaki mesajlar.
import type { ProductRef, ProductSnapshot } from './product';

/** Panel -> içerik betiği: açık ürünü oku ve listeye ekle. */
export const ADD_MESSAGE = 'dealsense:add';
/** İçerik betiği -> arka plan: okunan ürünü kaydet. */
export const SAVE_MESSAGE = 'dealsense:save';
/** Panel -> arka plan: bir ürünü listeden çıkar. */
export const REMOVE_MESSAGE = 'dealsense:remove';
/** Panel -> arka plan: tüm verileri sil ve onayı sıfırla. */
export const CLEAR_MESSAGE = 'dealsense:clear';

export interface AddRequest {
  type: typeof ADD_MESSAGE;
  /** Panelin gösterdiği ürün. Sekme değiştiyse yanlış ürün eklenmesin diye kontrol edilir. */
  expected: ProductRef;
}

export type SaveMode = 'add' | 'update';

export interface SaveRequest {
  type: typeof SAVE_MESSAGE;
  snapshot: ProductSnapshot;
  mode: SaveMode;
}

export type FailureReason =
  | 'no-consent'
  | 'unreadable'
  | 'wrong-tab'
  | 'not-tracked'
  | 'currency'
  | 'quota'
  | 'error';

export type SaveResult = { ok: true; key: string } | { ok: false; reason: FailureReason };

/** Kullanıcıya gösterilecek hata metinleri. */
export const FAILURE_TEXT: Record<FailureReason, string> = {
  'no-consent': 'Önce Dealsense\'i başlatman gerekiyor.',
  unreadable: 'Ürün bilgisi okunamadı. Sayfayı yenileyip tekrar dene.',
  'wrong-tab': 'Açık sekme değişti. Ürün sayfasına dönüp tekrar dene.',
  'not-tracked': 'Bu ürün listende değil.',
  currency: 'Bu ürünün para birimi değişmiş görünüyor, kayıt yapılmadı.',
  quota: 'Depolama alanı doldu. Listeden bazı ürünleri çıkarıp tekrar dene.',
  error: 'Beklenmeyen bir hata oldu. Tekrar dene.',
};
