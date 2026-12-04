// Uçtan uca test: eklentiyi Chrome'a yükler ve gerçek sitelerle aynı yapıda örnek sayfalar verir.
// Gerçek sitelere istek GİTMEZ: tüm trendyol.com ve hepsiburada.com istekleri yerel örnek sayfalarla yanıtlanır.
// Örnek sayfalardaki HTML yapısı Aralık 2026'da canlı sitelerde gözlenen yapıdır.
// Çalıştırma: npm run e2e
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const EXT = path.resolve('.output/chrome-mv3');
const OUT = path.resolve('e2e/screenshots');
fs.mkdirSync(OUT, { recursive: true });
const DAY = 86400000;

const U = {
  tyCampaign: 'https://www.trendyol.com/ornek/anc-kulaklik-p-819066262',
  tyDiscount: 'https://www.trendyol.com/ornek/airfryer-xl-p-757288453',
  tyPlain: 'https://www.trendyol.com/ornek/macun-p-746559802',
  tyVariant: 'https://www.trendyol.com/ornek/macun-buyuk-boy-p-746559900',
  tyGroup: 'https://www.trendyol.com/ornek/kablo-koruyucu-p-1078166090',
  hbP: 'https://www.hepsiburada.com/ornek-kulakustu-kulaklik-p-HBCV0000DF0F59',
  hbPm: 'https://www.hepsiburada.com/ornek-gece-kremi-pm-HB00000GW86F',
  hbList: 'https://www.hepsiburada.com/ara',
  amazon: 'https://www.amazon.com.tr/ROG-STRIX-1200P/dp/B09T9P4MSL',
  amazonOther: 'https://www.amazon.com.tr/Baska-Urun/dp/B0GWLH8Z7D',
  n11: 'https://www.n11.com/urun/jbl-live-670-bt-nc-kulaklik-49869745',
  migros: 'https://www.migros.com.tr/super-maylo-kagit-havlu-16li-p-1d95434',
};

const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', ...o })}</script>`;
const offer = (price, extra = {}) => ({ '@type': 'Offer', price, priceCurrency: 'TRY', ...extra });
// Önerilen ürün kutusu: kendi "eski fiyat"ı var, ana ürünün fiyatı sanılmamalı.
const recs = `<section class="widget"><div class="price-price-wrapper"><div data-testid="current-price">599 TL</div><div data-testid="old-price" class="price-old-price">699 TL</div></div></section>`;
const tyShip = (badge) => `<div class="delivery-info-card" data-testid="delivery-info-card"><span data-testid="delivery-info-free-shipping-badge">${badge}</span><div data-testid="delivery-info-cargo-row">Tahmini 9 Aralık Çarşamba Kapında!</div></div>`;
// Her sayfa kendi canonical adresini taşır (canlı sitelerde olduğu gibi).
const doc = (head, body, url = '') =>
  `<!doctype html><html lang="tr"><head><meta charset="utf-8">${url ? `<link rel="canonical" href="${url}">` : ''}${head}</head><body>${body}${recs}</body></html>`;

const pages = {
  // Trendyol kampanyalı ürün
  [U.tyCampaign]: doc(ld({ name: 'Örnek ANC Kulaklık', sku: '819066262', aggregateRating: { ratingValue: 3.9, ratingCount: 1204, reviewCount: 402 }, offers: offer('868.3') }),
    `<h1 class="product-title">Örnek ANC Kulaklık</h1><div class="campaign-price-wrapper"><p class="new-price">868,30 TL</p><div class="campaign-price-content"><p class="old-price">914 TL</p></div></div>${tyShip('Ücretsiz Kargo')}`, U.tyCampaign),
  // Trendyol normal indirimli ürün (Trendyol'un kendi "Son 30 günün en düşük fiyatı" kutusu)
  // Not: JSON-LD kargo ücreti 49.99 gösteriyor ama sayfada "Ücretsiz Kargo" yazıyor (canlıda görüldüğü gibi).
  [U.tyDiscount]: doc(ld({ name: 'Örnek Airfryer XL', sku: '757288453', aggregateRating: { ratingValue: 4.4, ratingCount: 89, reviewCount: 48 },
    offers: offer('2018.7', { shippingDetails: { shippingRate: { value: '49.99', currency: 'TRY' } } }) }),
    `<h1 class="product-title">Örnek Airfryer XL</h1><div class="price-wrapper"><button class="price lowest-price" aria-label="Fiyat geçmişi butonu"><div class="lowest-price-label"><span>Son 30 Günün En Düşük Fiyatı!</span></div><div class="price-view"><span class="original">4.999 TL</span><span class="discounted">2.018,70 TL</span></div></button></div>${tyShip('Ücretsiz Kargo')}`, U.tyDiscount),
  // Trendyol indirimsiz ürün
  [U.tyPlain]: doc(ld({ name: 'Örnek Macun', sku: '746559802', offers: offer('350.00') }),
    `<h1 class="product-title">Örnek Macun</h1><div class="price-wrapper"><div class="price normal-price" data-testid="normal-price"><div class="price-container"><span class="discounted">350 TL</span><span class="unit">(1,46 TL / Ml)</span></div></div></div>`, U.tyPlain),
  // Trendyol varyantlı ürün grubu (ProductGroup) + "Sepette" fiyat + eşikli kargo
  [U.tyGroup]: `<!doctype html><html lang="tr"><head><meta charset="utf-8"><link rel="canonical" href="${U.tyGroup}"><script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org', '@type': 'ProductGroup', productGroupID: '1078166090', sku: '1078166090', name: 'Örnek Kablo Koruyucu',
    aggregateRating: { ratingValue: 4.6, ratingCount: 2607, reviewCount: 1016 },
    hasVariant: [{ '@type': 'Product', sku: '1158949280', offers: offer('151.9') }] })}</script></head><body>
    <h1 class="product-title">Örnek Kablo Koruyucu Pembe</h1><div class="price-wrapper"><div class="price campaign-price"><div class="campaign-price-content"><div class="campaign-price-wrapper"><p class="text">Sepette</p><p class="new-price">132,10 TL</p></div><p class="old-price">139,05 TL</p></div></div></div>
    ${tyShip('350 TL ve Üzeri Kargo Bedava')}${recs}</body></html>`,
  // Hepsiburada -p-: JSON-LD kargo 44.90 diyor, sayfada "300 TL üzeri kargo bedava" (canlıda görüldüğü gibi)
  [U.hbP]: doc(ld({ name: 'Örnek Kulaküstü Kulaklık', sku: 'HBCV0000DF0F59', gtin: '1200130029837', aggregateRating: { ratingValue: 4.6, ratingCount: 141 },
    offers: offer('2194.00', { url: U.hbP, shippingDetails: { shippingRate: { value: '44.90', currency: 'TRY' } } }) }),
    `<h1>Örnek Kulaküstü Kulaklık</h1><div data-test-id="default-price"><span>2.194,00 TL</span></div><div data-test-id="prev-price"><span>3.999 TL</span></div>
    <div data-test-id="delivery-options">11 saat 54dk içinde sipariş verirsen bugün kargoda</div><div data-test-id="campaigns"><span>300 TL üzeri kargo bedava</span></div>`, U.hbP),
  // Amazon: JSON-LD yok; fiyat kutusunda görünmez a-offscreen boş, rakamlar ayrı span'lerde
  [U.amazon]: doc('', `<input type="hidden" id="ASIN" value="B09T9P4MSL"><span id="productTitle"> ROG STRIX 1200P Güç Kaynağı </span>
    <a id="acrPopover" title="5 yıldız üzerinden 4,7">4,7</a><span id="acrCustomerReviewText">(1.830)</span>
    <div id="corePriceDisplay_desktop_feature_div"><span class="a-price priceToPay"><span class="a-offscreen"></span><span aria-hidden="true"><span class="a-price-whole">11.599<span class="a-price-decimal">,</span></span><span class="a-price-fraction">00</span><span class="a-price-symbol">TL</span></span></span>
    <span class="basisPrice">Önceki Fiyat: <span class="a-price a-text-price" data-a-strike="true"><span class="a-offscreen">11.999,00TL</span></span></span></div>
    <div id="mir-layout-DELIVERY_BLOCK">ÜCRETSİZ teslimat 7 Aralık Pazartesi</div>`, U.amazon),
  // n11: JSON-LD ürün kodu adresten farklı, adresi eşleşiyor. "Ücretsiz Kargo" yazıları diğer satıcılara ait.
  [U.n11]: doc(ld({ name: 'JBL Live 670 BT NC', sku: '127351473862', aggregateRating: { ratingValue: '5.0', ratingCount: '5', reviewCount: '4' },
    offers: offer('3999.00', { url: U.n11 }) }),
    `<div class="product-summary"><h1 class="title">JBL Live 670 BT NC</h1><div class="price-wrapper"><div class="oldPrice unDecoration">6.299 TL</div><div class="newPrice"><span>3.999 TL</span></div></div></div>
    <aside class="pdpSidebar"><div class="otherSellers"><div class="cargoInformation"><span>Tahmini kargoya verilme: 2 gün içinde</span><span class="freeShipment">Ücretsiz Kargo</span></div></div></aside>`, U.n11),
  // Migros: önceki fiyat yok; "Money'siz Fiyatı" normal fiyat, "Money ile" ayrı
  [U.migros]: doc('', `<div class="name-price-wrapper"><h1 class="text-color-black mat-subtitle-1">Süper Maylo Kağıt Havlu 16'lı</h1>
    <div class="price-container horizontal"><div class="price-content"><span class="price-label">Money'siz Fiyatı</span><div class="price subtitle-1"><span class="single-price-amount">399,95 <span class="currency">TL</span></span></div></div>
    <div class="money-discount"><span class="money-text">Money ile</span><span class="sale-price">199,95 <span>TL</span></span></div></div><div class="unit-price">(12,49 TL/Adet)</div></div>`, U.migros),
  // Hepsiburada -pm-: JSON-LD ürün kodu adresle farklı
  [U.hbPm]: doc(ld({ name: 'Örnek Gece Kremi 30 gr', sku: 'HBV00000GW86G', offers: offer('440.00') }),
    `<h1>Örnek Gece Kremi 30 gr</h1><div data-test-id="default-price"><span>440,00 TL</span></div><div data-test-id="prev-price"><span>520 TL</span></div>`, U.hbPm),
};

const userDataDir = fs.mkdtempSync('/tmp/dealsense-profile-');
const ctx = await chromium.launchPersistentContext(userDataDir, {
  executablePath: process.env.CHROME_PATH || undefined,
  headless: false,
  args: ['--headless=new', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`,
    '--disable-features=DisableLoadExtensionCommandLineSwitch', '--no-sandbox'],
});

const SITE_HOSTS = ['www.trendyol.com', 'www.hepsiburada.com', 'www.amazon.com.tr', 'www.n11.com', 'www.migros.com.tr'];
const requested = [];
const unexpected = [];
// Her isteği yakala: 5 sitenin sayfaları örnek sayfayla yanıtlanır, başka her istek "beklenmeyen" sayılır.
await ctx.route('**/*', (route) => {
  const url = route.request().url();
  const { protocol, hostname } = new URL(url);
  // Eklentinin kendi dosyaları (chrome-extension://) ağ isteği değildir.
  if (protocol !== 'http:' && protocol !== 'https:') return route.continue();
  if (!SITE_HOSTS.includes(hostname)) {
    unexpected.push(url);
    return route.abort();
  }
  const clean = url.split('?')[0];
  requested.push(clean);
  const body = pages[clean] ?? '<!doctype html><title>Liste</title><p>Ürün sayfası değil</p>';
  return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body });
});

let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const extId = sw.url().split('/')[2];
const storage = () => sw.evaluate(() => chrome.storage.local.get(null));
const productKeys = async () => Object.keys(await storage()).filter((k) => k.startsWith('product:')).sort();

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'GEÇTİ' : 'KALDI'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
  if (!ok) failures++;
};

const panel = await ctx.newPage();
await panel.setViewportSize({ width: 360, height: 760 });
await panel.goto(`chrome-extension://${extId}/sidepanel.html`);
const text = (sel) => panel.locator(sel).first().textContent({ timeout: 3000 }).catch(() => null);

const activate = (url) => panel.evaluate(async (u) => {
  const t = (await chrome.tabs.query({})).find((x) => x.url === u);
  await chrome.tabs.update(t.id, { active: true });
}, url);
const open = async (url) => {
  const tab = await ctx.newPage();
  await tab.goto(url);
  await tab.waitForTimeout(2600); // içerik betiği 2 sn bekleyip (listedeyse) günceller
  await activate(url);
  await panel.waitForTimeout(500);
  return tab;
};
const clickAdd = async () => {
  await panel.getByRole('button', { name: 'Ekle ve takip et' }).click();
  await panel.waitForTimeout(800);
};

// 0) Onay verilmeden önce: listede kayıtlı bir ürünün sayfası açılsa bile güncelleme yapılmamalı
await sw.evaluate(({ DAY, U }) => {
  const now = Date.now();
  return chrome.storage.local.set({
    'product:trendyol:819066262': { site: 'trendyol', id: '819066262', name: 'Örnek ANC Kulaklık', url: U.tyCampaign,
      currency: 'TRY', addedAt: now - 12 * DAY, points: [{ t: now - 12 * DAY, p: 829 }] },
  });
}, { DAY, U });
const beforeConsent = await ctx.newPage();
await beforeConsent.goto(U.tyCampaign);
await beforeConsent.waitForTimeout(2600);
check('Onay yokken listedeki ürün bile güncellenmedi', (await storage())['product:trendyol:819066262'].points.length === 1);
await beforeConsent.close();

// 0b) Onay ekranı: saklanan bilgiler tek tek yazıyor
await panel.getByRole('button', { name: 'Anladım, başlat' }).waitFor();
const consentItems = await panel.locator('.consent-list li').allTextContents();
check('Onay ekranı saklanan bilgileri sayıyor', consentItems.length === 6 && consentItems.some((t) => t.includes('tarih ve saat')), consentItems.join(' | '));
await panel.screenshot({ path: `${OUT}/0-onay.png` });
await panel.getByRole('button', { name: 'Anladım, başlat' }).click();

// Test verisi: iki ürün daha önce listeye eklenmiş gibi (bu kayıtlar gerçek değildir).
await sw.evaluate(({ DAY, U }) => {
  const now = Date.now();
  return chrome.storage.local.set({
    'product:trendyol:819066262': { site: 'trendyol', id: '819066262', name: 'Örnek ANC Kulaklık', url: U.tyCampaign,
      currency: 'TRY', addedAt: now - 12 * DAY,
      points: [{ t: now - 12 * DAY, p: 829 }, { t: now - 8 * DAY, p: 799 }, { t: now - 4 * DAY, p: 914 }] },
    'product:hepsiburada:HBCV0000DF0F59': { site: 'hepsiburada', id: 'HBCV0000DF0F59', name: 'Örnek Kulaküstü Kulaklık',
      url: U.hbP, currency: 'TRY', addedAt: now - 11 * DAY,
      points: [{ t: now - 11 * DAY, p: 3999 }, { t: now - 6 * DAY, p: 3999 }] },
  });
}, { DAY, U });

// 1) Listede OLMAYAN ürün kendiliğinden kaydedilmemeli
const tyDiscountTab = await open(U.tyDiscount);
check('Listede olmayan ürün kendiliğinden kaydedilmedi', !(await productKeys()).includes('product:trendyol:757288453'));
check('Panel "listende değil" diyor', (await text('h2')) === 'Bu ürün listende değil', await text('h2'));
await panel.screenshot({ path: `${OUT}/1-listede-degil.png` });

// 2) "Ekle" ile kaydedilir; Trendyol normal indirim yapısından üstü çizili fiyat okunur
await clickAdd();
let s = await storage();
const tyDiscountLast = s['product:trendyol:757288453']?.points.at(-1);
check('Ekle ile kaydedildi (Trendyol normal indirim)', tyDiscountLast?.p === 2018.7 && tyDiscountLast?.r === 4999, JSON.stringify(tyDiscountLast));
check('Trendyol puanı okundu', s['product:trendyol:757288453']?.rating === 4.4);
const metas = async () => (await panel.locator('.meta').allTextContents()).map((t) => t.trim());
let m = await metas();
check('Puan, değerlendirme ve yorum sayısı görünüyor', m.includes('★ 4,4 · 89 değerlendirme · 48 yorum'), m.join(' | '));
check('JSON-LD 49,99 TL dese de sayfadaki "Ücretsiz Kargo" esas alındı', m.includes('Kargo ücretsiz'), m.join(' | '));
check('Panel: yetersiz veri', (await text('.verdict h3')) === 'Henüz yeterli veri yok', await text('.verdict h3'));

// 3) Listedeki ürün sayfası açılınca kendiliğinden güncellenir: şüpheli indirim
await open(U.tyCampaign);
s = await storage();
const tyCampLast = s['product:trendyol:819066262'].points.at(-1);
check('Listedeki ürün kendiliğinden güncellendi', tyCampLast.p === 868.3 && tyCampLast.r === 914, JSON.stringify(tyCampLast));
check('Panel: şüpheli indirim', (await text('.verdict h3')) === 'Şüpheli indirim', await text('.verdict h3'));
await panel.screenshot({ path: `${OUT}/2-trendyol-supheli.png` });

// 4) İndirimsiz ürün: önerilen ürün kutusundaki "eski fiyat" okunmamalı
await open(U.tyPlain);
await clickAdd();
s = await storage();
const plainLast = s['product:trendyol:746559802']?.points.at(-1);
check('İndirimsiz üründe üstü çizili fiyat yok', plainLast?.p === 350 && plainLast?.r === undefined, JSON.stringify(plainLast));
check('Panelde indirim kutusu yok', (await panel.locator('.verdict').count()) === 0);
check('Kargo bilgisi olmayan sayfada kargo satırı yok', !(await metas()).some((t) => t.startsWith('Kargo')));

// 5) Sayfa yenilenmeden başka ürüne geçiş (renk/boy seçimi gibi)
const plainTab = (await ctx.pages()).find((p) => p.url() === U.tyPlain);
// 5a) Adres değişti ama sayfa içeriği ve canonical henüz eski (yavaş ağ): kaydetmemeli
await plainTab.evaluate((u) => history.pushState({}, '', u), U.tyVariant);
await panel.waitForTimeout(800);
check('Panel yeni ürünü "listende değil" görüyor', (await text('h2')) === 'Bu ürün listende değil', await text('h2'));
await clickAdd();
check('İçerik eskiyken yeni ürüne eski fiyat yazılmadı', !(await productKeys()).includes('product:trendyol:746559900'));
check('Kullanıcıya "sayfayı yenile" denildi', (await text('.error'))?.includes('okunamadı'), await text('.error'));
// 5b) İçerik ve canonical güncellendi: şimdi kaydetmeli
await plainTab.evaluate((u) => {
  document.querySelector('link[rel="canonical"]').href = u;
  document.querySelector('h1').textContent = 'Örnek Macun Büyük Boy';
  document.querySelector('.price-wrapper .discounted').textContent = '599 TL';
}, U.tyVariant);
await clickAdd();
s = await storage();
const variant = s['product:trendyol:746559900'];
check('Geçişten sonra doğru ürün ve fiyat kaydedildi', variant?.name === 'Örnek Macun Büyük Boy' && variant?.points.at(-1).p === 599,
  JSON.stringify(variant && { name: variant.name, p: variant.points.at(-1).p }));
check('Eski ürünün kaydı bozulmadı', s['product:trendyol:746559802'].points.at(-1).p === 350);

// 6) Hepsiburada -p-: listede, kendiliğinden güncellenir, tutarlı
await open(U.hbP);
check('HB: kayıtlarla çelişmiyor', (await text('.verdict h3')) === 'Kayıtlarımızla çelişmiyor', await text('.verdict h3'));
m = await metas();
check('HB: 300 TL eşiği aşıldı, kargo ücretsiz', m.includes('Kargo ücretsiz (300 TL ve üzeri)'), m.join(' | '));
check('HB: değerlendirme sayısı', m.includes('★ 4,6 · 141 değerlendirme'), m.join(' | '));
await panel.screenshot({ path: `${OUT}/3-hepsiburada-tutarli.png` });

// 7) Hepsiburada -pm-: Ekle
await open(U.hbPm);
await clickAdd();
s = await storage();
const pmLast = s['product:hepsiburada:HB00000GW86F']?.points.at(-1);
check('HB -pm- eklendi', pmLast?.p === 440 && pmLast?.r === 520, JSON.stringify(pmLast));

// 7b) Trendyol ürün grubu: puan gruptan, fiyat "Sepette" kutusundan, eşik altında kargo ücretli
await open(U.tyGroup);
await clickAdd();
s = await storage();
const grp = s['product:trendyol:1078166090'];
check('Ürün grubu sayfası eklendi', grp?.points.at(-1).p === 132.1 && grp?.points.at(-1).r === 139.05, JSON.stringify(grp?.points.at(-1)));
m = await metas();
check('Ürün grubunun puanı ve sayıları', m.includes('★ 4,6 · 2.607 değerlendirme · 1.016 yorum'), m.join(' | '));
check('Eşik altında kargo ücretli yazıyor', m.includes('Kargo ücretli: 350 TL ve üzeri siparişte ücretsiz'), m.join(' | '));
await panel.screenshot({ path: `${OUT}/6-kargo-yorum.png` });

// 7c) Amazon
const amazonTab = await open(U.amazon);
check('Amazon ürünü listede değil', (await text('h2')) === 'Bu ürün listende değil', await text('h2'));
await clickAdd();
s = await storage();
const amz = s['product:amazon:B09T9P4MSL'];
check('Amazon eklendi (fiyat ve önceki fiyat)', amz?.points.at(-1).p === 11599 && amz?.points.at(-1).r === 11999, JSON.stringify(amz?.points.at(-1)));
m = await metas();
check('Amazon puan ve değerlendirme', m.includes('★ 4,7 · 1.830 değerlendirme'), m.join(' | '));
check('Amazon "ÜCRETSİZ teslimat" okundu', m.includes('Kargo ücretsiz'), m.join(' | '));
await panel.screenshot({ path: `${OUT}/7-amazon.png` });

// 7d) Amazon: sayfa yenilenmeden başka ürüne geçildi ama sayfadaki ASIN eski -> kaydetmemeli
await amazonTab.evaluate((u) => history.pushState({}, '', u), U.amazonOther);
await panel.waitForTimeout(800);
await clickAdd();
check('Amazon eski sayfa verisi yeni ürüne yazılmadı', !(await productKeys()).includes('product:amazon:B0GWLH8Z7D'));
check('Kullanıcıya "okunamadı" mesajı gösterildi', (await text('.error'))?.includes('okunamadı'), await text('.error'));

// 7e) n11
await open(U.n11);
await clickAdd();
s = await storage();
const n11 = s['product:n11:49869745'];
check('n11 eklendi', n11?.points.at(-1).p === 3999 && n11?.points.at(-1).r === 6299, JSON.stringify(n11?.points.at(-1)));
m = await metas();
check('n11 puan, değerlendirme, yorum', m.includes('★ 5,0 · 5 değerlendirme · 4 yorum'), m.join(' | '));
check('n11: diğer satıcıların kargo yazısı ana ürüne yazılmadı', !m.some((t) => t.startsWith('Kargo')), m.join(' | '));

// 7f) Migros
await open(U.migros);
await clickAdd();
s = await storage();
const mig = s['product:migros:1d95434'];
check('Migros eklendi (normal fiyat geçmişte)', mig?.points.at(-1).p === 399.95 && mig?.points.at(-1).r === undefined, JSON.stringify(mig?.points.at(-1)));
m = await metas();
check('Migros "Money ile" fiyatı ayrı satırda', m.includes('Money ile ₺199,95'), m.join(' | '));
check('Migros\'ta indirim kutusu yok', (await panel.locator('.verdict').count()) === 0);
await panel.screenshot({ path: `${OUT}/8-migros.png` });

// 8) Listem ve karşılaştırma
await panel.getByRole('button', { name: /^Listem/ }).click();
await panel.waitForTimeout(400);
const listCount = await panel.locator('.item').count();
check('Listemde 10 ürün var', listCount === 10, String(listCount));
check('Sekmede sayı doğru', (await text('.tab.active'))?.includes('(10)'), await text('.tab.active'));
await panel.screenshot({ path: `${OUT}/4-listem.png` });
// Klavyeyle seçim: odak kutuda kalmalı (Ö6)
await panel.getByRole('checkbox', { name: 'Örnek ANC Kulaklık karşılaştırmaya ekle' }).focus();
await panel.keyboard.press('Space');
const focusedAfter = await panel.evaluate(() => document.activeElement?.getAttribute('aria-label'));
check('Klavyeyle seçimden sonra odak kayıp değil', focusedAfter === 'Örnek ANC Kulaklık karşılaştırmaya ekle', String(focusedAfter));
await panel.getByRole('checkbox', { name: 'Örnek Airfryer XL karşılaştırmaya ekle' }).check();
await panel.getByRole('checkbox', { name: 'Örnek Kablo Koruyucu Pembe karşılaştırmaya ekle' }).check();
check('3 seçince 4. seçilemiyor', await panel.getByRole('checkbox', { name: 'Örnek Gece Kremi 30 gr karşılaştırmaya ekle' }).isDisabled());
await panel.getByRole('button', { name: 'Karşılaştır (3)' }).click();
await panel.waitForTimeout(400);
const bestRaw = await panel.locator('td.best').allTextContents();
check('En iyi hücreler ekran okuyucuya da söyleniyor', bestRaw.length > 0 && bestRaw.every((t) => t.endsWith(' (en iyi)')), bestRaw.join(' | '));
const bestCells = bestRaw.map((t) => t.replace(' (en iyi)', ''));
check('En ucuz, en yüksek puan, en çok değerlendirme işaretli',
  bestCells.includes('₺132,10') && bestCells.includes('4,6') && bestCells.includes('2.607'), bestCells.join(' | '));
check('Kargo satırı: ücretsiz olanlar işaretli', bestCells.filter((t) => t === 'Ücretsiz').length === 2, bestCells.join(' | '));
const rowText = async (label) => (await panel.locator('tbody tr', { has: panel.locator('th', { hasText: label }) }).first().textContent())?.trim();
check('Kargo satırında eşik yazıyor', (await rowText('Kargo'))?.includes('350 TL üzeri ücretsiz'), await rowText('Kargo'));
await panel.screenshot({ path: `${OUT}/5-karsilastirma.png` });

// 9) Listeden çıkarma
await activate(U.tyDiscount);
await panel.getByRole('button', { name: 'Bu sayfa' }).click();
await panel.getByRole('button', { name: 'Listeden çıkar' }).click();
check('Silmeden önce panel içinde soruyor', (await text('.confirm-text'))?.includes('silinsin mi'), await text('.confirm-text'));
check('Soru sorulurken henüz silinmedi', (await productKeys()).includes('product:trendyol:757288453'));
await panel.getByRole('button', { name: 'Evet, sil' }).click();
await panel.waitForTimeout(500);
check('Listeden çıkarılan ürünün kaydı silindi', !(await productKeys()).includes('product:trendyol:757288453'));

// 10) Ürün olmayan sayfa
await open(U.hbList);
check('Liste sayfasında ürün beklenir', (await text('h2')) === 'Ürün sayfası bekleniyor', await text('h2'));

// 11) Eklenti siteye kendi isteğini göndermedi mi? Başka bir adrese istek gitti mi?
const opened = new Set(Object.values(U));
const extra = requested.filter((u) => !opened.has(u));
check('Siteye ek istek yok', extra.length === 0, extra.join(', '));
check('Başka hiçbir adrese istek yok', unexpected.length === 0, unexpected.slice(0, 3).join(', '));

// 11b) K1: eski bir sürümden kalmış, para birimi bozuk ("TL") bir kayıt paneli çökertmemeli
await sw.evaluate(() => chrome.storage.local.set({
  'product:trendyol:999': { site: 'trendyol', id: '999', name: 'Bozuk Kayıt', url: 'https://www.trendyol.com/x-p-999',
    currency: 'TL', addedAt: Date.now(), points: [{ t: Date.now(), p: 100 }] },
}));
await panel.getByRole('button', { name: /^Listem/ }).click();
await panel.waitForTimeout(500);
const brokenRow = await panel.locator('.item', { hasText: 'Bozuk Kayıt' }).textContent().catch(() => null);
check('Para birimi bozuk kayıt paneli çökertmedi', brokenRow?.includes('100 TL'), brokenRow ?? '(satır yok)');

// 12) Tüm verileri sil ve durdur
await panel.getByRole('button', { name: /^Listem/ }).click();
await panel.getByRole('button', { name: 'Tüm verileri sil ve durdur' }).click();
await panel.getByRole('button', { name: 'Evet, sil' }).click();
await panel.waitForTimeout(600);
check('Tüm veriler silindi', Object.keys(await storage()).length === 0);
check('Onay ekranına dönüldü', await panel.getByRole('button', { name: 'Anladım, başlat' }).isVisible());

await ctx.close();
fs.rmSync(userDataDir, { recursive: true, force: true });
console.log(failures ? `\n${failures} kontrol KALDI` : '\nTüm kontroller geçti');
process.exit(failures ? 1 : 0);
