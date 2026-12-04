import { defineConfig } from 'wxt';

// Eklentinin ayarları. WXT bu dosyadan manifest.json üretir.
export default defineConfig({
  manifest: {
    name: 'Fiyat Asistanı',
    description:
      'Baktığın Trendyol ürünlerinin fiyat geçmişini gösterir. Veriler sadece senin cihazında saklanır.',
    // En az izin: kayıt için storage, grafik için sidePanel.
    permissions: ['storage', 'sidePanel'],
    action: {
      default_title: 'Fiyat geçmişini aç',
    },
  },
});
