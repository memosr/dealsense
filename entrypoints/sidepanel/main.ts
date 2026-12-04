// Yan panel: "Bu sayfa" (açık ürün), "Listem" (Karşılaştırma Sepeti) ve karşılaştırma tablosu.
import { MEMBER_PRICE_LABEL, SITE_LABEL, detectProduct } from '@/lib/product';
import type { ProductRef } from '@/lib/product';
import {
  CONSENT_KEY,
  getHistory,
  hasConsent,
  historyKey,
  isProductKey,
  listHistories,
  removeHistory,
  setConsent,
} from '@/lib/history';
import type { ProductHistory } from '@/lib/history';
import { priceChartSvg, priceStats } from '@/lib/chart';
import { LOOKBACK_DAYS, evaluateDiscount } from '@/lib/discount';
import { MAX_COMPARE, STATUS_LABEL, buildComparison } from '@/lib/compare';
import { ADD_MESSAGE } from '@/lib/messages';
import { formatCount, formatRating, ratingLine, shippingLine, shippingShort } from '@/lib/labels';
import type { AddResponse } from '@/lib/messages';

const app = document.querySelector<HTMLElement>('#app')!;

const fmtDateTime = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const fmtDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });
const money = (value: number, currency = 'TRY') =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(value);

type View = 'page' | 'list' | 'compare';
let view: View = 'page';
let notice: string | null = null;
const selected = new Set<string>();

/** Küçük yardımcı: metni her zaman textContent ile yazar (sayfadan gelen veriye karşı güvenli). */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text: string, className: string, onClick: () => void | Promise<void>) {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', () => void onClick());
  return b;
}

/** Ürün bağlantısı: sadece desteklenen sitelerin ürün adreslerine izin verilir. */
function productLink(history: ProductHistory, className = 'name') {
  const name = history.name || 'Ürün';
  if (!detectProduct(history.url)) return el('span', className, name);
  const a = el('a', className, name);
  a.href = history.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

async function activeTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// ---------- Görünümler ----------

function header(count: number) {
  const nav = el('nav', 'tabs');
  const tab = (label: string, target: View) => {
    const b = button(label, view === target || (target === 'list' && view === 'compare') ? 'tab active' : 'tab', () => {
      view = target;
      notice = null;
      render();
    });
    return b;
  };
  nav.append(tab('Bu sayfa', 'page'), tab(`Listem (${count})`, 'list'));
  return nav;
}

function consentView() {
  const box = el('section', 'card');
  box.append(
    el('h1', undefined, 'Dealsense'),
    el(
      'p',
      undefined,
      'Trendyol, Hepsiburada, Amazon, n11 ya da Migros\'ta bir ürünü "Ekle" ile listene eklediğinde, o ürünün fiyatını sadece bu cihazda saklarız. ' +
        'Eklediğin ürünlerin sayfasını sonra tekrar açtığında yeni fiyatı da kaydederiz.',
    ),
    el('p', undefined, 'Eklemediğin sayfalara dokunmayız. Hiçbir veri bize ya da başka bir sunucuya gönderilmez. Eklentiyi kaldırınca kayıtlar silinir.'),
    button('Anladım, başlat', 'primary', async () => {
      await setConsent(true);
      render();
    }),
  );
  return box;
}

function message(title: string, text: string) {
  const box = el('section', 'card');
  box.append(el('h2', undefined, title), el('p', 'muted', text));
  return box;
}

/** "İndirim gerçek mi?" kutusu. Sitenin üstü çizili fiyatı yoksa hiçbir şey göstermez. */
function discountBox(history: ProductHistory): HTMLElement | null {
  const v = evaluateDiscount(history.points);
  if (v.status === 'no-claim' || v.claimed === undefined) return null;

  const c = history.currency;
  const box = el('section', `verdict verdict-${v.status}`);
  const claimed = money(v.claimed, c);

  if (v.status === 'suspicious' && v.lowestBefore) {
    box.append(
      el('h3', undefined, 'Şüpheli indirim'),
      el(
        'p',
        undefined,
        `Site önceki fiyatı ${claimed} gösteriyor. Ama bu ürünü indirimden önceki ${LOOKBACK_DAYS} gün içinde, ` +
          `${fmtDate.format(v.lowestBefore.t)} tarihinde ${money(v.lowestBefore.p, c)} olarak gördük.`,
      ),
    );
  } else if (v.status === 'consistent' && v.lowestBefore) {
    box.append(
      el('h3', undefined, 'Kayıtlarımızla çelişmiyor'),
      el(
        'p',
        undefined,
        `İndirimden önceki ${LOOKBACK_DAYS} günde gördüğümüz en düşük fiyat ${money(v.lowestBefore.p, c)}. ` +
          `Site önceki fiyatı ${claimed} gösteriyor.`,
      ),
      el('p', 'muted small', 'Sadece senin bu ürüne baktığın günleri biliyoruz.'),
    );
  } else {
    box.append(
      el('h3', undefined, 'Henüz yeterli veri yok'),
      el(
        'p',
        undefined,
        `Site önceki fiyatı ${claimed} gösteriyor. Bunu kontrol etmek için indirimden önceki ${LOOKBACK_DAYS} günün kaydı gerekiyor.`,
      ),
    );
  }
  return box;
}

async function addCurrentProduct(product: ProductRef) {
  const tab = await activeTab();
  if (tab?.id === undefined) return;
  let response: AddResponse | undefined;
  try {
    response = (await browser.tabs.sendMessage(tab.id, { type: ADD_MESSAGE })) as AddResponse;
  } catch {
    response = undefined; // Sayfada içerik betiği yok (ör. eklenti yüklenmeden önce açılmış sekme).
  }
  if (response?.ok) {
    notice = null;
  } else {
    notice = 'Ürün bilgisi okunamadı. Sayfayı yenileyip tekrar dene.';
  }
  render();
}

async function pageView(): Promise<HTMLElement> {
  const tab = await activeTab();
  const product = tab?.url ? detectProduct(tab.url) : null;
  if (!product) {
    return message('Ürün sayfası bekleniyor', 'Trendyol, Hepsiburada, Amazon, n11 ya da Migros\'ta bir ürün sayfası aç.');
  }
  const history = await getHistory(product.site, product.id);
  const stats = history ? priceStats(history.points) : null;

  if (!history || !stats) {
    const box = el('section', 'card');
    box.append(
      el('p', 'site muted small', SITE_LABEL[product.site]),
      el('h2', undefined, 'Bu ürün listende değil'),
      el('p', 'muted', 'Eklersen fiyatını kaydeder, sayfasını her açtığında güncelleriz.'),
      button('Ekle ve takip et', 'primary', () => addCurrentProduct(product)),
    );
    if (notice) box.append(el('p', 'error', notice));
    return box;
  }

  const box = el('section', 'card');
  box.append(el('p', 'site muted small', SITE_LABEL[history.site]), productLink(history));
  box.append(el('p', 'price', money(stats.current, history.currency)));
  const memberLabel = MEMBER_PRICE_LABEL[history.site];
  if (memberLabel && history.memberPrice !== undefined) {
    box.append(el('p', 'meta member', `${memberLabel} ${money(history.memberPrice, history.currency)}`));
  }
  const ratingText = ratingLine(history.rating, history.ratingCount, history.reviewCount);
  if (ratingText) box.append(el('p', 'meta', ratingText));
  const shipText = shippingLine(history.shipping, stats.current);
  if (shipText) box.append(el('p', `meta ${shipText.startsWith('Kargo ücretsiz') ? 'ship-free' : ''}`, shipText));

  const verdict = discountBox(history);
  if (verdict) box.append(verdict);

  const grid = el('dl', 'stats');
  const addStat = (label: string, value: string) => grid.append(el('dt', undefined, label), el('dd', undefined, value));
  addStat('En düşük', money(stats.min, history.currency));
  addStat('En yüksek', money(stats.max, history.currency));
  addStat('Kayıt sayısı', String(stats.count));
  addStat('İlk kayıt', fmtDateTime.format(stats.since));
  box.append(grid);

  const chart = el('div', 'chart');
  // SVG sadece sayılardan üretiliyor; sayfadan metin içermiyor.
  chart.innerHTML = priceChartSvg(history.points, { now: Date.now() });
  box.append(chart);

  if (stats.count < 2) {
    box.append(el('p', 'muted', 'Bu ürünün sayfasını sonraki günlerde açtıkça grafik dolacak.'));
  }

  const key = historyKey(history.site, history.id);
  box.append(
    button('Listeden çıkar', 'secondary', async () => {
      if (!confirm('Bu ürün ve tüm fiyat kayıtları silinsin mi?')) return;
      await removeHistory(key);
      selected.delete(key);
      render();
    }),
  );
  return box;
}

async function listView(): Promise<HTMLElement> {
  const items = await listHistories();
  for (const key of [...selected]) if (!items.some((i) => i.key === key)) selected.delete(key);

  if (items.length === 0) {
    return message('Listen boş', 'Bir ürün sayfasında "Ekle ve takip et" düğmesine basınca burada görünür.');
  }

  const box = el('section', 'card');
  box.append(el('p', 'muted small', `Karşılaştırmak için en fazla ${MAX_COMPARE} ürün seç.`));

  const list = el('ul', 'items');
  for (const { key, history } of items) {
    const stats = priceStats(history.points);
    const status = evaluateDiscount(history.points).status;

    const li = el('li', 'item');
    const check = el('input');
    check.type = 'checkbox';
    check.checked = selected.has(key);
    check.disabled = !check.checked && selected.size >= MAX_COMPARE;
    check.setAttribute('aria-label', `${history.name} karşılaştırmaya ekle`);
    check.addEventListener('change', () => {
      if (check.checked) selected.add(key);
      else selected.delete(key);
      render();
    });

    const info = el('div', 'item-info');
    info.append(productLink(history, 'item-name'));
    const meta = el('p', 'muted small', SITE_LABEL[history.site]);
    if (history.rating !== undefined) meta.append(` · ★ ${formatRating(history.rating)}`);
    if (stats && shippingShort(history.shipping, stats.current) === 'Ücretsiz') {
      meta.append(' · ', el('span', 'badge badge-ship', 'Kargo ücretsiz'));
    }
    if (status === 'suspicious' || status === 'consistent') {
      meta.append(' · ', el('span', `badge badge-${status}`, STATUS_LABEL[status]));
    }
    info.append(meta);

    li.append(check, info, el('span', 'item-price', stats ? money(stats.current, history.currency) : '-'));
    list.append(li);
  }
  box.append(list);

  const compareButton = button(`Karşılaştır (${selected.size})`, 'primary', () => {
    view = 'compare';
    render();
  });
  compareButton.disabled = selected.size < 2;
  box.append(compareButton);
  return box;
}

async function compareView(): Promise<HTMLElement> {
  const items = (await listHistories()).filter((i) => selected.has(i.key));
  if (items.length < 2) {
    view = 'list';
    return listView();
  }

  const { columns, cheapest, bestRated, mostRated, freeShipping } = buildComparison(items);
  const box = el('section', 'card');
  box.append(button('‹ Listeye dön', 'link', () => {
    view = 'list';
    render();
  }));

  const table = el('table', 'compare');
  const colgroup = el('colgroup');
  colgroup.append(el('col', 'label-col'));
  for (let i = 0; i < columns.length; i++) colgroup.append(el('col'));
  table.append(colgroup);
  const headRow = el('tr');
  headRow.append(el('th'));
  for (const c of columns) {
    const th = el('th');
    th.append(productLink(c.history, 'compare-name'), el('div', 'muted small', SITE_LABEL[c.history.site]));
    headRow.append(th);
  }
  table.append(el('thead'));
  table.tHead!.append(headRow);

  const body = el('tbody');
  const row = (label: string, cell: (c: (typeof columns)[number]) => string, best: string[] = []) => {
    const tr = el('tr');
    tr.append(el('th', undefined, label));
    for (const c of columns) tr.append(el('td', best.includes(c.key) ? 'best' : undefined, cell(c)));
    body.append(tr);
  };
  row('Güncel fiyat', (c) => (c.current !== null ? money(c.current, c.history.currency) : '-'), cheapest);
  row('İndirim durumu', (c) => STATUS_LABEL[c.status]);
  row('Kargo', (c) => shippingShort(c.history.shipping, c.current), freeShipping);
  row('Puan', (c) => (c.rating !== null ? formatRating(c.rating) : '-'), bestRated);
  row('Değerlen\u00addirme', (c) => formatCount(c.ratingCount), mostRated);
  row('Yorum', (c) => formatCount(c.reviewCount));
  row('Kayıt sayısı', (c) => String(c.history.points.length));
  row('Son görülme', (c) => (c.lastSeen !== null ? fmtDate.format(c.lastSeen) : '-'));
  table.append(body);

  const wrap = el('div', 'table-wrap');
  wrap.append(table);
  box.append(wrap, el('p', 'muted small', 'Yeşil hücre: o satırdaki en iyi değer. Fiyatlar senin baktığın son güne aittir.'));
  return box;
}

// ---------- Çizim ----------

let rendering = Promise.resolve();

function render() {
  rendering = rendering.then(draw, draw);
}

async function draw() {
  if (!(await hasConsent())) {
    app.replaceChildren(consentView());
    return;
  }
  const count = (await listHistories()).length;
  const content = view === 'page' ? await pageView() : view === 'list' ? await listView() : await compareView();
  app.replaceChildren(header(count), content);
}

// Sekme değişince, sayfa yüklenince veya kayıt güncellenince paneli yenile.
browser.tabs.onActivated.addListener(() => {
  notice = null;
  if (view === 'page') render();
});
browser.tabs.onUpdated.addListener((_tabId, info, tab) => {
  if (tab.active && (info.url || info.status === 'complete') && view === 'page') {
    notice = null;
    render();
  }
});
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const keys = Object.keys(changes);
  if (keys.includes(CONSENT_KEY) || keys.some(isProductKey)) render();
});

render();
