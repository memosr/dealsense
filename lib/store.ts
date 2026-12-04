// Kayıt işlemleri. Arka plan betiği bunları tek bir sırada çalıştırır; böylece aynı ürüne
// iki sekmeden aynı anda yazılırken kayıt kaybolmaz ve silinen bir ürün geri gelmez.
import { addPoint, getHistory, hasConsent, historyKey, isProductKey } from './history';
import type { ProductSnapshot } from './product';
import type { SaveMode, SaveResult } from './messages';

/** İşleri sırayla çalıştıran basit bir kuyruk. Bir iş hata verse de sonrakiler çalışır. */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = tail.then(task, task);
    tail = run.catch(() => undefined);
    return run;
  };
}

function isQuotaError(error: unknown): boolean {
  return /quota/i.test(String((error as Error)?.message ?? error));
}

/**
 * Ürünü kaydeder.
 * - "add": kullanıcı panelde "Ekle" dedi; ürün listede yoksa eklenir.
 * - "update": sayfa açıldığında otomatik güncelleme; ürün listede değilse (ör. az önce silindiyse) hiçbir şey yapılmaz.
 */
export async function applySave(snapshot: ProductSnapshot, mode: SaveMode, now = Date.now()): Promise<SaveResult> {
  if (!(await hasConsent())) return { ok: false, reason: 'no-consent' };
  const key = historyKey(snapshot.site, snapshot.id);
  const current = await getHistory(snapshot.site, snapshot.id);
  if (mode === 'update' && !current) return { ok: false, reason: 'not-tracked' };

  const next = addPoint(current, snapshot, now);
  if (!next) return { ok: false, reason: 'currency' };

  try {
    await browser.storage.local.set({ [key]: next });
    return { ok: true, key };
  } catch (error) {
    return { ok: false, reason: isQuotaError(error) ? 'quota' : 'error' };
  }
}

export async function applyRemove(key: string): Promise<void> {
  if (isProductKey(key)) await browser.storage.local.remove(key);
}

/** Tüm kayıtları ve onayı siler. Eklenti ilk kurulduğu hâline döner. */
export async function applyClear(): Promise<void> {
  await browser.storage.local.clear();
}
