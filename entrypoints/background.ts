// Arka plan betiği: eklenti simgesine tıklanınca yan paneli açar.
export default defineBackground(() => {
  browser.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error('Yan panel ayarlanamadı:', error));
});
