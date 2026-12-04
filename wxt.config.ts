import { defineConfig } from 'wxt';

// Eklentinin ayarları. WXT bu dosyadan manifest.json üretir.
export default defineConfig({
  manifest: {
    // Ad ve açıklama dile göre public/_locales klasöründen gelir.
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // En az izin: kayıt için storage, grafik için sidePanel.
    permissions: ['storage', 'sidePanel'],
    // Yan panelin açık sekmenin adresini görebilmesi için gerekli. Sadece Trendyol.
    host_permissions: ['https://www.trendyol.com/*'],
    action: {
      default_title: '__MSG_actionTitle__',
    },
  },
});
