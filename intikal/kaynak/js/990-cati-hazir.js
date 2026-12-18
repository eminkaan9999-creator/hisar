// ---- Ana betiğin sonu ----
// Betik buraya dek hatasız çalıştı: açılış bekçisi (000-acilis.html) susar; "Yükleniyor" kutusu açıksa kalkar (R4-15).
// Bu dosya her zaman en sonda kalmalı: ortasında hata veren bir betik buraya ulaşamaz ve bekçi onarma yolunu gösterir.
window.__hazir = 1;
window.__hazirT = Date.now();
if (typeof window.__bekciKapat === 'function') window.__bekciKapat();
