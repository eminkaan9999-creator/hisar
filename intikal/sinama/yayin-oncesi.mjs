#!/usr/bin/env node
// Yayın öncesi denetim: main'e göndermeden önce çalıştırın; geçmezse göndermeyin (CLAUDE.md "Sürüm çıkarmak").
//
//   node sinama/yayin-oncesi.mjs           → derleme, betik, sözleşme denetimi, tarayıcısız sınamalar, site boyutu, beş uçtan uca örnek (≈2 dk)
//   node sinama/yayin-oncesi.mjs --tum     → ayrıca sinama/akis/ altındaki bütün akış sınamaları (≈25 dk)
//   node sinama/yayin-oncesi.mjs --boyut   → yalnız site boyutu (büyük veri, ör. harita eklemeden önce ve sonra)
//
// Site boyutu: GitHub Pages deponun bütün dosyalarını yayınlar; site en çok 1 GB olabilir (aylık trafik ≈100 GB).
// İzlenen ve yeni eklenecek (yok sayılmayan) dosyaların gerçek bayt toplamı ölçülür ve yayındaki main ile (origin/main; önce
// git fetch) karşılaştırılır: 900 MB'de uyarır; 950 MB'yi aşan sitede siteyi büyüten sürüm (> 1 MB) durdurulur. Site zaten
// 950 MB'nin üstündeyse siteyi büyütmeyen sürüm geçer, ama sonda açık uyarı yazılır: ilk iş veriyi küçültmektir.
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
  SINIR_MB = 950,
  PAY_MB = 1; // sınırın üstündeki sitede bir sürümün siteyi en çok bu kadar büyütmesine göz yumulur (derlenmiş sayfa vb.)
const AKIS_SURE_MS = 20 * 60 * 1000; // bir akış dosyası (ör. çekirdek: 6 saatlik hızlandırılmış intikal dahil) en çok bu kadar sürer

const sonuc = [],
  uyarilar = [];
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
const gitKok = () => spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: INTIKAL, encoding: 'utf8' }).stdout.trim();
function siteBoyutu() {
  const kok = gitKok();
  const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: kok,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024
  });
  if (r.status !== 0) throw new Error('git ls-files çalışmadı: ' + r.stderr);
  let toplam = 0,
    sayi = 0;
  const klasor = new Map(),
    goruldu = new Set(); // birleştirme çakışmasında aynı dosya dizinde birkaç kez (aşama 1-3) listelenir
  for (const f of r.stdout.split('\0')) {
    if (!f || goruldu.has(f)) continue;
    goruldu.add(f);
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

// Yayındaki main'in (origin/main) izlenen dosyalarının bayt toplamı; origin/main yoksa null
function anaBoyutu() {
  const r = spawnSync('git', ['ls-tree', '-r', '-l', '-z', 'origin/main'], { cwd: gitKok(), encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  if (r.status !== 0) return null;
  let toplam = 0;
  for (const s of r.stdout.split('\0')) {
    const m = /^\d+ blob \w+ +(\d+)\t/.exec(s);
    if (m) toplam += +m[1];
  }
  return toplam;
}

function boyutDenetle() {
  console.log('\n▶ site boyutu (GitHub Pages sınırı 1 GB)');
  const { toplam, sayi, klasor } = siteBoyutu();
  const mb = b => (b / 1e6).toFixed(0) + ' MB';
  [...klasor.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .forEach(([k, b]) => console.log('   ' + mb(b).padStart(8) + '  ' + k));
  const ana = anaBoyutu(),
    artis = ana == null ? null : toplam - ana,
    artisYazi = artis == null ? 'yayındaki main okunamadı' : 'yayındakine göre ' + (artis >= 0 ? '+' : '') + (artis / 1e6).toFixed(1) + ' MB',
    ozet = mb(toplam) + ' (' + sayi + ' dosya; ' + artisYazi + ')';
  if (toplam <= SINIR_MB * 1e6) {
    if (toplam > UYARI_MB * 1e6) uyarilar.push('site ' + mb(toplam) + ": 1 GB sınırına yaklaşıldı; büyük veri eklemeden önce küçültün");
    kaydet('site boyutu', true, ozet);
  } else if (artis != null && artis <= PAY_MB * 1e6) {
    uyarilar.push(
      'site ' + mb(toplam) + ' > ' + SINIR_MB + ' MB (yayındaki main de bu boyutta; bu sürüm büyütmüyor). Yeni veri eklemeyin; ' +
        'GitHub Pages 1 GB\'ı aşan siteyi sunmayabilir: ilk iş büyük veriyi küçültmek ya da başka yere taşımak'
    );
    kaydet('site boyutu', true, ozet + ' · UYARI: ' + SINIR_MB + " MB'nin üstünde (aşağıya bakın)");
  } else
    kaydet('site boyutu', false, ozet + ' > ' + SINIR_MB + ' MB ve bu sürüm siteyi büyütüyor: GitHub Pages siteyi sunmayabilir; büyük veriyi küçültün ya da başka yere taşıyın');
}

/* Telefonlar yenisini yalnız sürüm numarası büyüyünce indirir (js/730): yayındaki main ile aynı numarayı taşıyan değişmiş sayfa
   hiçbir telefona gitmez. Site kapalıyken main'e 264 numarasıyla birkaç kez gönderildi; site açılınca o 264 telefonlara gider. */
function surumDenetle() {
  const ana = yol => {
    const r = spawnSync('git', ['show', 'origin/main:intikal/' + yol], { cwd: gitKok(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return r.status === 0 ? r.stdout : null;
  };
  const bu = yol => fs.readFileSync(path.join(INTIKAL, yol), 'utf8'),
    aS = ana('version.json'),
    aP = ana('index.html');
  if (aS == null || aP == null) return; // origin/main yok
  const v0 = +JSON.parse(aS).v,
    v1 = +JSON.parse(bu('version.json')).v,
    ayni = aP === bu('index.html');
  kaydet(
    'sürüm numarası',
    v1 > v0 || (v1 === v0 && ayni),
    'main ' +
      v0 +
      ', bu ' +
      v1 +
      (v1 > v0 || ayni ? '' : ": sayfa değişmiş ama numara büyümemiş, telefonlar yenisini almaz; kaynak/surum.json'da v'yi artırın")
  );
}

if (YALNIZ_BOYUT) boyutDenetle();
else {
  kos('derleme denetimi (index.html kaynakla aynı)', process.execPath, ['derle.mjs', '--denetle']);
  surumDenetle();
  kos('betik denetimi', process.execPath, ['sinama/denet.mjs']);
  kos('sözleşme denetimi', process.execPath, ['sinama/sozlesme.mjs']);
  kos('söyleniş sınaması', process.execPath, ['sinama/soylenis.mjs']);
  kos('söz sınaması', process.execPath, ['sinama/sozler.mjs']);
  kos('hız doğrulama sınaması', process.execPath, ['sinama/hiz.mjs']);
  kos('yol verisi sınaması', process.execPath, ['sinama/yol-verisi.mjs']);
  kos('yol ağı sınaması', process.execPath, ['sinama/yol-agi.mjs']);
  kos('yol tarifi sınaması', process.execPath, ['sinama/yol-tarifi.mjs']);
  kos('sürüş sınaması', process.execPath, ['sinama/surus.mjs']);
  // uygulamanın kendi sesi: dosyaların işlemesi yazılmamışsa ses hiç inmez, hep telefonun sesi okur (162 SES_TABAN)
  const taban = (/const SES_TABAN = '([^']+)'/.exec(fs.readFileSync(path.join(INTIKAL, 'kaynak/js/162-ses-depo.js'), 'utf8')) || [])[1];
  kaydet('ses dosyalarının adresi', /\/[0-9a-f]{40}\/ses-modeli\/$/.test(taban || ''), taban || 'SES_TABAN bulunamadı');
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
if (uyarilar.length) console.log('\n⚠ UYARI:\n' + uyarilar.map(x => '   · ' + x).join('\n'));
console.log('\n' + (kalan.length ? '✗ YAYINLAMAYIN: ' + kalan.map(x => x.ad).join(', ') + ' geçmedi' : '✓ yayın öncesi denetim geçti') + ' (' + sonuc.length + ' denetim)');
process.exit(kalan.length ? 1 : 0);
