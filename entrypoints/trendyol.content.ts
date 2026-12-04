// Trendyol ürün sayfalarında çalışır: sayfadaki fiyatı okur ve cihazda saklar.
// Siteye ek istek göndermez; sadece kullanıcının açtığı sayfayı okur.
import { snapshotFromLdJson } from '@/lib/product';
import { CONSENT_KEY, hasConsent, saveSnapshot } from '@/lib/history';

export default defineContentScript({
  matches: ['https://www.trendyol.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    const capture = async () => {
      if (!(await hasConsent())) return; // Kullanıcı onay vermeden hiçbir şey kaydedilmez.

      const ldTexts = Array.from(
        document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'),
        (script) => script.textContent ?? '',
      );
      const snapshot = snapshotFromLdJson(location.href, ldTexts);
      if (snapshot) await saveSnapshot(snapshot);
    };

    capture();

    // Trendyol sayfa yenilemeden adres değiştirebilir; yeni ürünü de yakala.
    ctx.addEventListener(window, 'wxt:locationchange', () => {
      ctx.setTimeout(capture, 1500);
    });

    // Kullanıcı yan panelde onay verdiğinde açık sayfayı hemen kaydet.
    const onStorageChange = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area === 'local' && changes[CONSENT_KEY]?.newValue === true) capture();
    };
    browser.storage.onChanged.addListener(onStorageChange);
    ctx.onInvalidated(() => browser.storage.onChanged.removeListener(onStorageChange));
  },
});
