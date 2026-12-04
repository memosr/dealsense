# Fiyat Asistanı

Trendyol ürün sayfalarında fiyat geçmişini gösteren Chrome eklentisi.
Veriler sadece kullanıcının cihazında (`chrome.storage.local`) saklanır, hiçbir sunucuya gönderilmez.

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

- `entrypoints/trendyol.content.ts`: ürün sayfasındaki fiyatı okur ve kaydeder
- `entrypoints/sidepanel/`: fiyat geçmişi grafiği
- `lib/`: fiyat okuma, kayıt ve grafik fonksiyonları
- `tests/`: birim testleri
