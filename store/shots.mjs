// Mağaza ekran görüntüleri için yan paneli örnek verilerle çeker.
// Gerçek sitelere istek GİTMEZ; ürün adları ve fiyat kayıtları örnektir.
// Çalıştırma: npm run build && node store/shots.mjs && python3 store/compose.py
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const EXT = path.resolve('.output/chrome-mv3');
const OUT = path.resolve('store/raw');
fs.mkdirSync(OUT, { recursive: true });
const DAY = 86400000;

const U = {
  airfryer: 'https://www.trendyol.com/ornek/airfryer-xl-p-757288453',
  k1: 'https://www.hepsiburada.com/ornek-kablosuz-kulaklik-p-HBCV0000AA0001',
  k2: 'https://www.amazon.com.tr/Ornek-Kulaklik/dp/B0EXAMPLE1',
  k3: 'https://www.n11.com/urun/ornek-kulaklik-pro-10000001',
};

const page = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><link rel="canonical" href="${U.airfryer}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: 'Örnek Airfryer XL 6,2 L', sku: '757288453',
  aggregateRating: { ratingValue: 4.4, ratingCount: 892, reviewCount: 316 }, offers: { '@type': 'Offer', price: '2018.7', priceCurrency: 'TRY' } })}</script></head>
<body><h1 class="product-title">Örnek Airfryer XL 6,2 L</h1><div class="price-wrapper"><div class="price-view"><span class="original">4.999 TL</span><span class="discounted">2.018,70 TL</span></div></div>
<div data-testid="delivery-info-card"><span data-testid="delivery-info-free-shipping-badge">Ücretsiz Kargo</span></div></body></html>`;

const userDataDir = fs.mkdtempSync('/tmp/dealsense-shots-');
const ctx = await chromium.launchPersistentContext(userDataDir, {
  executablePath: process.env.CHROME_PATH || undefined,
  headless: false,
  deviceScaleFactor: 2,
  args: ['--headless=new', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`,
    '--disable-features=DisableLoadExtensionCommandLineSwitch', '--no-sandbox', '--lang=tr-TR'],
});
await ctx.route('**/*', (route) => {
  const { protocol } = new URL(route.request().url());
  if (protocol !== 'http:' && protocol !== 'https:') return route.continue();
  return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: page });
});

let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const extId = sw.url().split('/')[2];

const panel = await ctx.newPage();
await panel.setViewportSize({ width: 380, height: 760 });
await panel.goto(`chrome-extension://${extId}/sidepanel.html`);
await panel.getByRole('button', { name: 'Anladım, başlat' }).waitFor();
await panel.screenshot({ path: `${OUT}/onay.png`, scale: 'device' });

await sw.evaluate(({ DAY, U }) => {
  const now = Date.now();
  const at = (d) => now - d * DAY;
  return chrome.storage.local.set({
    'settings:consent': true,
    'product:trendyol:757288453': { site: 'trendyol', id: '757288453', name: 'Örnek Airfryer XL 6,2 L', url: U.airfryer, currency: 'TRY',
      rating: 4.4, ratingCount: 892, reviewCount: 316, shipping: { kind: 'free' }, addedAt: at(20),
      points: [{ t: at(20), p: 2199 }, { t: at(15), p: 1999 }, { t: at(9), p: 1899 }, { t: at(6), p: 2099 }, { t: at(3), p: 2018.7, r: 4999 }] },
    'product:hepsiburada:HBCV0000AA0001': { site: 'hepsiburada', id: 'HBCV0000AA0001', name: 'Örnek Kablosuz Kulaklık', url: U.k1, currency: 'TRY',
      rating: 4.6, ratingCount: 141, reviewCount: 58, shipping: { kind: 'threshold', threshold: 300 }, addedAt: at(18),
      points: [{ t: at(18), p: 2399 }, { t: at(11.5), p: 2299 }, { t: at(7), p: 2299 }, { t: at(2), p: 2194, r: 2299 }] },
    'product:amazon:B0EXAMPLE1': { site: 'amazon', id: 'B0EXAMPLE1', name: 'Örnek Kablosuz Kulaklık', url: U.k2, currency: 'TRY',
      rating: 4.7, ratingCount: 1830, shipping: { kind: 'free' }, addedAt: at(17),
      points: [{ t: at(17), p: 2249 }, { t: at(8), p: 2249 }, { t: at(1), p: 2249 }] },
    'product:n11:10000001': { site: 'n11', id: '10000001', name: 'Örnek Kablosuz Kulaklık', url: U.k3, currency: 'TRY',
      rating: 4.5, ratingCount: 37, reviewCount: 12, addedAt: at(16),
      points: [{ t: at(16), p: 2499 }, { t: at(13), p: 2499 }, { t: at(9), p: 2199 }, { t: at(1), p: 1999, r: 2999 }] },
  });
}, { DAY, U });

// Ürün sayfası açık: fiyat geçmişi ve şüpheli indirim
const tab = await ctx.newPage();
await tab.goto(U.airfryer);
await tab.waitForTimeout(2600);
await panel.evaluate(async (u) => {
  const t = (await chrome.tabs.query({})).find((x) => x.url === u);
  await chrome.tabs.update(t.id, { active: true });
}, U.airfryer);
await panel.reload();
await panel.waitForTimeout(800);
await panel.screenshot({ path: `${OUT}/urun.png`, scale: 'device' });

// Listem
await panel.getByRole('button', { name: /^Listem/ }).click();
await panel.waitForTimeout(300);
const boxes = panel.getByRole('checkbox', { name: 'Örnek Kablosuz Kulaklık karşılaştırmaya ekle' });
for (let i = 0; i < 3; i++) await boxes.nth(i).check();
await panel.waitForTimeout(300);
await panel.screenshot({ path: `${OUT}/liste.png`, scale: 'device' });

// Karşılaştırma
await panel.getByRole('button', { name: /^Karşılaştır \(/ }).click();
await panel.waitForTimeout(500);
await panel.screenshot({ path: `${OUT}/karsilastir.png`, scale: 'device' });

await ctx.close();
fs.rmSync(userDataDir, { recursive: true, force: true });
console.log('Kaydedildi:', fs.readdirSync(OUT).join(', '));
