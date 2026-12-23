// ===== Elverişsiz hava/yol: İNTİKALİ DURDUR uyarısı (güvenlik uyarısı) =====
// Metinler ve tetiklenme koşulları (havaDegerlendir) v220 ile aynıdır; değiştirmeyin. Görünüm: kendiliğinden açılan durdurma uyarısı
// kritik penceredir (her pencerenin üstünde, kırmızı; perdeye dokunma/geri tuşu/Esc ile kapanmaz, "Anlaşıldı" ya da
// "Durduk" ister). Şeritten elle açılan ayrıntı sıradan pencere gibi kapanır.
// son: şeridin gösterdiği son değerlendirme ({e, ileri}); şeride dokununca bu ayrıntı açılır
const DUR = { sev: 0, anah: '', ack: 0, sonUyari: 0, ahead: '', son: null };
// Bir yerin havasını değerlendirir: sev 2 = durdur (D), 1 = dikkat (L), 0 = sorun yok
function havaDegerlendir(h) {
  if (!h) return { sev: 0, L: [], D: [] };
  const m = h.meydan;
  const tam = m && m.km <= 15 && m.yas <= 75,
    yakin = m && m.km <= 30 && m.yas <= 90;
  const g = tam && m.g != null ? m.g : h.g,
    t = tam && m.t != null ? m.t : h.t,
    hd = yakin ? m.hd || '' : '',
    c = h.c == null ? -1 : h.c,
    kar = h.kar || 0,
    y = h.y || 0,
    r = h.r || 0;
  const D = [],
    L = [];
  if (g != null && g < 200) D.push('Yoğun sis – görüş ' + Math.round(g / 10) * 10 + ' m');
  if ([56, 57, 66, 67].includes(c) || /FZ(RA|DZ)/.test(hd)) D.push('Donan yağmur – yolda buz tabakası');
  if ([75, 86].includes(c) || kar >= 2 || /\+(SH)?SN/.test(hd)) D.push('Yoğun kar yağışı');
  if ([96, 99].includes(c) || /GR/.test(hd)) D.push('Dolulu gök gürültülü fırtına');
  if (r >= 70) D.push('Fırtına şiddetinde rüzgâr (' + Math.round(r) + ' km/sa)');
  if (t != null && t <= -3 && (y > 0 || kar > 0) && !D.length) D.push('Don altında yağış – yaygın buzlanma (' + Math.round(t) + '°C)');
  if (!D.some(x => /sis/.test(x)) && g != null && g < 1000) L.push('Görüş ' + (g < 1000 ? Math.round(g / 50) * 50 + ' m' : ''));
  if (!D.some(x => /kar/i.test(x)) && ([71, 73, 77, 85].includes(c) || kar > 0 || /SN/.test(hd))) L.push('Kar yağışı – kaygan zemin');
  if (!D.length && t != null && t <= 1 && (y > 0 || kar > 0 || (g != null && g < 1000))) L.push('Buzlanma riski');
  if (!D.some(x => /fırtına/i.test(x)) && (c === 95 || /TS/.test(hd))) L.push('Gök gürültülü sağanak');
  if (y >= 4 || c === 65 || c === 82) L.push('Kuvvetli yağış – su birikintisi');
  if (r >= 50 && r < 70) L.push('Kuvvetli rüzgâr (' + Math.round(r) + ' km/sa)');
  return { sev: D.length ? 2 : L.length ? 1 : 0, D, L };
}
// Uyarı sireni (ses izni alınmışsa)
function sirenCal() {
  sesCal(
    [0, 1, 2, 3, 4, 5].map(i => [i % 2 ? 620 : 940, i * 0.32, 0.3]),
    0.09,
    'square'
  );
}
// Uyarı şeridini yazar (yalnız değişince); tur: 2 durdur, 1 dikkat, 0 gizli. ileri: önümüzdeki yolun havası; ana ekranda (32) yalnız durdurma ve o
// görünür, dikkat yapraktadır
function durSeritYaz(tur, baslik, metin, ileri) {
  const ser = $('durSerit');
  if (!ser) return;
  htmlYaz(
    ser,
    tur
      ? '<button type="button" class="bildiri ' +
          (tur === 2 ? 'tehlike' : 'uyari') +
          (ileri ? ' ileri' : '') +
          ' dur-serit" aria-haspopup="dialog">' +
          (tur === 2 ? '<span class="dur-serit-ik">' + ik('yasak') + '<i class="nokta tehlike canli"></i></span>' : ik('uyari')) +
          '<span class="dur-serit-m"><b>' +
          baslik +
          '</b> · ' +
          esc(metin) +
          '</span>' +
          ik('ileri', 'satir-ok') +
          '</button>'
      : ''
  );
  gizle(ser, !tur);
}
// Havayı değerlendirir: şeridi yazar, intikal sürüyorsa durdurma uyarısını açar ya da sesli uyarır
function durKontrol() {
  try {
    if (!HAVA || !HAVA.l || !HAVA.l[0] || !R.length) return;
    // bağlantı kesildi: eski havanın şeridi kalmaz (8 km sonra, bir saat önceki kar için "İNTİKALİ DURDURUN" yazıyordu, v259)
    if (Date.now() - HAVA.t > 25 * 60000) return durSeritYaz(0);
    const aktif = watchId != null || CS.izle;
    const e = havaDegerlendir(HAVA.l[0]);
    // ileride (sıradaki kontrol noktaları) durdurma gerektiren hava
    const ileri = [];
    HAVA.l.slice(1).forEach(p => {
      const d = havaDegerlendir(p);
      if (d.sev === 2) ileri.push(p.ad + ': ' + d.D.join(', '));
    });
    // yola çıkılmadıysa durdurulacak intikal, düşürülecek hız yoktur (v261)
    const yolda = aktif || aracAktifMi();
    if (e.sev === 2) durSeritYaz(2, yolda ? 'İNTİKALİ DURDURUN' : 'Hava elverişsiz', e.D.join(', '));
    else if (ileri.length) durSeritYaz(1, 'İleride elverişsiz hava', ileri[0], 1);
    else if (e.sev === 1) durSeritYaz(1, yolda ? 'DİKKAT – hızı düşürün' : 'Yolda dikkat', e.L.join(', '));
    else durSeritYaz(0);
    DUR.son = { e, ileri };
    // konaklarken (252) gece siren çalmaz, komutana "yanıt yok" gitmez: yalnız şerit; kalkışta yeniden değerlendirilir
    if (aktif && konakUykusu()) {
      DUR.sev = DUR.yanitBek = 0;
      DUR.anah = '';
      return;
    }
    if (!aktif) {
      DUR.sev = e.sev;
      return;
    }
    const anah = e.D.map(x => x.split(' ')[0])
      .sort()
      .join('|');
    if (e.sev === 2) {
      const yeniNeden = anah !== DUR.anah && anah.split('|').some(x => !DUR.anah.split('|').includes(x));
      const hareket = (aracAktifMi() ? benimHareket().sp : speed || 0) > 2;
      if (DUR.sev < 2 || yeniNeden || (DUR.ack && hareket && Date.now() - DUR.ack > 15 * 60000 && Date.now() - DUR.sonUyari > 15 * 60000))
        durGoster(e, ileri, false);
      DUR.anah = anah;
    } else {
      if (DUR.sev === 2) {
        toast('Hava koşulları düzeldi');
        if (pencereAcikMi('ovDur')) pencereKapat('ovDur'); // düzeldiği hâlde açık pencerede "İNTİKALİ DURDURUN" kalıyordu (v259)
        DUR.yanitBek = 0;
        durRapor('duzeldi');
        soyle('Dikkat. Hava koşulları düzeldi. Komutan onayıyla intikale devam edilebilir.');
      }
      DUR.anah = '';
      if (e.sev === 1) soyle('Dikkat. ' + e.L.join(', ') + '. Yavaşlayın, takip mesafesini artırın.', 'hvDikkat', 30);
      const ia = ileri.join('|');
      if (ia && ia !== DUR.ahead)
        soyle('Dikkat. İleride elverişsiz hava var. ' + ileri[0].replace(/^[A-ZÇĞİÖŞÜ0-9-]+\s/, ''), 'hvIleri', 30);
      DUR.ahead = ia;
    }
    DUR.sev = e.sev;
  } catch (err) {}
}
// Durdurma/dikkat penceresini açar; elle = şeritten açıldı (rapor, siren ve titreşim yok)
function durGoster(e, ileri, elle) {
  const o = $('ovDur');
  if (!o) return;
  const h = HAVA.l[0],
    m = h.meydan,
    yolda = watchId != null || CS.izle || aracAktifMi();
  htmlYaz(
    $('durNeden'),
    (e.sev === 2 ? e.D : e.L).map(x => '<li>' + esc(x) + '</li>').join('') || '<li>Şu an elverişsiz bir durum yok</li>'
  );
  yaz(
    $('durBaslik'),
    e.sev === 2
      ? yolda
        ? 'İNTİKALİ DURDURUN'
        : 'HAVA ELVERİŞSİZ'
      : e.sev === 1
        ? yolda
          ? 'DİKKAT – HIZI DÜŞÜRÜN'
          : 'YOLDA DİKKAT'
        : ileri.length
          ? 'İLERİDE ELVERİŞSİZ HAVA'
          : 'YOL VE HAVA DURUMU'
  );
  o.dataset.s = e.sev;
  // görünüm: durdurma kırmızı ve en üstte; kendiliğinden açıldıysa bilinçli dokunuşla kapanır
  sinifYaz(o, 'kritik', e.sev === 2);
  if (o.hasAttribute('data-kalici') !== (e.sev === 2 && !elle)) o.toggleAttribute('data-kalici', e.sev === 2 && !elle);
  const dIk = $('durIk'),
    ton = e.sev === 2 ? 'tehlike' : e.sev === 1 || ileri.length ? 'uyari' : 'bilgi',
    ikSinif = 'vitrin-ik ' + ton + (e.sev === 2 ? ' canli' : '');
  htmlYaz(dIk, ik(e.sev === 2 ? 'yasak' : e.sev === 1 || ileri.length ? 'uyari' : 'bilgi'));
  if (dIk.className !== ikSinif) dIk.className = ikSinif;
  const emir =
    e.sev === 2
      ? yolda
        ? 'Emniyetli bir yerde (akaryakıt istasyonu, dinlenme tesisi, geniş banket) <b>dur</b>, dörtlüleri yak, <b>komutana bildir</b>. Hava düzelene veya komutan devam emri verene kadar bekle.'
        : 'Hava düzelene veya komutan emir verene kadar <b>yola çıkma</b>.'
      : e.sev === 1
        ? 'Hızı düşür, takip mesafesini en az iki katına çıkar, ani fren ve sollamadan kaçın.'
        : '';
  htmlYaz($('durEmir'), emir);
  gizle($('durEmir'), !emir);
  htmlYaz($('durIleri'), ileri.length ? '<b>İleride:</b><br>' + ileri.map(esc).join('<br>') : '');
  gizle($('durIleri'), !ileri.length);
  yaz(
    $('durKaynak'),
    'Kaynak: ' +
      (m && m.km <= 30 ? m.ad + ' ölçümü (' + m.km + ' km, ' + m.yas + ' dk önce) ve ' : '') +
      'Open-Meteo hava modeli, saat ' +
      hm(HAVA.k || HAVA.t) +
      '. Yoldaki buz ölçülmez, tahmindir; son karar komutanındır.'
  );
  gizle($('durMola'), !(e.sev === 2 && aracAktifMi() && !(watchId != null && yolMola())));
  htmlYaz($('durMola'), watchId != null ? ik('kahve') + '<span>Durduk – mola başlat</span>' : ik('onay') + '<span>Durduk</span>');
  pencereAc(o);
  if (elle) return;
  DUR.sonUyari = Date.now();
  if (e.sev === 2) {
    durRapor('alindi', 'Neden: ' + e.D.join(', '));
    DUR.yanitBek = Date.now();
    clearInterval(DUR.yt);
    DUR.yt = setInterval(() => {
      if (!DUR.yanitBek) {
        clearInterval(DUR.yt);
        return;
      }
      const dk = Math.round((Date.now() - DUR.yanitBek) / 60000);
      if (dk >= 3 && !DUR.yanitsizGitti) {
        DUR.yanitsizGitti = 1;
        durRapor('yanitsiz', dk);
      }
    }, 30000);
    DUR.yanitsizGitti = 0;
  }
  try {
    titret([400, 150, 400, 150, 800]);
  } catch (_) {}
  sirenCal();
  if (e.sev === 2)
    setTimeout(
      () => soyle('Dikkat dikkat. İntikali durdurun. ' + e.D.join('. ') + '. Emniyetli bir yerde durun ve komutana bildirin.'),
      2200
    );
}
// Şeride dokununca son değerlendirmenin ayrıntısı açılır
$('durSerit').addEventListener('click', e => {
  if (e.target.closest('.dur-serit') && DUR.son) durGoster(DUR.son.e, DUR.son.ileri, true);
});
// "Anlaşıldı": uyarı okundu
$('durTamam').addEventListener('click', () => {
  DUR.ack = Date.now();
  pencereKapat('ovDur');
  if (DUR.yanitBek) {
    DUR.yanitBek = 0;
    durRapor('okundu');
  }
});
// "Durduk": araç durdu (intikal sürüyorsa mola başlar). Mola yazıldıktan sonra bildirilir: v258'de ikinci bir soru açılıyor, "Vazgeç" denince de
// konvoya "mola başladı" gitmiş oluyordu
$('durMola').addEventListener('click', async () => {
  pencereKapat('ovDur');
  DUR.ack = Date.now();
  DUR.yanitBek = 0;
  if (watchId != null && !yolMola())
    try {
      await onaysiz(yolMolaBaslat);
    } catch (_) {}
  durRapor('durdu');
});

// ===== Durdurma uyarısını alan aracın bilgisi komutana gider =====
// Bu telefon intikalde araç olarak mı (kendi takibi ya da katıldığı araç)
const aracAktifMi = () => watchId != null || (typeof AR !== 'undefined' && AR.w != null);
// Aracın yeri: sıradaki noktaya kalan yol ve konum (mesaj metni için). Konvoya araç olarak katılan telefonda aracın kendi yerinden bulunur;
// ana konvoyunkinden yazılınca noktayı geçmiş araç "49 km kala" görünüyordu (v259)
function durYerYaz() {
  try {
    const ar = watchId == null && AR.w != null && AR.ll,
      ll = ar || lastFix;
    let n = noktaHedef(),
      d = prog,
      y = '';
    if (ar) {
      const r = R.length ? projeKonvoy(ar) : null,
        k = r && r.off < 5000 ? WPD.findIndex((x, i) => i > 0 && x > r.d + 100) : -1;
      n = k > 0 ? { k } : null;
      if (n) d = r.d;
    }
    if (n) {
      const kalan = Math.max(0, (WPD[n.k] - d) / 1000);
      y = kod(n.k) + ' ' + ad(n.k) + ' noktasına ' + kalan.toFixed(0) + ' km kala';
    }
    if (ll) y += (y ? ' · ' : '') + 'konum ' + ll[0].toFixed(4) + ', ' + ll[1].toFixed(4);
    return y;
  } catch (_) {
    return '';
  }
}
// Uyarının alındığını/okunduğunu/aracın durduğunu konvoya mesajla bildirir (metinler komutanın telefonunda tanınır)
function durRapor(tur, ek) {
  try {
    if (!aracAktifMi() || !hesapVar()) return;
    const pl = kendiPlaka(),
      saat = hm(Date.now()),
      sp = benimHareket().sp;
    let t = '';
    if (tur === 'alindi') t = '⛔ DURDURMA UYARISI ALINDI – ' + pl + ' · saat ' + saat + ' · ' + (ek || '') + ' · ' + durYerYaz();
    else if (tur === 'durdu')
      t =
        '✅ ' +
        pl +
        ': uyarı okundu, ARAÇ DURDU' +
        (watchId != null && yolMola() ? ' (mola başladı)' : '') +
        ' · saat ' +
        saat +
        ' · ' +
        durYerYaz();
    else if (tur === 'okundu')
      t =
        '👁 ' +
        pl +
        ': uyarı okundu (Anlaşıldı) · saat ' +
        saat +
        (sp > 3 ? ' · araç hâlâ hareket halinde (' + Math.round(sp * 3.6) + ' km/sa)' : '');
    else if (tur === 'yanitsiz')
      t =
        '⚠️ ' +
        pl +
        ': durdurma uyarısına ' +
        ek +
        ' dakikadır yanıt yok · ' +
        (sp > 3 ? 'araç hareket halinde (' + Math.round(sp * 3.6) + ' km/sa)' : 'araç duruyor') +
        ' · ' +
        durYerYaz();
    else if (tur === 'duzeldi') t = '🌤 ' + pl + ': hava koşulları düzeldi uyarısı alındı · saat ' + saat;
    if (t) haberGonder(t.slice(0, 300));
  } catch (_) {}
}
// Bu telefon komutan mı (kurucu, yetkili ya da yalnız izleyen subay)
const komutanMi = () => {
  const h = store.get('it_hesap') || {};
  return !!(h.kurucu || h.yetkili || (CS.izle && watchId == null && subayMi(h.ad)));
};
// Komutanın telefonu: araçtan gelen durdurma/yanıtsızlık mesajında siren, titreşim ve sesli uyarı
function komutanDurUyar(m) {
  try {
    if (!komutanMi() || msjBenim(m, kimBilgi().c)) return;
    if (!/^(⛔ DURDURMA|⚠️ .*yanıt yok)/.test(m.txt || '')) return;
    sirenCal();
    try {
      titret([500, 150, 500, 150, 900]);
    } catch (_) {}
    const pl = (/– ([^·]+) ·/.exec(m.txt) || /^⚠️ ([^:]+):/.exec(m.txt) || [])[1] || 'Bir araç';
    setTimeout(
      () =>
        soyle(
          /yanıt yok/.test(m.txt)
            ? 'Dikkat. ' + pl.trim() + ' durdurma uyarısına yanıt vermedi.'
            : 'Dikkat komutan. ' + pl.trim() + ' durdurma uyarısı aldı.'
        ),
      1500
    );
  } catch (_) {}
}
