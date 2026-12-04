import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { CONSENT_KEY, getHistory, hasConsent, listHistories, setConsent } from '@/lib/history';
import { applyClear, applyRemove, applySave, createQueue } from '@/lib/store';
import type { ProductSnapshot } from '@/lib/product';

const snap = (id: string, price: number, extra: Partial<ProductSnapshot> = {}): ProductSnapshot => ({
  site: 'trendyol',
  id,
  name: `Ürün ${id}`,
  price,
  currency: 'TRY',
  url: `https://www.trendyol.com/x-p-${id}`,
  ...extra,
});
const DAY = 86_400_000;

describe('kayıt işlemleri (sahte tarayıcı)', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('onay yokken hiçbir şey kaydetmez', async () => {
    expect(await applySave(snap('1', 100), 'add')).toEqual({ ok: false, reason: 'no-consent' });
    expect(await listHistories()).toEqual([]);
  });

  it('"add" ekler, "update" sadece listedekini günceller', async () => {
    await setConsent(true);
    expect(await applySave(snap('2', 100), 'update')).toEqual({ ok: false, reason: 'not-tracked' });
    expect(await applySave(snap('1', 100), 'add', 1_000)).toEqual({ ok: true, key: 'product:trendyol:1' });
    expect(await applySave(snap('1', 90), 'update', 2_000)).toMatchObject({ ok: true });
    expect((await getHistory('trendyol', '1'))?.points.map((p) => p.p)).toEqual([100, 90]);
    expect((await listHistories()).map((i) => i.key)).toEqual(['product:trendyol:1']);
  });

  it('para birimi değişirse kaydetmez', async () => {
    await setConsent(true);
    await applySave(snap('1', 100), 'add', 1_000);
    expect(await applySave(snap('1', 5, { currency: 'USD' }), 'update', 2 * DAY)).toEqual({ ok: false, reason: 'currency' });
    expect((await getHistory('trendyol', '1'))?.points).toHaveLength(1);
  });

  it('silinen ürün, sıradaki bir güncellemeyle geri gelmez', async () => {
    await setConsent(true);
    await applySave(snap('1', 100), 'add');
    const enqueue = createQueue();
    await Promise.all([
      enqueue(() => applyRemove('product:trendyol:1')),
      enqueue(() => applySave(snap('1', 80), 'update')),
    ]);
    expect(await getHistory('trendyol', '1')).toBeUndefined();
  });

  it('sadece ürün anahtarlarını siler', async () => {
    await setConsent(true);
    await applyRemove(CONSENT_KEY);
    expect(await hasConsent()).toBe(true);
  });

  it('tüm verileri sil: kayıtlar ve onay gider', async () => {
    await setConsent(true);
    await applySave(snap('1', 100), 'add');
    await applyClear();
    expect(await hasConsent()).toBe(false);
    expect(await listHistories()).toEqual([]);
  });

  it('kuyruk işleri sırayla çalıştırır, hata zinciri kırmaz', async () => {
    const enqueue = createQueue();
    const order: number[] = [];
    const slow = enqueue(async () => {
      await new Promise((r) => setTimeout(r, 20));
      order.push(1);
    });
    const failing = enqueue(async () => {
      throw new Error('x');
    });
    const fast = enqueue(async () => {
      order.push(3);
    });
    await slow;
    await expect(failing).rejects.toThrow('x');
    await fast;
    expect(order).toEqual([1, 3]);
  });
});
