# Dealsense

Trendyol ve Hepsiburada için fiyat geçmişi, "indirim gerçek mi?" kontrolü ve karşılaştırma sepeti sunan Chrome eklentisi.

- Sayfalar kendiliğinden taranmaz. Kullanıcı yan panelde "Ekle ve takip et" dediğinde ürün kaydedilir.
- Listeye eklenen ürünlerin sayfası tekrar açıldığında fiyat güncellenir.
- Veriler sadece kullanıcının cihazında (`chrome.storage.local`) saklanır, hiçbir sunucuya gönderilmez.

## Kurulum

```bash
npm install
```

## Geliştirme

```bash
npm run dev      # Chrome'u eklenti yüklü açar
npm test         # birim testleri
npm run compile  # tip kontrolü
npm run build    # .output/chrome-mv3 klasörüne derler
```

## Chrome'a elle yükleme

1. `npm run build`
2. Chrome'da `chrome://extensions` adresini aç, "Geliştirici modu"nu aç.
3. "Paketlenmemiş öğe yükle" ile `.output/chrome-mv3` klasörünü seç.

## Yapı

- `entrypoints/product.content.ts`: "Ekle" isteğinde ve listedeki ürünlerde sayfadaki fiyatı okur
- `entrypoints/sidepanel/`: Bu sayfa, Listem ve karşılaştırma tablosu
- `lib/product.ts`: site seçicileri ve fiyat okuma (site tasarımı değişirse `SELECTORS` güncellenir)
- `lib/discount.ts`: "indirim gerçek mi?" kuralı (son 10 gün)
- `lib/`: fiyat okuma, kayıt ve grafik fonksiyonları
- `tests/`: birim testleri

## Uçtan uca test (Playwright)

Gerçek sitelere istek göndermez; Trendyol ve Hepsiburada sayfalarıyla aynı yapıdaki örnek sayfaları kullanır.

```bash
npx playwright install chromium   # ilk seferde bir kez
npm run e2e                       # ekran görüntüleri e2e/screenshots klasörüne yazılır
```
