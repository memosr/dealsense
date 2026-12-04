// Trendyol ve Hepsiburada ürün sayfalarında çalışır: sayfadaki fiyatı okur ve cihazda saklar.
// Siteye ek istek göndermez; sadece kullanıcının açtığı sayfayı okur.
import { REFERENCE_PRICE_SELECTORS, detectProduct, snapshotFromLdJson } from '@/lib/product';
import { CONSENT_KEY, hasConsent, saveSnapshot } from '@/lib/history';

/** Fiyat kutusu sayfa yüklendikten biraz sonra çizildiği için kısa bir bekleme. */
const SETTLE_MS = 2000;

export default defineContentScript({
  matches: ['https://www.trendyol.com/*', 'https://www.hepsiburada.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    const capture = async () => {
      if (!(await hasConsent())) return; // Kullanıcı onay vermeden hiçbir şey kaydedilmez.

      const product = detectProduct(location.href);
      if (!product) return;

      const ldTexts = Array.from(
        document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'),
        (script) => script.textContent ?? '',
      );

      let referenceText: string | null = null;
      for (const selector of REFERENCE_PRICE_SELECTORS[product.site]) {
        const text = document.querySelector(selector)?.textContent?.trim();
        if (text) {
          referenceText = text;
          break;
        }
      }

      const snapshot = snapshotFromLdJson(location.href, ldTexts, referenceText);
      if (snapshot) await saveSnapshot(snapshot);
    };

    ctx.setTimeout(capture, SETTLE_MS);

    // Site sayfa yenilemeden adres değiştirebilir; yeni ürünü de yakala.
    ctx.addEventListener(window, 'wxt:locationchange', () => {
      ctx.setTimeout(capture, SETTLE_MS);
    });

    // Kullanıcı yan panelde onay verdiğinde açık sayfayı hemen kaydet.
    const onStorageChange = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area === 'local' && changes[CONSENT_KEY]?.newValue === true) capture();
    };
    browser.storage.onChanged.addListener(onStorageChange);
    ctx.onInvalidated(() => browser.storage.onChanged.removeListener(onStorageChange));
  },
});
