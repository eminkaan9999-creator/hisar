#!/usr/bin/env node
// Yayın öncesi denetim: main'e göndermeden önce çalıştırın; geçmezse göndermeyin (CLAUDE.md "Sürüm çıkarmak").
//
//   node sinama/yayin-oncesi.mjs           → derleme, betik ve sözleşme denetimi, site boyutu, beş uçtan uca örnek (≈2 dk)
//   node sinama/yayin-oncesi.mjs --tum     → ayrıca sinama/akis/ altındaki bütün akış sınamaları (≈25 dk)
//   node sinama/yayin-oncesi.mjs --boyut   → yalnız site boyutu (büyük veri, ör. harita eklemeden önce ve sonra)
//
// Site boyutu: GitHub Pages deponun bütün dosyalarını yayınlar; site en çok 1 GB olabilir (aylık trafik ≈100 GB).
// İzlenen ve yeni eklenecek (yok sayılmayan) dosyaların gerçek bayt toplamı ölçülür: 900 MB'de uyarır, 950 MB'yi aşınca durdurur.
// Çıkış kodu: 0 geçti · 1 bir denetim geçmedi.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const INTIKAL = path.join(BURASI, '..');
const arg = process.argv.slice(2);
const TUM = arg.includes('--tum'),
  YALNIZ_BOYUT = arg.includes('--boyut');
const UYARI_MB = 900,
  SINIR_MB = 950;
const AKIS_SURE_MS = 20 * 60 * 1000; // bir akış dosyası (ör. çekirdek: 6 saatlik hızlandırılmış intikal dahil) en çok bu kadar sürer

const sonuc = [];
const kaydet = (ad, gecti, ayrinti = '') => {
  sonuc.push({ ad, gecti, ayrinti });
  console.log((gecti ? '✓ ' : '✗ ') + ad + (ayrinti ? ' · ' + ayrinti : ''));
};

// Bir komutu çalıştırır; çıktısı ekrana akar
function kos(ad, komut, argumanlar, { zamanAsimi = 10 * 60 * 1000 } = {}) {
  const bas = Date.now();
  console.log('\n▶ ' + ad + ': ' + [komut, ...argumanlar].join(' '));
  const r = spawnSync(komut, argumanlar, { cwd: INTIKAL, stdio: 'inherit', timeout: zamanAsimi });
  const sn = ((Date.now() - bas) / 1000).toFixed(0) + ' sn';
  kaydet(ad, r.status === 0, r.error ? r.error.message : r.status === 0 ? sn : 'çıkış kodu ' + r.status + ' · ' + sn);
}

// Deponun yayınlanacak dosyalarının bayt toplamı (git ls-files: izlenen + yok sayılmayan yeni dosyalar)
function siteBoyutu() {
  const kok = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: INTIKAL, encoding: 'utf8' }).stdout.trim();
  const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: kok,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024
  });
  if (r.status !== 0) throw new Error('git ls-files çalışmadı: ' + r.stderr);
  let toplam = 0,
    sayi = 0;
  const klasor = new Map();
  for (const f of r.stdout.split('\0')) {
    if (!f) continue;
    let b = 0;
    try {
      b = fs.lstatSync(path.join(kok, f)).size;
    } catch (_) {
      continue; // silinmiş ama henüz işlenmemiş dosya
    }
    toplam += b;
    sayi++;
    const ust = f.split('/').slice(0, f.startsWith('intikal/') ? 2 : 1).join('/');
    klasor.set(ust, (klasor.get(ust) || 0) + b);
  }
  return { toplam, sayi, klasor };
}

function boyutDenetle() {
  console.log('\n▶ site boyutu (GitHub Pages sınırı 1 GB)');
  const { toplam, sayi, klasor } = siteBoyutu();
  const mb = b => (b / 1e6).toFixed(0) + ' MB';
  [...klasor.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .forEach(([k, b]) => console.log('   ' + mb(b).padStart(8) + '  ' + k));
  const ozet = mb(toplam) + ' (' + sayi + ' dosya)';
  if (toplam > SINIR_MB * 1e6) kaydet('site boyutu', false, ozet + ' > ' + SINIR_MB + ' MB: GitHub Pages siteyi sunmayabilir; büyük veriyi küçültün ya da başka yere taşıyın');
  else kaydet('site boyutu', true, ozet + (toplam > UYARI_MB * 1e6 ? ' · UYARI: ' + UYARI_MB + " MB'yi aştı, 1 GB sınırına yaklaşıldı" : ''));
}

if (YALNIZ_BOYUT) boyutDenetle();
else {
  kos('derleme denetimi (index.html kaynakla aynı)', process.execPath, ['derle.mjs', '--denetle']);
  kos('betik denetimi', process.execPath, ['sinama/denet.mjs']);
  kos('sözleşme denetimi', process.execPath, ['sinama/sozlesme.mjs']);
  boyutDenetle();
  kos('uçtan uca örnekler', process.execPath, ['sinama/ornek.sinama.mjs']);
  if (TUM) {
    const akis = fs
      .readdirSync(path.join(BURASI, 'akis'))
      .filter(f => f.endsWith('.mjs') && !/yardimci/.test(f))
      .sort();
    for (const f of akis) kos('akış: ' + f.replace(/\.mjs$/, ''), process.execPath, ['sinama/akis/' + f], { zamanAsimi: AKIS_SURE_MS });
  }
}

const kalan = sonuc.filter(x => !x.gecti);
console.log('\n' + (kalan.length ? '✗ YAYINLAMAYIN: ' + kalan.map(x => x.ad).join(', ') + ' geçmedi' : '✓ yayın öncesi denetim geçti') + ' (' + sonuc.length + ' denetim)');
process.exit(kalan.length ? 1 : 0);
