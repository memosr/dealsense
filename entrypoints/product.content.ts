// Desteklenen sitelerin (Trendyol, Hepsiburada, Amazon, n11, Migros) ürün sayfalarında çalışır.
// - Sayfaları kendiliğinden kaydetmez.
// - Kullanıcı yan panelde "Ekle" dediğinde açık ürünü okur ve kaydettirir.
// - Sadece listeye eklenmiş ürünlerin sayfası açıldığında fiyatı günceller.
// Siteye ek istek göndermez; sadece kullanıcının açtığı sayfayı okur.
import { SELECTORS, buildSnapshot, detectProduct } from '@/lib/product';
import type { PageData, ProductSnapshot } from '@/lib/product';
import { getHistory, hasConsent } from '@/lib/history';
import { ADD_MESSAGE, SAVE_MESSAGE } from '@/lib/messages';
import type { AddRequest, SaveMode, SaveRequest, SaveResult } from '@/lib/messages';

/** Fiyat kutusu sayfa yüklendikten biraz sonra çizildiği için kısa bir bekleme. */
const SETTLE_MS = 2000;

function firstText(selectors: string[] | undefined): string | null {
  for (const selector of selectors ?? []) {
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
    ratingCountText: firstText(s.ratingCount),
    memberPriceText: firstText(s.memberPrice),
    domId: s.idInput ? (document.querySelector<HTMLInputElement>(s.idInput)?.value ?? null) : null,
    canonicalUrl: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? null,
  };
  return buildSnapshot(location.href, page);
}

async function requestSave(snapshot: ProductSnapshot, mode: SaveMode): Promise<SaveResult> {
  const request: SaveRequest = { type: SAVE_MESSAGE, snapshot, mode };
  return (await browser.runtime.sendMessage(request)) as SaveResult;
}

export default defineContentScript({
  matches: [
    'https://www.trendyol.com/*',
    'https://www.hepsiburada.com/*',
    'https://www.amazon.com.tr/*',
    'https://www.n11.com/*',
    'https://www.migros.com.tr/*',
  ],
  runAt: 'document_idle',
  main(ctx) {
    /** Sadece listede olan ürünü günceller. Hata olursa sessizce vazgeçer. */
    const updateIfTracked = async () => {
      if (!(await hasConsent())) return;
      const product = detectProduct(location.href);
      if (!product || !(await getHistory(product.site, product.id))) return;
      const snapshot = readSnapshot();
      if (snapshot) await requestSave(snapshot, 'update');
    };
    const scheduleUpdate = () =>
      ctx.setTimeout(() => {
        updateIfTracked().catch(() => undefined);
      }, SETTLE_MS);

    scheduleUpdate();
    ctx.addEventListener(window, 'wxt:locationchange', scheduleUpdate);

    // Yan paneldeki "Ekle" düğmesi.
    const onMessage = (message: unknown, _sender: unknown, sendResponse: (response: SaveResult) => void) => {
      if ((message as { type?: string })?.type !== ADD_MESSAGE) return;
      const { expected } = message as AddRequest;
      (async (): Promise<SaveResult> => {
        if (!(await hasConsent())) return { ok: false, reason: 'no-consent' };
        // Panel başka bir ürünü gösteriyorken sekme değiştiyse yanlış ürünü ekleme.
        const here = detectProduct(location.href);
        if (!here || here.site !== expected?.site || here.id !== expected?.id) return { ok: false, reason: 'wrong-tab' };
        const snapshot = readSnapshot();
        if (!snapshot) return { ok: false, reason: 'unreadable' };
        return requestSave(snapshot, 'add');
      })()
        .then(sendResponse)
        .catch(() => sendResponse({ ok: false, reason: 'error' }));
      return true; // Cevap asenkron gönderilecek.
    };
    browser.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => browser.runtime.onMessage.removeListener(onMessage));
  },
});
