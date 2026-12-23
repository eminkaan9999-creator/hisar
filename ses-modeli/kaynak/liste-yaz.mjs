// Paketin listesini yazar: <ses-modeli>/liste.json ve uygulamanın 161-ses-paket.js'i (paketle.mjs ile hazir-ek.mjs kullanır)
import fs from 'node:fs';
import path from 'node:path';

export function listeYaz(klasor, uygulama, L) {
  fs.writeFileSync(path.join(klasor, 'liste.json'), JSON.stringify(L, null, 1) + '\n');
  if (!uygulama) return;
  const dosya = L.dosya.map(x => "    ['" + x[0] + "', " + x[1] + ", '" + x[2] + "']").join(',\n'),
    hazir = Object.entries(L.hazir)
      .map(([k, x]) => k + ': ' + (Array.isArray(x) ? '[' + x.join(', ') + ']' : x))
      .join(', '),
    ic = Object.entries(L.ic)
      .map(([k, x]) => "    '" + k + "': [" + x[0] + ', [' + x[1].join(', ') + ']]')
      .join(',\n');
  fs.writeFileSync(
    uygulama,
    `// ===== Uygulamanın sesi · inecek dosyalar (ÜRETİLİR: ses-modeli/kaynak/paketle.mjs, hazir-ek.mjs; elle düzenlemeyin) =====
// Ses modeli: Pocket TTS Türkçe (WiteTech / Kyutai, CC-BY-4.0). dosya: [adres (SES_TABAN'a göre), boy, sha256]; ic: açılmış dosya → [boy, parçaları];
// hazir: sık geçen sözlerin ses dosyaları (dosya'daki sırası; sonradan eklenenler varsa dizi).
// Sınama kendi küçük paketini window.__sesPaket ile verir.
const SES_PAKET = window.__sesPaket || {
  surum: '${L.surum}',
  boy: ${L.boy},
  dosya: [
${dosya}
  ],
  hazir: { ${hazir} },
  ic: {
${ic}
  }
};
`
  );
}
