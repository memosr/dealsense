# Chrome Web Store kayıt metinleri

Bu dosya Developer Dashboard'daki alanlara kopyalanacak metinleri içerir.

## Store listing

- **Ad:** Dealsense (manifest'ten gelir)
- **Kısa açıklama (132 karakter, manifest'ten gelir):**
  - TR: Trendyol, Hepsiburada, Amazon, n11 ve Migros'ta eklediğin ürünlerin fiyat geçmişi ve şüpheli indirim uyarısı. Veriler cihazda kalır.
  - EN: Price history and suspicious-discount alerts for items you add on Trendyol, Hepsiburada, Amazon, n11 and Migros. Data stays local.
- **Kategori:** Shopping
- **Dil:** Türkçe (varsayılan liste), English (ek)

### Ayrıntılı açıklama (TR)

```
Dealsense, takip etmek istediğin ürünlerin fiyatını senin yerine not alır.

Nasıl çalışır?
1. Desteklenen bir sitede ürün sayfasını aç.
2. Araç çubuğundaki Dealsense simgesine tıkla, yan panelde "Ekle ve takip et" de.
3. Bu ürünün sayfasını sonra her açtığında fiyat kendiliğinden kaydedilir.

Neler sunar?
• Fiyat geçmişi grafiği, gördüğümüz en düşük ve en yüksek fiyat
• İndirim kontrolü: sayfadaki "eski fiyat", indirimden önceki 10 günde kaydettiğimiz en düşük fiyatla karşılaştırılır. Kayıtlarla çelişen indirimler "şüpheli" olarak işaretlenir.
• Listem ve karşılaştırma: en fazla 3 ürünü fiyat, puan, değerlendirme sayısı ve kargo durumuna göre yan yana gör.
• Migros'ta Money ile fiyatı ayrıca gösterir.

Desteklenen siteler: Trendyol, Hepsiburada, Amazon.com.tr, n11, Migros Sanal Market.

Gizlilik
• Hiçbir veri cihazından çıkmaz. Sunucumuz, hesabımız ya da analitik aracımız yoktur.
• Yalnızca senin eklediğin ürünlerin sayfası okunur. Arka planda tarama veya toplu veri çekme yapılmaz.
• Tüm verileri panelden tek tıkla silebilirsin.

Önemli not
İndirim kontrolü yalnızca eklentinin kendi kayıtlarına dayanır ve hukuki bir değerlendirme değildir. "Şüpheli" sonucu, kayıtlarımızın sayfadaki iddiayla çeliştiğini gösterir.

Dealsense bağımsız bir eklentidir. Trendyol, Hepsiburada, Amazon, n11 veya Migros ile bağlantılı değildir ve bu şirketler tarafından onaylanmamıştır. Marka adları yalnızca desteklenen siteleri belirtmek için kullanılır.
```

### Detailed description (EN)

```
Dealsense keeps a price log for the products you choose to track.

How it works
1. Open a product page on a supported site.
2. Click the Dealsense icon and choose "Ekle ve takip et" (Add and track) in the side panel.
3. Each time you open that product page again, the current price is saved automatically.

Features
• Price history chart with the lowest and highest price we have seen
• Discount check: the "was" price on the page is compared with the lowest price we recorded in the 10 days before the discount. Claims that contradict our records are marked "suspicious".
• List and compare: view up to 3 products side by side by price, rating, rating count and shipping.
• Shows the Money member price on Migros separately.

Supported sites: Trendyol, Hepsiburada, Amazon.com.tr, n11, Migros Sanal Market.

Privacy
• No data leaves your device. There is no server, account or analytics.
• Only the pages of products you added are read. No background crawling or bulk data collection.
• Delete all data from the panel with one click.

Note
The discount check relies only on the extension's own records and is not legal advice.

Dealsense is an independent extension. It is not affiliated with, endorsed by or sponsored by Trendyol, Hepsiburada, Amazon, n11 or Migros. Brand names are used only to identify the supported sites.
```

## Privacy practices sekmesi

### Single purpose

```
Dealsense records the price of products the user explicitly adds on supported Turkish shopping sites, and shows the price history, a discount check and a side-by-side comparison in the side panel. All data is stored locally.
```

### Permission justification

**storage**
```
Saves the products the user added and their price points in chrome.storage.local so the price history can be shown. Data never leaves the device.
```

**sidePanel**
```
The price history, discount check and comparison are shown in the browser side panel, which opens when the user clicks the toolbar icon.
```

**Host permissions** (trendyol.com, hepsiburada.com, amazon.com.tr, n11.com, migros.com.tr)
```
Needed to read the product name, price, rating and shipping text from the product page the user is viewing on these five sites, and to know which product the open tab shows. No other sites are accessed. The extension makes no network requests of its own.
```

### Remote code

```
No, I am not using remote code.
```

### Data usage

İşaretlenecek kutular (ihtiyatlı beyan):
- [x] **Web history** (takip edilen ürünlerin sayfa adresleri)
- [x] **Website content** (ürün adı, fiyat, puan, kargo metni)

Diğer tüm kategoriler işaretsiz bırakılır.

Üç onay kutusu işaretlenir:
- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

### Privacy policy URL

```
https://memosr.github.io/dealsense/privacy/
```

Kaynak: `docs/privacy/index.html` (GitHub Pages, main dalı, /docs klasörü)

### Destek e-postası

```
mehmet.sr35@gmail.com
```

## Kontrol listesi

- [ ] Geliştirici hesabı (tek seferlik 5 USD)
- [ ] `npm run zip` ile paket
- [ ] 128x128 mağaza simgesi
- [ ] En az 1 ekran görüntüsü (1280x800)
- [ ] Küçük tanıtım görseli (440x280)
- [x] Gizlilik politikası URL'si (repo açılıp Pages açılınca çalışır)
- [x] Destek e-postası
