// Arka plan betiği:
// - Eklenti simgesine tıklanınca yan paneli açar.
// - Tüm kayıt işlemlerini tek bir sırada çalıştırır (aynı anda yazılan kayıtlar birbirini ezmesin).
import { CLEAR_MESSAGE, REMOVE_MESSAGE, SAVE_MESSAGE } from '@/lib/messages';
import type { SaveRequest, SaveResult } from '@/lib/messages';
import { applyClear, applyRemove, applySave, createQueue } from '@/lib/store';

export default defineBackground(() => {
  browser.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error('Yan panel ayarlanamadı:', error));

  const enqueue = createQueue();

  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    // Sadece kendi eklentimizin parçalarından gelen mesajlar kabul edilir.
    if (sender.id !== browser.runtime.id) return;
    const msg = message as { type?: string; key?: string };

    if (msg?.type === SAVE_MESSAGE) {
      const { snapshot, mode } = message as SaveRequest;
      enqueue(() => applySave(snapshot, mode))
        .then(sendResponse)
        .catch(() => sendResponse({ ok: false, reason: 'error' } satisfies SaveResult));
      return true;
    }
    if (msg?.type === REMOVE_MESSAGE && typeof msg.key === 'string') {
      const key = msg.key;
      enqueue(() => applyRemove(key))
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }
    if (msg?.type === CLEAR_MESSAGE) {
      enqueue(() => applyClear())
        .then(() => sendResponse({ ok: true }))
        .catch(() => sendResponse({ ok: false }));
      return true;
    }
    return undefined;
  });
});
