# Dealsense

Trendyol, Hepsiburada, Amazon Türkiye, n11 ve Migros Sanal Market için fiyat geçmişi, "indirim gerçek mi?" kontrolü ve karşılaştırma sepeti sunan Chrome eklentisi.

| Site | Fiyat | Önceki fiyat | Puan / sayı | Kargo |
|---|---|---|---|---|
| Trendyol | JSON-LD, yoksa fiyat kutusu | Var | Var (ürün grubu dahil) | Sayfadaki ifade |
| Hepsiburada | JSON-LD | Var | Var | Sayfadaki ifade |
| Amazon | Fiyat kutusu (JSON-LD yok) | "Önceki Fiyat" | Sayfadan | "ÜCRETSİZ teslimat" |
| n11 | JSON-LD | Var | Var | Okunmaz (ana ürün için güvenilir ifade yok) |
| Migros | Fiyat kutusu | Yok ("Money ile" fiyatı ayrı gösterilir) | Yok | Okunmaz (sepete bağlı) |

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
- `lib/store.ts`: kayıt işlemleri (arka plan betiğinde tek sırada çalışır)
- `entrypoints/background.ts`: yan paneli açar, kayıtları sıraya koyar
- `lib/`: fiyat okuma, kayıt ve grafik fonksiyonları
- `tests/`: birim testleri

## Uçtan uca test (Playwright)

Gerçek sitelere istek göndermez; desteklenen 5 sitenin canlı sayfalarında gözlenen yapıdaki örnek sayfaları kullanır. Beklenmeyen her ağ isteği testi başarısız sayar.

```bash
npx playwright install chromium   # ilk seferde bir kez
npm run e2e                       # ekran görüntüleri e2e/screenshots klasörüne yazılır
```
