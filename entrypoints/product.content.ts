// Desteklenen sitelerin (Trendyol, Hepsiburada, Amazon, n11, Migros) ürün sayfalarında çalışır.
// - Sayfaları kendiliğinden kaydetmez.
// - Kullanıcı yan panelde "Ekle" dediğinde açık ürünü okur ve kaydeder.
// - Sadece listeye eklenmiş ürünlerin sayfası açıldığında fiyatı günceller.
// Siteye ek istek göndermez; sadece kullanıcının açtığı sayfayı okur.
import { SELECTORS, buildSnapshot, detectProduct } from '@/lib/product';
import type { PageData, ProductSnapshot } from '@/lib/product';
import { getHistory, hasConsent, historyKey, saveSnapshot } from '@/lib/history';
import { ADD_MESSAGE } from '@/lib/messages';
import type { AddResponse } from '@/lib/messages';

/** Fiyat kutusu sayfa yüklendikten biraz sonra çizildiği için kısa bir bekleme. */
const SETTLE_MS = 2000;

function firstText(selectors: string[]): string | null {
  for (const selector of selectors) {
    const text = document.querySelector(selector)?.textContent?.trim();
    if (text) return text;
  }
  return null;
}

/** Birden fazla kutunun metnini birleştirir (kargo bilgisi farklı kutulara dağılmış olabiliyor). */
function allText(selectors: string[]): string | null {
  const parts: string[] = [];
  for (const selector of selectors) {
    for (const node of Array.from(document.querySelectorAll(selector)).slice(0, 3)) {
      const text = node.textContent?.replace(/\s+/g, ' ').trim();
      if (text) parts.push(text.slice(0, 300));
    }
  }
  return parts.length ? parts.join(' | ') : null;
}

/** Puan gibi bilgileri önce "title" özelliğinden, yoksa metinden okur. */
function firstTitleOrText(selectors: string[] | undefined): string | null {
  for (const selector of selectors ?? []) {
    const node = document.querySelector(selector);
    const text = (node?.getAttribute('title') || node?.textContent || '').trim();
    if (text) return text;
  }
  return null;
}

function readSnapshot(): ProductSnapshot | null {
  const product = detectProduct(location.href);
  if (!product) return null;
  const s = SELECTORS[product.site];
  const page: PageData = {
    ldTexts: Array.from(
      document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'),
      (script) => script.textContent ?? '',
    ),
    priceText: firstText(s.price),
    referenceText: firstText(s.reference),
    nameText: firstText(s.name),
    shippingText: allText(s.shipping),
    ratingText: firstTitleOrText(s.rating),
    ratingCountText: firstText(s.ratingCount ?? []),
    memberPriceText: firstText(s.memberPrice ?? []),
    domId: s.idInput ? document.querySelector<HTMLInputElement>(s.idInput)?.value ?? null : null,
  };
  return buildSnapshot(location.href, page);
}

export default defineContentScript({
  matches: ['https://www.trendyol.com/*', 'https://www.hepsiburada.com/*', 'https://www.amazon.com.tr/*', 'https://www.n11.com/*', 'https://www.migros.com.tr/*'],
  runAt: 'document_idle',
  main(ctx) {
    /** Sadece listede olan ürünü günceller. */
    const updateIfTracked = async () => {
      if (!(await hasConsent())) return;
      const product = detectProduct(location.href);
      if (!product || !(await getHistory(product.site, product.id))) return;
      const snapshot = readSnapshot();
      if (snapshot) await saveSnapshot(snapshot);
    };

    ctx.setTimeout(updateIfTracked, SETTLE_MS);
    ctx.addEventListener(window, 'wxt:locationchange', () => ctx.setTimeout(updateIfTracked, SETTLE_MS));

    // Yan paneldeki "Ekle" düğmesi.
    const onMessage = (
      message: unknown,
      _sender: unknown,
      sendResponse: (response: AddResponse) => void,
    ) => {
      if ((message as { type?: string })?.type !== ADD_MESSAGE) return;
      (async () => {
        if (!(await hasConsent())) return sendResponse({ ok: false, reason: 'no-consent' });
        const snapshot = readSnapshot();
        if (!snapshot) return sendResponse({ ok: false, reason: 'unreadable' });
        await saveSnapshot(snapshot);
        sendResponse({ ok: true, key: historyKey(snapshot.site, snapshot.id) });
      })().catch(() => sendResponse({ ok: false, reason: 'unreadable' }));
      return true; // Cevap asenkron gönderilecek.
    };
    browser.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => browser.runtime.onMessage.removeListener(onMessage));
  },
});
