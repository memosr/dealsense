// Uçtan uca test: eklentiyi Chrome'a yükler, gerçek sitelerle aynı yapıda örnek sayfalar verir.
// Gerçek sitelere istek GİTMEZ: tüm trendyol.com ve hepsiburada.com istekleri yerel örnek sayfalarla yanıtlanır.
// Çalıştırma: npm run build && node e2e/stage4.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const EXT = path.resolve('.output/chrome-mv3');
const OUT = path.resolve('e2e/screenshots');
fs.mkdirSync(OUT, { recursive: true });
const DAY = 86400000;

const TY_URL = 'https://www.trendyol.com/ornek/kablosuz-kulaklik-p-819066262';
const HB_URL = 'https://www.hepsiburada.com/ornek-kulakustu-kulaklik-p-HBCV0000DF0F59';
const HB_PM_URL = 'https://www.hepsiburada.com/ornek-gece-kremi-pm-HB00000GW86F';

const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', ...o })}</script>`;
const pages = {
  // Trendyol yapısı: JSON-LD + .campaign-price-content .old-price
  [TY_URL]: `<!doctype html><html lang="tr"><head><meta charset="utf-8">${ld({
    name: 'Örnek ANC Kablosuz Kulaklık', sku: '819066262',
    offers: { '@type': 'Offer', price: '868.3', priceCurrency: 'TRY' } })}</head>
    <body><div class="campaign-price-wrapper"><p class="new-price">868,30 TL</p>
    <div class="campaign-price-content"><p class="old-price">914 TL</p></div></div></body></html>`,
  // Hepsiburada yapısı: JSON-LD (gtin) + [data-test-id="prev-price"]
  [HB_URL]: `<!doctype html><html lang="tr"><head><meta charset="utf-8">${ld({
    name: 'Örnek Kulaküstü Kulaklık', sku: 'HBCV0000DF0F59', gtin: '1200130029837',
    offers: { '@type': 'Offer', price: '2194.00', priceCurrency: 'TRY' } })}</head>
    <body><div data-test-id="default-price"><span>2.194,00 TL</span></div>
    <div data-test-id="prev-price"><span style="text-decoration:line-through">3.999 TL</span></div></body></html>`,
  [HB_PM_URL]: `<!doctype html><html lang="tr"><head><meta charset="utf-8">${ld({
    name: 'Örnek Gece Kremi 30 gr', sku: 'HBV00000GW86G',
    offers: { '@type': 'Offer', price: '440.00', priceCurrency: 'TRY' } })}</head>
    <body><div data-test-id="default-price"><span>440,00 TL</span></div>
    <div data-test-id="prev-price"><span>520 TL</span></div></body></html>`,
};

const userDataDir = fs.mkdtempSync('/tmp/dealsense-profile-');
const ctx = await chromium.launchPersistentContext(userDataDir, {
  executablePath: process.env.CHROME_PATH || undefined,
  headless: false,
  args: ['--headless=new', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`,
    '--disable-features=DisableLoadExtensionCommandLineSwitch', '--no-sandbox'],
});

const requested = [];
for (const host of ['https://www.trendyol.com/**', 'https://www.hepsiburada.com/**']) {
  await ctx.route(host, (route) => {
    const url = route.request().url().split('?')[0];
    requested.push(url);
    const body = pages[url] ?? '<!doctype html><title>Liste</title><p>Ürün sayfası değil</p>';
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
  });
}

let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const extId = sw.url().split('/')[2];

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'GEÇTİ' : 'KALDI'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
  if (!ok) failures++;
};

// Onay ver ve geçmişi test verisiyle doldur (bu kayıtlar gerçek değildir).
await sw.evaluate(({ DAY }) => {
  const now = Date.now();
  return chrome.storage.local.set({
    'settings:consent': true,
    // Trendyol: 8 gün önce 799 TL'ydi, sonra 914'e çıktı, şimdi "914'ten indirim" gösteriliyor.
    'product:trendyol:819066262': { site: 'trendyol', id: '819066262', name: 'Örnek ANC Kablosuz Kulaklık',
      url: '', currency: 'TRY', points: [
        { t: now - 12 * DAY, p: 829 }, { t: now - 8 * DAY, p: 799 }, { t: now - 4 * DAY, p: 914 }] },
    // Hepsiburada: 14 ve 6 gün önce 3.999 TL, şimdi 2.194 TL (önceki fiyat 3.999).
    'product:hepsiburada:HBCV0000DF0F59': { site: 'hepsiburada', id: 'HBCV0000DF0F59', name: 'Örnek Kulaküstü Kulaklık',
      url: '', currency: 'TRY', points: [{ t: now - 14 * DAY, p: 3999 }, { t: now - 6 * DAY, p: 3999 }] },
  });
}, { DAY });

const panel = await ctx.newPage();
await panel.setViewportSize({ width: 360, height: 720 });
await panel.goto(`chrome-extension://${extId}/sidepanel.html`);

const openAndShow = async (url) => {
  const tab = await ctx.newPage();
  await tab.goto(url);
  await tab.waitForTimeout(2600); // içerik betiği 2 sn bekleyip kaydediyor
  await panel.evaluate(async (u) => {
    const t = (await chrome.tabs.query({})).find((x) => x.url === u);
    await chrome.tabs.update(t.id, { active: true });
  }, url);
  await panel.waitForTimeout(600);
  return tab;
};
const text = (sel) => panel.locator(sel).first().textContent().catch(() => null);

// 1) Trendyol: şüpheli indirim
await openAndShow(TY_URL);
check('Trendyol fiyatı okundu', (await text('.price'))?.includes('868,30'), await text('.price'));
check('Trendyol: şüpheli indirim', (await text('.verdict h3')) === 'Şüpheli indirim', await text('.verdict h3'));
check('Trendyol: 799 TL gözlemi yazıyor', (await text('.verdict p'))?.includes('799'));
await panel.screenshot({ path: `${OUT}/1-trendyol-supheli.png` });

// 2) Hepsiburada -p-: tutarlı
await openAndShow(HB_URL);
check('HB fiyatı okundu', (await text('.price'))?.includes('2.194'), await text('.price'));
check('HB: kayıtlarla çelişmiyor', (await text('.verdict h3')) === 'Kayıtlarımızla çelişmiyor', await text('.verdict h3'));
await panel.screenshot({ path: `${OUT}/2-hepsiburada-tutarli.png` });

// 3) Hepsiburada -pm-: geçmiş yok, yetersiz veri
await openAndShow(HB_PM_URL);
check('HB -pm- kaydedildi', (await text('.name')) === 'Örnek Gece Kremi 30 gr', await text('.name'));
check('HB -pm-: yetersiz veri', (await text('.verdict h3')) === 'Henüz yeterli veri yok', await text('.verdict h3'));
await panel.screenshot({ path: `${OUT}/3-hepsiburada-yetersiz.png` });

// 4) Ürün olmayan sayfa
await openAndShow('https://www.hepsiburada.com/ara?q=kulaklik');
check('Liste sayfasında ürün beklenir', (await text('h2')) === 'Ürün sayfası bekleniyor', await text('h2'));

// 5) Kayıtlar doğru yazıldı mı, üstü çizili fiyat saklandı mı?
const store = await sw.evaluate(() => chrome.storage.local.get(null));
const tyLast = store['product:trendyol:819066262'].points.at(-1);
check('Trendyol kaydı üstü çizili fiyatı saklıyor', tyLast.p === 868.3 && tyLast.r === 914, JSON.stringify(tyLast));
const hbLast = store['product:hepsiburada:HBCV0000DF0F59'].points.at(-1);
check('HB kaydı üstü çizili fiyatı saklıyor', hbLast.p === 2194 && hbLast.r === 3999, JSON.stringify(hbLast));

// 6) Eklenti siteye kendi isteğini göndermedi mi? (sadece bizim açtığımız sayfalar istenmeli)
const opened = new Set([TY_URL, HB_URL, HB_PM_URL, 'https://www.hepsiburada.com/ara']);
const extra = requested.filter((u) => !opened.has(u));
check('Siteye ek istek yok', extra.length === 0, extra.join(', '));

await ctx.close();
console.log(failures ? `\n${failures} kontrol KALDI` : '\nTüm kontroller geçti');
process.exit(failures ? 1 : 0);
