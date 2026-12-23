// ===== Yol notu: yol kaydından (285) bilgi notu; kendi telefonda "Başka olay" kutuları, komutanın telefonunda izlenen kişinin notu =====
// Bu telefonda sürmekte olan ya da 12 saat içinde biten güzergâhlı intikal var mı (yoksa not "Başka olay"la açılabilir)
function notIntikalVar() {
  try {
    if (!PTS || PTS.length < 2) return false;
    if (watchId != null || konvoyCanli() || konakUykusu()) return true;
    let son = 0;
    (EV || []).forEach(e => {
      if (e && /^(gec|var|mx|mb)$/.test(e.t)) son = Math.max(son, +e.ts || 0, +e.bit || 0);
    });
    return !!son && Date.now() - son < 12 * 3600e3;
  } catch (_) {
    return true; // emin olunamazsa bugünkü davranış (intikal notu)
  }
}
// Not penceresi doğrudan "Başka olay"la mı açılsın: güzergâh yoksa ya da intikal yokken telefon hareket etmişse (yol kaydı)
function notOlayIlk() {
  try {
    if (!PTS || PTS.length < 2) return true;
    if (notIntikalVar()) return false;
    const K = ykGuncel();
    return !!(K && K.h);
  } catch (_) {
    return false;
  }
}
// Satırdaki kısa özeti (ykOzet biçimi) metin için açar; geçersizse null
function ykAc(o) {
  try {
    if (!o || o.v !== 1 || !Array.isArray(o.b) || !Array.isArray(o.s)) return null;
    const ll = (a, i) => [+a[i], +a[i + 1]],
      ad = x => String(x || '').slice(0, 40),
      Y = {
        b: { t: +o.b[0], ll: ll(o.b, 1), ad: ad(o.b[3]), r: o.b[4] ? 1 : 0 },
        h: +o.h || 0,
        d: (Array.isArray(o.d) ? o.d : [])
          .filter(Array.isArray)
          .slice(-5)
          .map(e => ({ t: +e[0], s: +e[1] || 0, ll: ll(e, 2), ad: ad(e[4]), r: e[5] ? 1 : 0 })),
        dn: +o.dn || 0,
        g: (Array.isArray(o.g) ? o.g : []).slice(-6).map(ad),
        m: +o.m || 0,
        s: { t: +o.s[0], ll: ll(o.s, 1), ad: ad(o.s[3]), sp: +o.s[4] || 0, yol: ad(o.s[5]) }
      };
    const iyi = e => isFinite(e.t) && e.t > 0 && isFinite(e.ll[0]) && isFinite(e.ll[1]);
    return iyi(Y.b) && iyi(Y.s) && Y.d.every(iyi) ? Y : null;
  } catch (_) {
    return null;
  }
}
// Özeti olmayan satırdan (eski sürüm ya da kayıt yok) yalnız son konum
function ykSonKonum(o) {
  if (!o || !Array.isArray(o.ll) || !isFinite(o.ll[0]) || !isFinite(o.ll[1])) return null;
  const t = +o.t || Date.now(),
    ll = [+o.ll[0], +o.ll[1]];
  return { b: { t, ll, ad: '', r: 0 }, h: 0, d: [], dn: 0, g: [], m: 0, s: { t, ll, ad: '', sp: o.sp > 0.7 ? +o.sp : 0, yol: '' } };
}
// Konumun MGRS yazımı (10 m)
function ykMgrs(ll) {
  return mgrsDen(ll[0], ll[1], 4) || (+ll[0]).toFixed(5) + ', ' + (+ll[1]).toFixed(5);
}
// Kayıtta adı olmayan yer şimdi yeniden aranır (harita o bölgeyi sonradan yüklemiş olabilir); bulunamazsa MGRS yazılır
function ykAdTamamla(e) {
  if (e.ad && !e.r) return e;
  const a = ykAdBul(e.ll);
  return a.ad && (!e.ad || !a.r) ? Object.assign({}, e, { ad: a.ad, r: a.r }) : e;
}
// Yer ifadesi: "Kocapınar mevkiinde", "Çevre Yolu üzerinde" ya da "36S VK 1234 5678 koordinatlı noktada" (den: -den hâli)
function ykYerIfade(e, den) {
  if (e.ad && !e.r) return e.ad + (den ? ' mevkiinden' : ' mevkiinde');
  if (e.ad) return e.ad + (den ? ' üzerinden' : ' üzerinde');
  return ykMgrs(e.ll) + (den ? ' koordinatlı noktadan' : ' koordinatlı noktada');
}
/* İki an arasındaki süre: "35 dakika", "1 saat 20 dakika". Notta yazılan saatlerin farkıdır (saniyeler atılır): "08.12’de …
   17 dakika sonra saat 08.29’da" okununca hesap tutar. */
function ykSure(t0, t1) {
  const d = Math.max(1, Math.floor(t1 / 60000) - Math.floor(t0 / 60000));
  return d < 60 ? d + ' dakika' : Math.floor(d / 60) + ' saat' + (d % 60 ? ' ' + (d % 60) + ' dakika' : '');
}
// Yol: "450 metre", "4,2 km", "12 km"
function ykKm(m) {
  if (m < 1000) return Math.round(m / 10) * 10 + ' metre';
  return m < 10000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m / 1000) + ' km';
}
// "A", "A ve B", "A, B ve C"
function ykListe(L) {
  return L.length > 1 ? L.slice(0, -1).join(', ') + ' ve ' + L[L.length - 1] : L[0] || '';
}
/* Yol özetinden (ykAc biçimi) bilgi notunun kutuları: { olay, yer, maddeler }. kim: izleyen telefonda kişinin ya da aracın adı (olaya
   eklenir). Kendi telefonda da özet satıra giden biçimden kurulur: iki telefonda aynı metin çıkar. */
function ykNotKutulari(Y, kim) {
  const b = ykAdTamamla(Y.b),
    d = Y.d.map(ykAdTamamla),
    sAd = Y.s.ad || ykYerlesim(Y.s.ll, 8),
    sYol = Y.s.yol || String(gpsYolAdi(Y.s.ll) || '').slice(0, 40),
    s = { ll: Y.s.ll, ad: sAd || sYol, r: sAd ? 0 : sYol ? 1 : 0 },
    bAd = b.r ? '' : b.ad,
    aktif = d.length && !d[d.length - 1].s,
    M = [];
  let olay;
  if (!Y.h) olay = 'Konum Bildirimi';
  else if (bAd && sAd && bAd !== sAd) olay = bAd + ' – ' + sAd + ' İntikali';
  else if (bAd && sAd) olay = bAd + ' Bölgesinde İntikal';
  else if (bAd) olay = bAd + ' Çıkışlı İntikal';
  else if (sAd) olay = sAd + ' İntikali';
  else olay = 'İntikal Bilgisi';
  if (kim) olay += ' (' + kim + ')';
  const yerAd = [sAd, sYol].filter((x, i, A) => x && A.indexOf(x) === i).join(', '),
    yer = yerAd ? yerAd.toLocaleUpperCase('tr') + ' (MGRS: ' + ykMgrs(Y.s.ll) + ')' : 'MGRS: ' + ykMgrs(Y.s.ll);
  if (Y.h) {
    M.push('Saat ' + saatEk(Y.h) + ' ' + ykYerIfade(b, 1) + ' hareket edilmiştir.');
    if (Y.dn > d.length && d.length) M.push('Saat ' + hm(d[0].t) + ' öncesinde ' + (Y.dn - d.length) + ' duraklama daha yapılmıştır.');
    d.forEach(e =>
      M.push(
        e.s && e.so
          ? 'Saat ' + saatEk(e.t) + ' ' + ykYerIfade(e) + ' duraklama yapılmış, saat ' + saatEk(e.so) + 'n sonra tekrar hareket edilmiştir.'
          : e.s
            ? 'Saat ' +
              saatEk(e.t) +
              ' ' +
              ykYerIfade(e) +
              ' duraklama yapılmış, ' +
              ykSure(e.t, e.s) +
              ' sonra saat ' +
              saatEk(e.s) +
              ' tekrar hareket edilmiştir.'
            : 'Saat ' + saatEk(e.t) + ' ' + ykYerIfade(e) + ' duraklama yapılmıştır; duraklama devam etmektedir.'
      )
    );
    const haric = new Set(
        [bAd, sAd]
          .concat(d.map(e => e.ad))
          .filter(Boolean)
          .map(x => x.toLocaleLowerCase('tr'))
      ),
      gec = Y.g.filter((x, i, A) => x && A.indexOf(x) === i && !haric.has(x.toLocaleLowerCase('tr')));
    if (gec.length) M.push('Güzergâh boyunca ' + ykListe(gec) + ' yakınlarından geçilmiştir.');
  }
  M.push(
    'Saat ' +
      hm(Y.s.t) +
      ' itibarıyla ' +
      ykYerIfade(s) +
      (Y.h && !aktif && Y.s.sp >= 1 ? ' bulunulmakta olup intikale devam edilmektedir.' : ' bulunulmaktadır.')
  );
  if (Y.h && Y.m >= 300) M.push('Toplam yaklaşık ' + ykKm(Y.m) + ' yol kat edilmiştir.');
  return { olay, yer, maddeler: M };
}
/* Telefon seçili güzergahın üstündeyse (5 km) olayın başlığı güzergahtan: hangi noktada olursa olsun "Çıkış – Varış İntikali". Güzergah
   yoksa ya da telefon başka yerdeyse '' (başlık yol kaydından kalır) */
function rotaOlayi(ll) {
  try {
    return PTS.length > 1 && R.length && project(ll).off < 5000 ? rotaAdi() : '';
  } catch (_) {
    return '';
  }
}
/* "Başka olay" kutularını yol kaydından doldurur (sekme her açıldığında). Kullanıcının yazdığı (ya da taslaktan gelen) kutuya dokunulmaz;
   kendiliğinden yazılanlar yenilenir. Sürmekte olan ya da yeni biten intikal varsa yalnız olay yeri doldurulur (intikal notu ayrı sekmede).
   Kayıt yoksa (son 4 saatte konum gelmediyse) kutular bugünkü gibidir. */
function anlikOtoDoldur() {
  const Y = ykAc(ykOzet()),
    k = Y ? ykNotKutulari(Y, '') : null,
    intikal = notIntikalVar();
  anlikOtoKoy('nyOlay', k && !intikal ? (Y.h && rotaOlayi(Y.s.ll)) || k.olay : '');
  anlikOtoKoy('nyOzet', k && !intikal ? k.maddeler.join('\n') : '');
  anlikOtoKoy('nyYer', k ? anlikYerSec(k.yer, Y) : '');
}
// Kutuya kendiliğinden değer yazar (elle yazılmışsa dokunmaz); boş değer önceki kendiliğinden yazılanı siler
function anlikOtoKoy(id, v) {
  const el = $(id);
  if (el.dataset.elle === '1' && el.value.trim()) return;
  if (!v) {
    if (el.dataset.oto === '1') el.value = '';
    el.dataset.oto = '';
    return;
  }
  if (el.value !== v) el.value = v;
  el.dataset.oto = '1';
  el.dataset.elle = '';
  el.removeAttribute('aria-invalid');
}
// Olay yeri: bu yerde daha önce elle yazılan ad (1,5 km içinde) varsa o, yoksa bulunulan yer ve MGRS
function anlikYerSec(oto, Y) {
  try {
    const h = store.get('it_nyYer'),
      hl = store.get('it_nyYerLL');
    if (h && Array.isArray(hl) && hav(hl, Y.s.ll) < 1500) return String(h);
  } catch (_) {}
  return oto;
}
// "Notu oluştur"da olay yeri hatırlanır; elle yazıldıysa yazıldığı yer de (oraya dönülünce aynı ad gelsin)
function anlikYerHatirla() {
  const yr = $('nyYer').value.trim(),
    K = ykGuncel();
  if ($('nyYer').dataset.elle === '1' && K) store.set('it_nyYerLL', [K.s.ll[0], K.s.ll[1]]);
  else if (yr !== store.get('it_nyYer')) store.del('it_nyYerLL');
  store.set('it_nyYer', yr);
}
// İzleyen telefonda notta geçen ad: kişinin adı ya da aracın plakası (ve komutanı)
function kisiNotKim(o) {
  if (o.tur === 'kisi') return String(o.plaka || o.ad || 'Personel').slice(0, 60);
  return ((o.plaka ? o.plaka + ' plakalı araç' : 'Araç') + (o.kom ? ', ' + o.kom : '')).slice(0, 80);
}
/* Komutanın telefonunda izlenen kişinin (ya da aracın) bilgi notu: satırdaki yol özetinden, yoksa yalnız son konumdan. Kişinin
   uygulaması arka plandayken (telefon kilitli) özet eskir: aradaki iz arka plan konumundan okunup eklenir (ykArkaUzat). Düzeltilebilir
   kutuda gösterilir; "Gönder" telefonun paylaşımıyla gönderir. Komutanın kendi "Başka olay" taslağına dokunulmaz. */
async function kisiNotAc(o) {
  let Y = ykAc(o && o.yk),
    neden = Y ? 'Konum kaydından hazırlandı' : 'Yalnız son konumu biliniyor';
  if (Y) {
    const Y2 = await ykArkaUzat(Y, o);
    if (Y2 !== Y) {
      Y = Y2;
      neden = 'Konum kaydından ve telefon kilitliyken gelen konumlardan hazırlandı';
    }
  } else Y = ykSonKonum(o);
  if (!Y) {
    toast('Konumu henüz gelmedi');
    return;
  }
  const kim = kisiNotKim(o),
    k = ykNotKutulari(Y, kim),
    // güzergah üstündeki konvoy aracının notu da güzergahın başlığıyla
    rota = o.tur !== 'kisi' && o.tur !== 'bagimsiz' && Y.h ? rotaOlayi(Y.s.ll) : '';
  kisiNotPencere(
    kim,
    neden + ' (son konum saat ' + hm(Y.s.t) + '). Gerekirse metne dokunup düzeltin.',
    anlikMetinYap(rota ? rota + ' (' + kim + ')' : k.olay, k.yer, dtgNot(), k.maddeler)
  );
}
/* Satırdaki konum özetten yeniyse (kişinin telefonu kilitliyken arka plan konumu gelmiş, 230) aradaki iz okunur ve özete eklenir.
   İz okunamazsa yalnız satırdaki son konum eklenir. Yeni bir şey yoksa ya da bir sorun çıkarsa özet olduğu gibi döner. */
async function ykArkaUzat(Y, o) {
  try {
    const t = +o.t || 0;
    if (!Array.isArray(o.ll) || !isFinite(o.ll[0]) || !isFinite(o.ll[1]) || !(t > Y.s.t + 60000)) return Y;
    let P = [];
    if (typeof izAnahtarMi === 'function' && izAnahtarMi(o.ia)) {
      const j = await izciGetir(o.ia, Y.s.t);
      if (j && Array.isArray(j.iz))
        P = j.iz
          .filter(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && +p[2] > Y.s.t)
          .map(p => [+p[0], +p[1], +p[2]])
          .sort((a, b) => a[2] - b[2]);
    }
    if (!P.length || P[P.length - 1][2] < t - 60000) P.push([+o.ll[0], +o.ll[1], t]);
    return ykUzat(Y, P, +o.sp || 0);
  } catch (_) {
    return Y;
  }
}
/* Özete (ykAc biçimi) sonradan gelen konumları ekler: P = [[enlem, boylam, an]…] zaman sırasıyla, hepsi özetin son konumundan yeni.
   Kayıttaki kurallar (285) iz noktalarına göre sadeleşir (izde doğruluk yok): başlangıç ya da sürmekte olan duraklama yerinden 300 m
   uzaklaşınca hareket başlar ya da duraklama biter; 150 m içinde 15 dakika kalmak yeni duraklamadır; yol 50 m'den büyük adımlarla
   sayılır; 2 km'de bir geçilen yerleşime bakılır. Konumsuz geçen 3 dakikadan uzun aradan sonra uzaklaşmanın anı bilinmez: duraklama
   "son görüldüğü saatten sonra" biter (so). Hız yalnız son konum satırdakiyse yazılır. */
function ykUzat(Y, P, sonHiz) {
  const Z = Object.assign({}, Y, { d: Y.d.map(e => Object.assign({}, e)), g: Y.g.slice(), s: Object.assign({}, Y.s) }),
    YAR = 150,
    BOS = 3 * 60000;
  let son = Z.d[Z.d.length - 1],
    aday = { t: Z.s.t, ll: Z.s.ll },
    adYol = 0;
  for (const [la, lo, t] of P) {
    const ll = [la, lo],
      onceT = Z.s.t;
    if (!Z.h && hav(Z.b.ll, ll) > 2 * YAR) Z.h = t - onceT > BOS ? onceT : t;
    if (son && !son.s && hav(son.ll, ll) > 2 * YAR) {
      son.s = t;
      if (t - onceT > BOS) son.so = onceT;
    }
    const uz = hav(Z.s.ll, ll);
    if (uz >= 50) {
      if (Z.h) {
        Z.m += uz;
        adYol += uz;
      }
      Z.s = { t, ll, ad: '', sp: 0, yol: '' };
    } else Z.s.t = t;
    if (hav(aday.ll, ll) > YAR) aday = { t, ll };
    else if (Z.h && t - aday.t >= YK_DURAK && !(son && !son.s) && !(son && son.t >= aday.t)) {
      const top = Math.max(+Z.dn || 0, Z.d.length) + 1;
      son = { t: aday.t, s: 0, ll: aday.ll, ad: '', r: 0 };
      Z.d.push(son);
      if (Z.d.length > 5) Z.d.shift();
      Z.dn = top;
    }
    if (adYol >= 2000) {
      adYol = 0;
      const ad = ykYerlesim(ll, 3);
      if (ad && !Z.g.includes(ad)) {
        Z.g.push(ad);
        if (Z.g.length > 6) Z.g.shift();
      }
    }
  }
  Z.s.sp = sonHiz > 0 ? sonHiz : 0;
  return Z;
}
// İzlenen kişinin kendi gönderdiği son bilgi notunu aynı pencerede açar
function kisiSonNotAc(o) {
  const m = kisiSonNot(o && o.c);
  if (!m) return;
  kisiNotPencere(kisiNotKim(o), notGunSaat(m.t, 1) + ' kendisinin uygulamadan gönderdiği not.', m.txt);
}
// Kişi notu penceresi: başlıkta kişi, açıklama ve düzeltilebilir metin; "Kopyala" ve "Gönder" (telefonun paylaşımı)
function kisiNotPencere(kim, aciklama, metin) {
  const ov = formPencereKur({ id: 'ovKisiNot', tur: 'alt', baslik: '', dinle: { click: kisiNotTik } });
  if (!$('knMetin'))
    pencereKur('ovKisiNot', {
      govde:
        '<div class="yigin"><p class="aciklama" id="knAciklama"></p><div class="alan"><label class="alan-ad" for="knMetin">Bilgi notu</label>' +
        '<textarea class="girdi not-metin" id="knMetin" rows="14" spellcheck="false"></textarea></div></div>',
      alt:
        '<button type="button" class="dugme" id="knKopya" data-is="kopya">' +
        ik('kopyala') +
        'Kopyala</button><button type="button" class="dugme ana" id="knPaylas" data-is="gonder">' +
        ik('paylas') +
        'Gönder</button>'
    });
  formBaslik(ov, 'Bilgi notu', kim);
  yaz($('knAciklama'), aciklama);
  $('knMetin').value = metin;
  pencereAc(ov);
}
// Kişi notu penceresindeki düğmeler
function kisiNotTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b || !$('knMetin')) return;
  const t = $('knMetin').value;
  if (b.dataset.is === 'kopya') kopyala(t);
  else if (b.dataset.is === 'gonder') dugmeKilit(b, () => notMetinPaylas(t));
}
// Metin bilgi notu mu: "Komutanım Müsaadenizle;" ya da "Komutanım," ile başlar ve OLAY başlığı vardır
function bilgiNotuMu(txt) {
  const t = String(txt || '').trim();
  return /^Komutanım( Müsaadenizle;|,)/.test(t) && /(^|\n)OLAY[;:]/.test(t);
}
/* Kişinin uygulama içinden gönderdiği son bilgi notu (bu telefondaki mesajlardan); parçalı gittiyse (notParcalar) parçaları
   birleştirilmiş olarak. Yoksa null */
function kisiSonNot(c) {
  if (!c) return null;
  const L = MS.L || [];
  for (let i = L.length - 1; i >= 0; i--) {
    const m = L[i];
    if (m && m.kim && m.kim.c === c && typeof m.txt === 'string' && bilgiNotuMu(m.txt)) return notBirlestir(L, m);
  }
  return null;
}
/* Parçalı notun ilk parçasına aynı kişinin ondan sonra gönderdiği "(2/3)" … parçaları eklenir (sıraları karışık gelse de numarasına
   göre); eksik parça varsa sonuna yazılır */
function notBirlestir(L, m) {
  const p = /\n\n\(1\/(\d+), devamı sonraki mesajda\)$/.exec(m.txt);
  if (!p) return m;
  const n = +p[1],
    P = {};
  for (const x of L) {
    const q = x && x !== m && x.kim && x.kim.c === m.kim.c && x.t >= m.t - 1000 && /^\((\d+)\/(\d+)\)\n\n/.exec(String(x.txt || ''));
    if (q && +q[2] === n && P[q[1]] == null) P[q[1]] = x.txt.slice(q[0].length);
  }
  const par = [m.txt.slice(0, p.index)];
  let eksik = 0;
  for (let k = 2; k <= n; k++) {
    if (P[k] != null) par.push(P[k]);
    else eksik++;
  }
  return Object.assign({}, m, { txt: par.join('\n\n') + (eksik ? '\n\n(Notun ' + eksik + ' parçası henüz gelmedi.)' : '') });
}
// Notun başlığı: OLAY başlığının altındaki (ya da yanındaki) ilk satır
function notBaslik(txt) {
  const m = /(?:^|\n)OLAY[;:][ \t]*\n*[ \t]*([^\n]+)/.exec(String(txt || ''));
  return (m ? m[1] : 'Bilgi notu').trim().slice(0, 140);
}
// "saat 10.42" (bugün) ya da "11.03 günü saat 10.42"; ek: "…’de" hâli
function notGunSaat(t, ek) {
  const g = new Date(t),
    bugun = new Date();
  const gun =
    g.toDateString() === bugun.toDateString()
      ? ''
      : String(g.getDate()).padStart(2, '0') + '.' + String(g.getMonth() + 1).padStart(2, '0') + ' günü ';
  return (gun ? gun + 'saat ' : 'Saat ') + (ek ? saatEk(t) : hm(t));
}
// Metnin kısa özeti (aynı metin ikinci kez gitmesin diye karşılaştırılır; FNV-1a ve uzunluk)
function notOzet(t) {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36) + '.' + t.length;
}
// Bu telefondan not uygulama içinden gidebilir mi: hesap ve kurulum (kanal) varsa
function notGidebilir() {
  try {
    return !!(CFG && CFG.c && kimBilgi().hesap);
  } catch (_) {
    return false;
  }
}
/* Mesaj 2000 harfle sınırlı (msjKuyruga sonrasını atar): uzun not madde aralarından parçalara bölünür; ilk parçanın sonuna
   "(1/3, devamı sonraki mesajda)", sonrakilerin başına "(2/3)" yazılır. Komutanın telefonu parçaları birleştirir (notBirlestir). */
function notParcalar(t) {
  if (t.length <= 2000) return [t];
  const SN = 1960,
    P = [];
  let cur = '';
  const ekle = x => {
    if (cur && cur.length + 2 + x.length > SN) {
      P.push(cur);
      cur = '';
    }
    cur = cur ? cur + '\n\n' + x : x;
  };
  t.split('\n\n').forEach(x => {
    // tek bölüm sınırdan uzunsa satır ya da boşluk yerinden bölünür
    while (x.length > SN) {
      let i = Math.max(x.lastIndexOf('\n', SN), x.lastIndexOf(' ', SN));
      if (i < SN / 2) i = SN;
      ekle(x.slice(0, i).trimEnd());
      x = x.slice(i).trimStart();
    }
    if (x) ekle(x);
  });
  if (cur) P.push(cur);
  const n = P.length;
  return P.map((x, i) => (i ? '(' + (i + 1) + '/' + n + ')\n\n' + x : x + '\n\n(1/' + n + ', devamı sonraki mesajda)'));
}
/* Bilgi notu uygulama içinden de konvoya mesaj olarak gider: komutanlar uygulamada görür (kişinin ayrıntısında da), telefonlarına
   mesaj bildirimi gelir (msjBildir). Aynı metin ikinci kez gitmez (tür başına son gidenin özeti it_notGitti'de; o: başka olay, i: intikal
   notu); değişen metin yeniden gider. Hesap ya da kurulum yoksa sessizce geçilir. Bağlantı yoksa mesaj sıraya girer, bağlantı gelince
   kendiliğinden gider. Döner: 'gitti' | 'sirada' | 'once' (aynı metin önce gitmişti) | '' (gönderilmedi) */
async function notKonvoyaGonder(t, tur) {
  try {
    t = String(t || '').trim();
    if (!t || !notGidebilir()) return '';
    const oz = notOzet(t),
      G = store.get('it_notGitti') || {},
      onceki = G[tur];
    if (onceki === oz) return 'once';
    // gönderim sürerken ikinci dokunuş aynı metni yeniden göndermesin diye önce yazılır; gönderilemezse geri alınır
    G[tur] = oz;
    store.set('it_notGitti', G);
    const geriAl = () => {
      const G2 = store.get('it_notGitti') || {};
      if (G2[tur] !== oz) return;
      if (onceki) G2[tur] = onceki;
      else delete G2[tur];
      store.set('it_notGitti', G2);
    };
    const P = notParcalar(t);
    for (const x of P) {
      let ok = false;
      try {
        ok = await msjKuyruga({ tur: 'metin', txt: x, kime: '' });
      } catch (_) {}
      if (!ok) {
        geriAl();
        return '';
      }
    }
    // sıra işlenene kadar (en çok 8 sn) beklenir: gitti mi, bağlantı bekliyor mu, sunucu kalıcı olarak reddetti mi (uygulama söyler)
    const ben = kimBilgi().c,
      bizim = m => P.includes(m.txt) && m.kim && m.kim.c === ben,
      bekliyor = () => (MS.bekleyen || []).some(m => bizim(m) && !m.hata);
    for (let i = 0; i < 32 && bekliyor(); i++) await new Promise(r => setTimeout(r, 250));
    if ((MS.bekleyen || []).some(m => bizim(m) && m.hata)) {
      geriAl();
      return '';
    }
    return bekliyor() ? 'sirada' : 'gitti';
  } catch (_) {
    return '';
  }
}
// Sonucun nottaki yazısı ("Konvoya mesaj olarak gönder" düğmesiyle aynı dil: mesaj konvoyun sohbetine gider)
function notGittiYazi(d) {
  return d === 'gitti'
    ? 'Konvoya mesaj olarak da gönderildi.'
    : d === 'sirada'
      ? 'Bağlantı gelince konvoya mesaj olarak da gönderilecek.'
      : d === 'once'
        ? 'Bu not konvoya mesaj olarak gönderilmişti.'
        : '';
}
/* "Başka olay"da "Notu oluştur"dan sonra: not uygulama içinden de gider, sonucu notun altında yazılır. Gidebiliyorsa "Konvoya mesaj
   olarak gönder" düğmesi gizlenir (aynı not ikinci kez gitmesin); gidemiyorsa (hesap ya da kurulum yok) düğme bugünkü gibi durur. */
async function anlikKonvoyaGonder() {
  const kap = $('nyCikti');
  let el = kap.querySelector('[data-gitti]');
  if (!el) {
    $('nyKonvoy').insertAdjacentHTML('beforebegin', '<p class="dipnot ortali" data-gitti role="status" hidden></p>');
    el = kap.querySelector('[data-gitti]');
  }
  const t = $('nyMetin').textContent;
  if (!notGidebilir()) {
    gizle(el, true);
    gizle($('nyKonvoy'), false);
    return;
  }
  gizle($('nyKonvoy'), true);
  yaz(el, 'Konvoya mesaj olarak da gönderiliyor…');
  gizle(el, false);
  const d = await notKonvoyaGonder(t, 'o');
  if ($('nyMetin').textContent !== t) return; // bu arada yeni not oluşturuldu
  yaz(el, notGittiYazi(d));
  gizle(el, !d);
  gizle($('nyKonvoy'), !!d);
}
