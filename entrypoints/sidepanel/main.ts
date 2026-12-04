// Yan panel: açık sekmedeki Trendyol ürününün fiyat geçmişini gösterir.
import { trendyolProductId } from '@/lib/product';
import { CONSENT_KEY, getHistory, hasConsent, historyKey, setConsent } from '@/lib/history';
import { priceChartSvg, priceStats } from '@/lib/chart';

const app = document.querySelector<HTMLElement>('#app')!;

const fmtDate = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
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
    el('h1', undefined, 'Fiyat Asistanı'),
    el(
      'p',
      undefined,
      'Bu eklenti, açtığın Trendyol ürün sayfalarındaki fiyatı okur ve fiyat geçmişini çıkarmak için sadece bu cihazda saklar.',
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

async function render() {
  if (!(await hasConsent())) {
    currentKey = null;
    renderConsent();
    return;
  }

  const url = await activeTabUrl();
  const id = url ? trendyolProductId(url) : null;
  if (!id) {
    currentKey = null;
    renderMessage('Ürün sayfası bekleniyor', 'Fiyat geçmişini görmek için bir Trendyol ürün sayfası aç.');
    return;
  }

  currentKey = historyKey('trendyol', id);
  const history = await getHistory('trendyol', id);
  const stats = history ? priceStats(history.points) : null;
  if (!history || !stats) {
    renderMessage(
      'Henüz kayıt yok',
      'Bu ürünün fiyatı sayfa yüklendiğinde kaydedilecek. Kayıt görünmüyorsa sayfayı yenile.',
    );
    return;
  }

  const box = el('section', 'card');
  box.append(el('h2', 'name', history.name || 'Ürün'));

  const price = el('p', 'price', money(stats.current, history.currency));
  box.append(price);

  const grid = el('dl', 'stats');
  const addStat = (label: string, value: string) => grid.append(el('dt', undefined, label), el('dd', undefined, value));
  addStat('En düşük', money(stats.min, history.currency));
  addStat('En yüksek', money(stats.max, history.currency));
  addStat('Kayıt sayısı', String(stats.count));
  addStat('İlk kayıt', fmtDate.format(stats.since));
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
