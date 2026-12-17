// ===== Rota dışı uyarısı (askeri araç takibi) =====
const SAP = {};
const sapEsik = () => {
  const v = store.get('it_sapEsik');
  return v == null ? 2000 : +v;
};
const rolAd = r => (r === 'a' ? 'Araç' : 'Konvoy');
function kendiPlaka() {
  if (aracRol() || (typeof AR !== 'undefined' && AR.w != null && store.get('it_arac'))) {
    const a = store.get('it_arac');
    return (a && a.plaka) || 'Araç';
  }
  const n = N();
  return ((/Plaka(?:sı)?:\s*(.+)/.exec(n.kk || '') || [])[1] || 'Konvoy otobüsü').trim();
}
async function sapmaKontrol(ll, sp) {
  const esik = sapEsik();
  if (!esik || !ll || !ROUTE || !ROUTE.G || !hesapVar()) return;
  const plaka = kendiPlaka(),
    s_ = SAP[plaka] || (SAP[plaka] = { dis: false, t0: 0 });
  let r;
  try {
    r = project(ll);
  } catch (_) {
    return;
  }
  const now = Date.now();
  if (yolMola() || (sp != null && sp < 1.5)) {
    if (!s_.dis) s_.t0 = 0;
    return;
  }
  if (r.off > esik) {
    if (!s_.t0) s_.t0 = now;
    if (!s_.dis && now - s_.t0 >= 150000) {
      s_.dis = true;
      let yer = '';
      try {
        const q = await fetch(
          'https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1]
        );
        const j = await q.json(),
          a = j.address || {};
        yer = [a.town || a.county || a.village, a.province || a.state].filter(Boolean).join(', ');
      } catch (_) {}
      const txt =
        '⚠️ ROTA DIŞI: ' +
        plaka +
        ' saat ' +
        hm(now) +
        ' itibarıyla güzergahtan ' +
        kmYaz(r.off) +
        ' uzakta' +
        (yer ? ' (' + yer + ')' : '') +
        '. Konum: https://maps.google.com/?q=' +
        ll[0].toFixed(5) +
        ',' +
        ll[1].toFixed(5);
      soyle('Dikkat, rota dışına çıkıldı');
      toast('Rota dışı uyarısı gönderildi');
      msjGonder(txt, '');
    }
  } else if (r.off < esik * 0.6) {
    if (s_.dis) {
      s_.dis = false;
      msjGonder('✅ ' + plaka + ' saat ' + hm(now) + ' itibarıyla güzergaha geri döndü.', '');
      soyle('Güzergaha geri dönüldü');
    }
    s_.t0 = 0;
  }
}

function adKontrol(ham) {
  const ad = String(ham || '')
    .trim()
    .replace(/\s+/g, ' ');
  const k = ad.split(' ').filter(Boolean);
  if (k.length < 2) return { ok: false, neden: 'Adınızı ve soyadınızı yazın. Örnek: Tnk.Yzb. Ahmet YILMAZ' };
  if (/(.)\1\1\1/i.test(ad.replace(/\s/g, ''))) return { ok: false, neden: 'Ad geçersiz görünüyor (aynı harf tekrarı).' };
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/.test(ad)) return { ok: false, neden: 'Lütfen gerçek adınızı ve soyadınızı yazın.' };
  const yasak = [
    'test',
    'deneme',
    'admin',
    'asd',
    'asdf',
    'asdasd',
    'qwe',
    'qwerty',
    'xxx',
    'abc',
    'yok',
    'bilinmiyor',
    'misafir',
    'anonim',
    'kullanici',
    'kullanıcı',
    'isimsiz',
    'adsiz',
    'adsız',
    'sik',
    'sikik',
    'amk',
    'aq',
    'orospu',
    'piç',
    'pic',
    'göt',
    'got',
    'yarrak',
    'yarak',
    'oç',
    'salak',
    'aptal',
    'gerizekalı',
    'şerefsiz',
    'ibne',
    'kahpe',
    'fuck',
    'shit',
    'lol',
    'bok'
  ];
  if (k.some(w => yasak.includes(w.toLocaleLowerCase('tr').replace(/[.,]/g, ''))))
    return { ok: false, neden: 'Lütfen gerçek adınızı ve soyadınızı yazın.' };
  return { ok: true, ad };
}
