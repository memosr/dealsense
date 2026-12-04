// Yan panel: açık sekmedeki ürünün fiyat geçmişini ve indirim kontrolünü gösterir.
import { SITE_LABEL, detectProduct } from '@/lib/product';
import { CONSENT_KEY, getHistory, hasConsent, historyKey, setConsent } from '@/lib/history';
import type { ProductHistory } from '@/lib/history';
import { priceChartSvg, priceStats } from '@/lib/chart';
import { LOOKBACK_DAYS, evaluateDiscount } from '@/lib/discount';

const app = document.querySelector<HTMLElement>('#app')!;

const fmtDateTime = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const fmtDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' });
const money = (value: number, currency: string) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency }).format(value);

/** Küçük yardımcı: metni her zaman textContent ile yazar (sayfadan gelen veriye karşı güvenli). */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

let currentKey: string | null = null;

async function activeTabUrl(): Promise<string | undefined> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab?.url;
}

function renderConsent() {
  const box = el('section', 'card');
  box.append(
    el('h1', undefined, 'Dealsense'),
    el(
      'p',
      undefined,
      'Bu eklenti, açtığın Trendyol ve Hepsiburada ürün sayfalarındaki fiyatı okur ve fiyat geçmişini çıkarmak için sadece bu cihazda saklar.',
    ),
    el('p', undefined, 'Hiçbir veri bize ya da başka bir sunucuya gönderilmez. Eklentiyi kaldırınca kayıtlar silinir.'),
  );
  const button = el('button', 'primary', 'Anladım, başlat');
  button.addEventListener('click', async () => {
    await setConsent(true);
    render();
  });
  box.append(button);
  app.replaceChildren(box);
}

function renderMessage(title: string, text: string) {
  const box = el('section', 'card');
  box.append(el('h2', undefined, title), el('p', 'muted', text));
  app.replaceChildren(box);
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

async function render() {
  if (!(await hasConsent())) {
    currentKey = null;
    renderConsent();
    return;
  }

  const url = await activeTabUrl();
  const product = url ? detectProduct(url) : null;
  if (!product) {
    currentKey = null;
    renderMessage('Ürün sayfası bekleniyor', 'Fiyat geçmişini görmek için bir Trendyol ya da Hepsiburada ürün sayfası aç.');
    return;
  }

  currentKey = historyKey(product.site, product.id);
  const history = await getHistory(product.site, product.id);
  const stats = history ? priceStats(history.points) : null;
  if (!history || !stats) {
    renderMessage(
      'Henüz kayıt yok',
      'Bu ürünün fiyatı sayfa yüklendiğinde kaydedilecek. Kayıt görünmüyorsa sayfayı yenile.',
    );
    return;
  }

  const box = el('section', 'card');
  box.append(el('p', 'site muted small', SITE_LABEL[history.site]), el('h2', 'name', history.name || 'Ürün'));
  box.append(el('p', 'price', money(stats.current, history.currency)));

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
    box.append(el('p', 'muted', 'Fiyat değiştikçe ya da sonraki günlerde ürüne baktıkça grafik dolacak.'));
  }

  app.replaceChildren(box);
}

// Sekme değişince, sayfa yüklenince veya kayıt güncellenince paneli yenile.
browser.tabs.onActivated.addListener(() => render());
browser.tabs.onUpdated.addListener((_tabId, info, tab) => {
  if (tab.active && (info.url || info.status === 'complete')) render();
});
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (CONSENT_KEY in changes || (currentKey && currentKey in changes)) render();
});

render();
