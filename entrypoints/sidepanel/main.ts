// Yan panel: "Bu sayfa" (açık ürün), "Listem" (Karşılaştırma Sepeti) ve karşılaştırma tablosu.
import { MEMBER_PRICE_LABEL, SITE_LABEL, detectProduct } from '@/lib/product';
import type { ProductRef } from '@/lib/product';
import { CONSENT_KEY, getHistory, hasConsent, historyKey, isProductKey, listHistories, setConsent } from '@/lib/history';
import type { ProductHistory } from '@/lib/history';
import { priceChartSvg, priceStats } from '@/lib/chart';
import { LOOKBACK_DAYS, evaluateDiscount } from '@/lib/discount';
import { MAX_COMPARE, STATUS_LABEL, buildComparison } from '@/lib/compare';
import { ADD_MESSAGE, CLEAR_MESSAGE, FAILURE_TEXT, REMOVE_MESSAGE } from '@/lib/messages';
import type { AddRequest, SaveResult } from '@/lib/messages';
import { formatCount, formatRating, ratingLine, shippingLine, shippingShort } from '@/lib/labels';

const app = document.querySelector<HTMLElement>('#app')!;

const fmtDateTime = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const fmtDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });
const fmtNumber = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });

/** Para birimiyle yazar. Kayıtlı para birimi bozuksa paneli çökertmek yerine sayıyı yanına yazar. */
function money(value: number, currency = 'TRY'): string {
  try {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(value);
  } catch {
    return `${fmtNumber.format(value)} ${currency}`;
  }
}

type View = 'page' | 'list' | 'compare';
let view: View = 'page';
let notice: string | null = null;
/** Onay bekleyen silme işlemi: "remove:<anahtar>" ya da "clear". */
let confirming: string | null = null;
const selected = new Set<string>();

/** Küçük yardımcı: metni her zaman textContent ile yazar (sayfadan gelen veriye karşı güvenli). */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Yeniden çizimden sonra klavye odağını geri verebilmek için her düğmeye bir anahtar verilir. */
function button(text: string, className: string, focusKey: string, onClick: () => void | Promise<void>) {
  const b = el('button', className, text);
  b.type = 'button';
  b.dataset.focus = focusKey;
  b.addEventListener('click', () => void onClick());
  return b;
}

function statusLine(text: string, className = 'error') {
  const p = el('p', className, text);
  p.setAttribute('role', 'status');
  p.setAttribute('aria-live', 'polite');
  return p;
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

async function send<T>(message: unknown): Promise<T | undefined> {
  try {
    return (await browser.runtime.sendMessage(message)) as T;
  } catch {
    return undefined;
  }
}

/** İki adımlı silme düğmesi: önce sorar, ikinci tıklamada siler (tarayıcı iletişim kutusu kullanılmaz). */
function confirmButtons(id: string, label: string, question: string, onConfirm: () => Promise<void>) {
  const wrap = el('div', 'confirm');
  if (confirming !== id) {
    wrap.append(
      button(label, 'secondary', `ask:${id}`, () => {
        confirming = id;
        render();
      }),
    );
    return wrap;
  }
  wrap.append(
    statusLine(question, 'confirm-text'),
    button('Evet, sil', 'danger', `yes:${id}`, async () => {
      confirming = null;
      await onConfirm();
      render();
    }),
    button('Vazgeç', 'secondary', `no:${id}`, () => {
      confirming = null;
      render();
    }),
  );
  return wrap;
}

// ---------- Görünümler ----------

function header(count: number) {
  const nav = el('nav', 'tabs');
  nav.setAttribute('aria-label', 'Görünüm');
  const tab = (label: string, target: View) => {
    const active = view === target || (target === 'list' && view === 'compare');
    const b = button(label, active ? 'tab active' : 'tab', `tab:${target}`, () => {
      view = target;
      notice = null;
      confirming = null;
      render();
    });
    if (active) b.setAttribute('aria-current', 'page');
    return b;
  };
  nav.append(tab('Bu sayfa', 'page'), tab(`Listem (${count})`, 'list'));
  return nav;
}

function consentView() {
  const box = el('section', 'card');
  const list = el('ul', 'consent-list');
  for (const item of [
    'ürün adı ve adresi',
    'fiyat ve sitenin gösterdiği üstü çizili fiyat',
    'puan, değerlendirme ve yorum sayısı',
    'sayfada yazan kargo bilgisi',
    'Migros\'ta "Money ile" fiyatı',
    'bu bilgileri okuduğumuz tarih ve saat',
  ]) {
    list.append(el('li', undefined, item));
  }
  box.append(
    el('h1', undefined, 'Dealsense'),
    el(
      'p',
      undefined,
      'Trendyol, Hepsiburada, Amazon, n11 ya da Migros\'ta bir ürünü "Ekle" ile listene eklediğinde, o ürün için şunları sadece bu cihazda saklarız:',
    ),
    list,
    el(
      'p',
      undefined,
      'Eklediğin ürünlerin sayfasını sonra tekrar açtığında bu bilgileri güncelleriz. Eklemediğin ürünlerden hiçbir şey kaydetmeyiz.',
    ),
    el(
      'p',
      undefined,
      'Hiçbir veri bize ya da başka bir sunucuya gönderilmez. Listem\'deki "Tüm verileri sil" ile istediğin zaman hepsini silebilirsin; eklentiyi kaldırınca da silinir.',
    ),
    button('Anladım, başlat', 'primary', 'consent', async () => {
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
  let result: SaveResult | undefined;
  try {
    const request: AddRequest = { type: ADD_MESSAGE, expected: product };
    result = (await browser.tabs.sendMessage(tab.id, request)) as SaveResult;
  } catch {
    result = undefined; // Sayfada içerik betiği yok (ör. eklenti yüklenmeden önce açılmış sekme).
  }
  notice = result?.ok ? null : FAILURE_TEXT[result?.ok === false ? result.reason : 'unreadable'];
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
      button('Ekle ve takip et', 'primary', 'add', () => addCurrentProduct(product)),
    );
    if (notice) box.append(statusLine(notice));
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
    confirmButtons(`remove:${key}`, 'Listeden çıkar', 'Bu ürün ve tüm fiyat kayıtları silinsin mi?', async () => {
      await send({ type: REMOVE_MESSAGE, key });
      selected.delete(key);
    }),
  );
  return box;
}

function clearAllButtons() {
  return confirmButtons(
    'clear',
    'Tüm verileri sil ve durdur',
    'Listendeki tüm ürünler ve kayıtlar silinecek, Dealsense duracak. Emin misin?',
    async () => {
      await send({ type: CLEAR_MESSAGE });
      selected.clear();
      view = 'page';
      notice = null;
    },
  );
}

async function listView(): Promise<HTMLElement> {
  const items = await listHistories();
  for (const key of [...selected]) if (!items.some((i) => i.key === key)) selected.delete(key);

  if (items.length === 0) {
    const empty = message('Listen boş', 'Bir ürün sayfasında "Ekle ve takip et" düğmesine basınca burada görünür.');
    empty.append(clearAllButtons());
    return empty;
  }

  const box = el('section', 'card');
  box.append(el('p', 'muted small', `Karşılaştırmak için en fazla ${MAX_COMPARE} ürün seç.`));

  const checks: HTMLInputElement[] = [];
  const compareButton = button('', 'primary', 'compare', () => {
    view = 'compare';
    render();
  });
  // Seçim değişince listeyi baştan çizmeden sadece düğmeleri güncelle (klavye odağı kaybolmasın).
  const syncSelection = () => {
    compareButton.textContent = `Karşılaştır (${selected.size})`;
    compareButton.disabled = selected.size < 2;
    for (const c of checks) c.disabled = !c.checked && selected.size >= MAX_COMPARE;
  };

  const list = el('ul', 'items');
  for (const { key, history } of items) {
    const stats = priceStats(history.points);
    const status = evaluateDiscount(history.points).status;

    const li = el('li', 'item');
    const check = el('input');
    check.type = 'checkbox';
    check.checked = selected.has(key);
    check.dataset.focus = `check:${key}`;
    check.setAttribute('aria-label', `${history.name} karşılaştırmaya ekle`);
    check.addEventListener('change', () => {
      if (check.checked) selected.add(key);
      else selected.delete(key);
      syncSelection();
    });
    checks.push(check);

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
  syncSelection();
  box.append(list, compareButton, el('hr'), clearAllButtons());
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
  box.append(
    button('‹ Listeye dön', 'link', 'back', () => {
      view = 'list';
      render();
    }),
  );

  const table = el('table', 'compare');
  const colgroup = el('colgroup');
  colgroup.append(el('col', 'label-col'));
  for (let i = 0; i < columns.length; i++) colgroup.append(el('col'));
  table.append(colgroup);
  const headRow = el('tr');
  headRow.append(el('th'));
  for (const c of columns) {
    const th = el('th');
    th.scope = 'col';
    th.append(productLink(c.history, 'compare-name'), el('div', 'muted small', SITE_LABEL[c.history.site]));
    headRow.append(th);
  }
  table.append(el('thead'));
  table.tHead!.append(headRow);

  const body = el('tbody');
  const row = (label: string, cell: (c: (typeof columns)[number]) => string, best: string[] = []) => {
    const tr = el('tr');
    const th = el('th', undefined, label);
    th.scope = 'row';
    tr.append(th);
    for (const c of columns) {
      const isBest = best.includes(c.key);
      const td = el('td', isBest ? 'best' : undefined, cell(c));
      // Sadece renge dayanmasın: ekran okuyucu için gizli metin.
      if (isBest) td.append(el('span', 'sr-only', ' (en iyi)'));
      tr.append(td);
    }
    body.append(tr);
  };
  row('Güncel fiyat', (c) => (c.current !== null ? money(c.current, c.history.currency) : '-'), cheapest);
  row('İndirim durumu', (c) => STATUS_LABEL[c.status]);
  row('Kargo', (c) => shippingShort(c.history.shipping, c.current), freeShipping);
  row('Puan', (c) => (c.rating !== null ? formatRating(c.rating) : '-'), bestRated);
  row('Değerlen­dirme', (c) => formatCount(c.ratingCount), mostRated);
  row('Yorum', (c) => formatCount(c.reviewCount));
  row('Kayıt sayısı', (c) => String(c.history.points.length));
  row('Son görülme', (c) => (c.lastSeen !== null ? fmtDate.format(c.lastSeen) : '-'));
  table.append(body);

  const wrap = el('div', 'table-wrap');
  wrap.append(table);
  box.append(wrap, el('p', 'muted small', 'Yeşil hücre: o satırdaki en iyi değer. Fiyatlar senin baktığın son güne aittir.'));
  return box;
}

function errorView() {
  const box = el('section', 'card');
  box.append(
    el('h2', undefined, 'Panel gösterilemedi'),
    el('p', 'muted', 'Kayıtlardan biri okunamadı. Tekrar deneyebilir ya da tüm verileri silip baştan başlayabilirsin.'),
    button('Tekrar dene', 'primary', 'retry', () => {
      view = 'page';
      render();
    }),
    clearAllButtons(),
  );
  return box;
}

// ---------- Çizim ----------

let rendering = Promise.resolve();

function render() {
  rendering = rendering.then(draw, draw);
}

async function draw() {
  const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.focus;
  try {
    if (!(await hasConsent())) {
      app.replaceChildren(consentView());
    } else {
      const count = (await listHistories()).length;
      const content = view === 'page' ? await pageView() : view === 'list' ? await listView() : await compareView();
      app.replaceChildren(header(count), content);
    }
  } catch (error) {
    console.error('Dealsense paneli çizilemedi:', error);
    app.replaceChildren(errorView());
  }
  // Yeniden çizimden önce odakta olan eleman hâlâ varsa odağı ona geri ver.
  if (focusKey) {
    const target = Array.from(app.querySelectorAll<HTMLElement>('[data-focus]')).find((n) => n.dataset.focus === focusKey);
    target?.focus();
  }
}

// Sekme değişince, sayfa yüklenince veya kayıt güncellenince paneli yenile.
browser.tabs.onActivated.addListener(() => {
  notice = null;
  confirming = null;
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
  // Seçim yaparken arka planda bir kayıt değişirse listeyi yeniden çizmek odağı bozmaz (odak geri verilir).
  if (keys.includes(CONSENT_KEY) || keys.some(isProductKey)) render();
});

render();
