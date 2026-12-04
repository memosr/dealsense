import { defineConfig } from 'wxt';

// Eklentinin ayarları. WXT bu dosyadan manifest.json üretir.
export default defineConfig({
  // Vite'ın modulepreload yardımcısı paketin içine bir fetch() koyuyor. Eklentinin hiçbir ağ isteği
  // yapmadığını inceleyenler için kafa karıştırmasın diye kapatıyoruz.
  vite: () => ({ build: { modulePreload: { polyfill: false } } }),
  manifest: {
    // Ad ve açıklama dile göre public/_locales klasöründen gelir.
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // En az izin: kayıt için storage, grafik için sidePanel.
    permissions: ['storage', 'sidePanel'],
    // Yan panelin açık sekmenin adresini görebilmesi için gerekli. Sadece desteklenen siteler.
    host_permissions: ['https://www.trendyol.com/*', 'https://www.hepsiburada.com/*', 'https://www.amazon.com.tr/*', 'https://www.n11.com/*', 'https://www.migros.com.tr/*'],
    action: {
      default_title: '__MSG_actionTitle__',
      // Simgeler scripts/make-icons.py ile üretilir.
      default_icon: { 16: 'icon/16.png', 32: 'icon/32.png', 48: 'icon/48.png', 128: 'icon/128.png' },
    },
  },
});
