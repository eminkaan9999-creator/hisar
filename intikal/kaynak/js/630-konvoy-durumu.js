// ===== Konvoy durumu: bütün araçlar tek listede (komutan, izleyen ve araç telefonları); sessiz kalan araç uyarısı =====
// KD.dur: araçların duruş başlangıcı; KD.uy: verilmiş uyarılar (bir olay için bir kez); KD.uyA: şeritte duranı; KD.sira: sırada bekleyen
// { anah, metin, t }; KD.S: listede gösterilen satırlar; KD.ol: araçların haberleri [an, metin, simge, ton], Harekât Merkezi'nin olay akışında (750)
const KD = { dur: {}, uy: store.get('it_kdUy') || {}, uyA: '', sira: [], S: [], kip: '', ol: [].concat(store.get('it_kdOl') || []) };
// "az önce", "12 dk önce", "1 sa 5 dk önce"
function kdOnce(t) {
  const d = Math.max(0, Math.round((Date.now() - t) / 60000));
  return d < 1 ? 'az önce' : d < 60 ? d + ' dk önce' : Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk önce';
}
// Araç gidiyor: hızından ya da konumu giderken kesildiğinden (080 hizAlani: hızı bilinmez, 0 yazılır)
const kdGider = o => o.sp > 1.5 || !!o.gd;
/* Aracın ne zamandır durduğunu izler (200 m içinde ve 1,5 m/sn altında kaldıkça duruş sürer); duruş süresi (ms). yt: yerinin değiştiği
   son konumun anı */
function kdDurTakip(o) {
  const d = KD.dur[o.c];
  if (!d || kdGider(o) || hav(d.ll, o.ll) > 200) KD.dur[o.c] = { ll: o.ll, t0: o.t, yt: d ? o.kt || o.t : 0 };
  else if (o.t < d.t0) d.t0 = o.t;
  if (o.dur0 && o.dur0 <= o.t && !kdGider(o) && o.dur0 < KD.dur[o.c].t0) KD.dur[o.c].t0 = o.dur0;
  return kdGider(o) ? 0 : Math.max(0, o.t - KD.dur[o.c].t0);
}
// Aracın kaç ms'dir durduğu: son konumuna dek; telefonu uyuyorsa (632 gkUyur) şimdiye dek
function kdDurus(o) {
  const d = KD.dur[o.c];
  return d ? Math.max(0, (gkUyur(o) ? Date.now() : o.t) - d.t0) : 0;
}
// Aracın son 6 saatteki son durum iletisi arıza ya da kaza bildiriyorsa onun zamanı, yoksa 0
function kdAriza(c) {
  try {
    const L_ = (MS.L || []).filter(
      m => m.kim && m.kim.c === c && Date.now() - m.t < 6 * 3600e3 && /^\S+\s+[A-ZÇĞİÖŞÜ]{3}/.test(m.txt || '')
    );
    const s_ = L_[L_.length - 1];
    return s_ && /ARIZASI|KAZA VAR/.test(s_.txt) ? s_.t : 0;
  } catch (_) {
    return 0;
  }
}
// Araç arıza ya da kaza bildirmiş ve sorun sürüyor mu: son 30 dakikada bildirdi ya da o zamandan beri duruyor (yoluna devam eden araç kırmızı
// ışıkta durunca yeniden "Arıza" oluyordu, v259). Konvoy durumundaki "Arıza" ile ana ekrandaki özet aynı ölçüyü kullanır
function kdArizada(o) {
  const x = kdAriza(o.c),
    d = KD.dur[o.c];
  return !!x && (Date.now() - x < 30 * 60000 || (!kdGider(o) && !!d && d.t0 <= x + 15 * 60000));
}
/* Güzergahın d metresindeki aracın k noktasına kaç ms'de varacağı: yolun kendi hızlarından, ana konvoyun sıradaki noktasına yazılan süreyle aynı
   oranda. Önceden o anki hızından hesaplanıyordu: dönüşte yavaşlayana bir saat geç, arkadaki araca öndekinden erken varış yazılıyordu (v279) */
function kdSure(d, k) {
  const n = onNokta(),
    kal = n > 0 ? yolSuresi(prog, WPD[n]) : 0,
    oran = kal > 120 ? (eta(n) - Date.now()) / 1000 / kal : 0;
  return yolSuresi(d, WPD[k]) * (oran > 0.5 && oran < 3 ? oran : 1) * 1000;
}
// Bir aracın satırı: durum [kod, metin], sıradaki nokta, duruş süresi, sinyal kopukluğu (harekât merkezi de kullanır)
function kdSatir(o) {
  const yas = Date.now() - o.t,
    kon = aracKonakta(o), // konvoy konaklıyor (252)
    r = { o, kopuk: aracSustu(o), durMs: kdGider(o) ? 0 : kdDurus(o) };
  const gecmis = gzGecmis(), // geçmişte kalan intikal (155)
    geri = gkGeride(o); // yolda kaldığı bilinen araç, telefonu sonradan sussa da "Geride kaldı"dır (632)
  let pr = null;
  try {
    if (o.tur !== 'bagimsiz' && o.tur !== 'kisi' && R.length && !gecmis) {
      const x = projeKonvoy(o.ll);
      if (x.off < 5000) pr = x;
    }
  } catch (_) {}
  const bekler = o._dis || !gecilen.has(0) || gecmis || o.tur === 'kisi' || o.tur === 'bagimsiz'; // hareketi bekleyen araç molada değildir
  if (r.kopuk && !geri) r.d = ['kopuk', 'Konum yok'];
  else if (o._var) r.d = ['var', 'Varıldı'];
  else if (kdArizada(o)) r.d = ['ariza', 'Arıza'];
  else if (kon && (!kdGider(o) || yas > 10 * 60000)) r.d = ['mola', 'Konaklama'];
  else if (geri) {
    r.d = ['geride', 'Geride kaldı'];
    if (r.kopuk) r.not = 'Konum gelmiyor';
    else if (r.durMs >= 60000) r.not = sureDir(r.durMs) + ' duruyor';
  } else if (r.durMs >= 3 * 60000) r.d = [bekler ? 'dur' : 'mola', (bekler ? 'Duruyor · ' : 'Mola · ') + sureYaz(r.durMs)];
  else if (o.tur === 'kisi') r.d = o.sp > 0.7 || o.gd ? ['yolda', 'Yürüyor'] : ['dur', 'Duruyor'];
  // konumu seyrek gelenin hızı 0 yazılır
  else r.d = kdGider(o) || (o.kt || o.t) - (KD.dur[o.c] || {}).yt < 2000 ? ['yolda', 'Yolda'] : ['dur', 'Duruyor'];
  if (pr && r.d[0] !== 'var') {
    let k = -1;
    for (let i = 0; i < WPD.length; i++)
      if (WPD[i] > pr.d + 50) {
        k = i;
        break;
      }
    if (k >= 0) {
      r.sir = kod(k) + ' ' + ad(k) + ' · ' + km(WPD[k] - pr.d);
      if (!r.kopuk && r.d[0] !== 'mola' && !r.not) r.sir += ' · ~' + saatGun(Date.now() + kdSure(pr.d, k));
    }
  } else if (o.tur === 'bagimsiz' && o.varis) r.sir = '→ ' + o.varis;
  return r;
}
// Ana konvoyun kaydı: bu telefon intikali yürütüyorsa kendi konumu, izliyorsa son gelen konum; yoksa null
function kdAna() {
  try {
    if (!R.length) return null;
    const tot = CUM[CUM.length - 1];
    if (watchId != null)
      return {
        ana: 1,
        ben: 1,
        ll: lastFix || pointAt(prog),
        ...hizAlani(lastFixT, speed || 0),
        t: lastFixT || Date.now(),
        plaka: kendiPlaka()
      };
    if (CS.izle && CS.taban && CS.taban.t) {
      const s = gkYedek() && CS.anaT; // ana araç susmuş, konvoyun yeri öbür araçlardan (380): satırında kendi son yeri yazar
      return {
        ana: 1,
        ll: s ? pointAt(s.p) : aracYeri(),
        sp: s ? 0 : CS.taban.sp || 0,
        gd: !s && CS.taban.gd,
        t: s ? s.al || s.t : CS.taban.t,
        plaka: anaArac().plaka || 'Konvoy aracı',
        tot,
        _sus: !!s,
        _rel: gkYazi(gkBenGeri())
      };
    }
  } catch (_) {}
  return null;
}
// Ana konvoyun satırı (durum, sıradaki nokta)
function kdAnaSatir(a) {
  const tot = CUM[CUM.length - 1],
    m = yolMola(),
    // üstteki bantla aynı sınır ve söz (100); yürüten telefonun kendi GPS'i kesildiyse o da "Duruyor" değil "Konum yok" yazar
    vardi = varisVar() || !!gorVaris(), // izlerken görülen varış da (380)
    geri = gkVar(GK_ANA, 'g'), // yolda kalan ana araç (632)
    kesik = a.ben ? !m && Date.now() - a.t > 5 * 60000 : a._sus || yayinKesik(),
    // mola verilince telefon kilitlenir: konum gelmese de, konvoy onsuz kalkana dek (_sus) "Mola" yazar
    r = { o: a, kopuk: !vardi && kesik && !(m && !m.kon && !a._sus && !takipDurdu()) };
  if (r.kopuk && !geri) r.d = yerTaze() ? ['yolda', 'Yolda'] : takipDurdu() ? ['dur', 'Durduruldu'] : ['kopuk', 'Konum yok'];
  else if (vardi || (gecilen.has(0) && tot - prog < 300)) r.d = ['var', 'Varıldı'];
  else if (m) r.d = ['mola', m.kon ? 'Konaklama' : 'Mola'];
  else if (geri) {
    const s = gkAnaDurus(),
      u = gkAnaAra();
    r.d = ['geride', 'Geride kaldı'];
    r.not = [r.kopuk ? 'Konum gelmiyor' : s >= 60000 ? sureDir(s) + ' duruyor' : '', u ? gkYazi(-u) : ''].filter(Boolean).join(' · ');
  } else r.d = kdGider(a) ? ['yolda', 'Yolda'] : ['dur', 'Duruyor'];
  if (m && m.kon && r.d[0] === 'mola') r.not = konakYazi(m); // "Kalkış yarın 08.00"
  try {
    const n = onNokta();
    if (n >= 0 && r.d[0] !== 'var' && !a._sus) {
      const e = eta(n);
      r.sir = kod(n) + ' ' + ad(n) + ' · ' + km(asNoktayaKalan(n)) + (e && isFinite(e) && !kesik ? ' · ~' + saatGun(e) : '');
    }
  } catch (_) {}
  return r;
}
/* Listenin satırları: ana araç ve konvoydakiler (harekât merkezi de kullanır). Takibi yürüten telefon konvoya araç olarak da katılmışsa
   aracı bir kez yazılır: biri "Geride kaldı", öbürü "Mola" yazan iki satırı oluyordu */
function kdSatirlar() {
  const a = kdAna(),
    L_ = (AR.L || []).filter(o => !(a && o._ana === 1)).map(kdSatir);
  return a ? [kdAnaSatir(a)].concat(L_) : L_;
}
// Durum kodunun tonu (simge kutusu ve etiket)
const KD_TON = { kopuk: 'tehlike', ariza: 'tehlike', var: 'bilgi', mola: 'uyari', geride: 'uyari', dur: '', yolda: 'olumlu' };
// Listedeki satırın kalıcı anahtarı (ana konvoy ya da aracın hesap kodu)
function kdAnahtar(o) {
  return o.ana ? 'ana' : String(o.c || o.plaka || '');
}
// "Konvoy durumu" penceresini açar ("Konvoyu izle" kapısı, 560); liste açıkken her araç okunuşunda yenilenir
function kdAc() {
  const ov = formPencereKur({ id: 'ovKd', tur: 'tam', baslik: 'Konvoy durumu', dinle: { click: kdTik } });
  if (!$('kdIc')) ov.querySelector('.p-govde').innerHTML = '<div id="kdIc"></div>';
  kdCiz();
  pencereAc(ov);
  araclarOku();
}
// Pencerenin alt düğmeleri: Harekât Merkezi (yalnız komutana: kurucu, onay yetkilisi, subay/astsubay) ve hız ihlalleri, menüdeki
// satırları bu kullanıcıya açıksa (satırlar menünün Konvoy sayfasında; görülmemiş ihlal sayısı düğmenin köşesinde)
function kdAltYaz() {
  const ov = $('ovKd');
  if (!ov) return;
  const hm = menuKomutanMi() && menuSatirAcik('bHm'),
    hz = menuSatirAcik('bHz'),
    r = hz && $('bHz').querySelector('.rozet'),
    n = r ? parseInt(r.textContent, 10) || 0 : 0;
  const alt =
    (hm ? '<button type="button" class="dugme" data-is="hm">' + ik('ekran') + 'Harekât Merkezi</button>' : '') +
    (hz
      ? '<button type="button" class="dugme" data-is="hz">' +
        ik('hiz') +
        'Hız ihlalleri' +
        (n ? '<b class="rozet kose">' + (n > 99 ? '99+' : n) + '</b>' : '') +
        '</button>'
      : '');
  if (ov._kdAlt !== alt) {
    ov._kdAlt = alt;
    pencereKur('ovKd', { alt });
  }
}
// Kaçışlanmış metin; sayı ile birimi ("26 km", "12 dk önce", "7.0 km ileride") aynı satırda tutar (konvoy durumu ve
// hız ihlali kanıt özeti)
function birimBagla(s) {
  return esc(s)
    .replace(/(\d) (?=(?:km|m|dk|sn|sa)\b)/g, '$1&nbsp;')
    .replace(/ (ileride|geride|önce)\b/g, '&nbsp;$1')
    .replace(/(km|m) · (?=~?\d\d\.\d\d)/g, '$1&nbsp;·&nbsp;'); // uzaklık ile saat ayrı satırlara düşmez
}
// Bir aracın satır içeriği (satırın kendisi değişmez; yalnız içi yeniden yazılır)
function kdSatirHtml(r) {
  const o = r.o,
    ton = KD_TON[r.d[0]] || '',
    simge = o.ana ? anaAracIk() : aracTipIk(o.tip, o.tur),
    hiz = !r.kopuk && o.sp > 0.7 ? Math.round(o.sp * 3.6) + ' km/sa' : '',
    kim = o.ana ? (o.ben ? 'Ana konvoy · siz' : 'Ana konvoy') : o.kom || o.ad || '';
  return (
    '<button type="button" class="kon-arac-git" data-is="goster"><span class="satir-ik' +
    (ton ? ' ' + ton : '') +
    '">' +
    ik(simge) +
    // plaka sığmazsa durum etiketi alt satıra iner; uzun ad (ör. 40 harf) iki satıra sarar, ancak daha uzunsa kısalır
    '</span><span class="satir-govde"><span class="satir-ad sira sarmali"><span class="kes-2">' +
    esc(o.plaka || 'Araç') +
    '</span><span class="etiket' +
    (ton ? ' ' + ton : '') +
    '">' +
    esc(r.d[1]) +
    '</span></span>' +
    (kim || hiz ? '<span class="satir-alt">' + birimBagla([kim, hiz].filter(Boolean).join(' · ')) + '</span>' : '') +
    (r.not ? '<span class="satir-alt">' + birimBagla(r.not) + '</span>' : '') +
    (r.sir ? '<span class="satir-alt">Sıradaki: ' + birimBagla(r.sir) + '</span>' : '') +
    '<span class="satir-alt' +
    (r.kopuk ? ' ton-yazi tehlike' : '') +
    '">' +
    'Son konum: ' +
    (o.ben && Date.now() - o.t < 60000 ? 'şimdi' : birimBagla(kdOnce(o.t))) +
    (o._rel ? ' · ' + birimBagla(o._rel) : '') +
    (o._dis ? ' · <span class="ton-yazi tehlike">rota dışında</span>' : '') +
    '</span></span></button>' +
    (o.ben
      ? '<button type="button" class="dugme-ik" data-is="aracim" aria-label="Aracımı değiştir">' + ik('kalem') + '</button>'
      : PAYSIZ
        ? ''
        : '<button type="button" class="dugme-ik" data-is="sor" aria-label="Durum sor: ' +
          esc(o.plaka || 'Araç') +
          '">' +
          ik('soru') +
          '</button>')
  );
}
// Liste boşken: okunuyor, okunamadı ya da henüz araç yok
function kdBosHtml() {
  if (AR.hata)
    return (
      '<div class="bos-durum">' +
      ik('wifi-yok') +
      '<b>Araç listesi alınamadı</b><span>Bağlantıyı kontrol edip yeniden deneyin.</span><button type="button" class="dugme" data-is="yenile">' +
      ik('yenile') +
      'Yeniden dene</button></div>'
    );
  if (!AR.okundu) return '<div class="bos-durum" role="status"><span class="donen"></span><span>Araçlar yükleniyor…</span></div>';
  return (
    '<div class="bos-durum">' +
    ik('konvoy') +
    '<b>Şu an konum gönderen araç yok</b><span>Araçlar davet linkiyle katılınca burada görünür.</span>' +
    (davetOlur() ? '<button type="button" class="dugme" data-is="davet">' + ik('paylas') + 'Davet linki paylaş</button>' : '') +
    '</div>'
  );
}
// Konvoy durumu listesini çizer: üstte sayılar, altta her araç (yalnız değişen satırın içi yeniden yazılır)
function kdCiz() {
  const el = $('kdIc');
  if (!el) return;
  kdAltYaz();
  const S = kdSatirlar();
  KD.S = S;
  if (!S.length) {
    KD.kip = '';
    htmlYaz(el, kdBosHtml());
    return;
  }
  if (KD.kip !== 'liste') {
    KD.kip = 'liste';
    el.innerHTML = '<div class="gostergeler kon-ozet" id="kdOzet"></div><div class="liste ub-3" id="kdListe"></div>';
    el._hy = undefined;
  }
  // araç bir kez sayılır, kişi araç değildir (480 aracSay); hiç araç yoksa kişiler sayılır
  const nA = aracSay(S.map(r => r.o)),
    A = nA ? S.filter(r => r.o.tur !== 'kisi') : S,
    say = k => (nA ? aracSay(A.filter(r => r.d[0] === k).map(r => r.o)) : A.filter(r => r.d[0] === k).length),
    // sorunlu: sinyali kopan, arıza/kaza bildiren, geride kalan ya da rota dışındaki araç (ana ekrandaki özetle aynı sayı)
    sorun = gkTek(S.filter(r => /^(kopuk|ariza|geride)$/.test(r.d[0]) || r.o._dis).map(r => r.o)).length,
    hucre = (n, ad, ton) =>
      '<div class="gosterge kucuk' +
      (ton ? ' ' + ton : '') +
      '"><span class="gosterge-sayi">' +
      n +
      '</span><span class="dipnot">' +
      ad +
      '</span></div>';
  htmlYaz(
    $('kdOzet'),
    hucre(nA || S.length, nA ? 'Araç' : 'Kişi') +
      hucre(say('yolda'), 'Yolda') +
      hucre(say('mola'), 'Mola') +
      hucre(sorun, 'Sorunlu', sorun ? 'tehlike' : '')
  );
  const L_ = $('kdListe'),
    ic = S.map(kdSatirHtml),
    anah = S.map(r => kdAnahtar(r.o)).join('\n');
  sinifYaz(L_, 'uzun', S.length > 30);
  if (L_._anah !== anah) {
    L_._anah = anah;
    L_.innerHTML = S.map((r, i) => '<div class="satir kon-arac" data-arac="' + esc(kdAnahtar(r.o)) + '">' + ic[i] + '</div>').join('');
    [...L_.children].forEach((x, i) => (x._hy = ic[i]));
  } else [...L_.children].forEach((x, i) => htmlYaz(x, ic[i]));
}
// Konvoy durumu penceresindeki dokunuşlar (tek dinleyici). Araca (ya da canlı konum paylaşan kişiye) dokununca ayrıntısı açılır;
// ana konvoyun satırı haritada gösterilir
function kdTik(e) {
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'davet') return aracDavet();
  if (is === 'hm') return hxAc();
  if (is === 'hz') return hzEkranAc();
  if (is === 'aracim') return aracimAc();
  if (is === 'yenile') {
    AR.hata = false;
    AR.okundu = false;
    kdCiz();
    araclarOku();
    return;
  }
  const s = b.closest('[data-arac]'),
    r = s && KD.S.find(x => kdAnahtar(x.o) === s.dataset.arac);
  if (!r) return;
  if (is === 'sor') {
    if (b.disabled) return;
    b.disabled = true;
    durumSor(r.o).finally(() => (b.disabled = false));
  } else if (is === 'goster') {
    if (!r.o.ana) kdDetayAc(r.o);
    else if (r.o.ll) {
      pencereKapat('ovKd');
      aracHaritadaGoster(r.o.ll);
    }
  }
}
// Listeden açılan araç ayrıntısı (620) listenin üstünde açılır; kapanınca listeye dönülür. Ayrıntıda "Haritada göster" ya da
// "Mesaj yaz" seçilince liste de kapanır: harita ya da mesajlar görünsün
function kdDetayAc(o) {
  aracDetay(o);
  const d = $('ovAracD');
  if (!d || d._kd) return;
  d._kd = 1;
  d.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-is="goster"], [data-is="mesaj"]');
    if (b && pencereAcikMi('ovKd')) pencereKapat('ovKd');
  });
}
// Araca (ya da ana konvoya) "durumunu bildir" iletisi gönderir: aracın şifreleme anahtarı biliniyorsa yalnız ona, yoksa herkese
async function durumSor(o) {
  if (!hesapVar()) {
    toast('Mesaj için hesabınızla giriş yapın');
    return;
  }
  const met = '❓ DURUM SORULUYOR – ' + (o.plaka || 'Araç') + ': Konumunuzu ve durumunuzu bildirin.';
  let kime = '';
  try {
    if (o.c && !o.ana) {
      await kisiYenile();
      if (MS.kisi && MS.kisi[o.c] && MS.kisi[o.c].pub) kime = o.c;
    }
  } catch (_) {}
  const ok = await msjGonder(met, kime);
  toast(ok ? 'Durum soruldu: ' + (o.plaka || 'araç') + (kime ? ' (özel)' : '') : 'Gönderilemedi, bağlantıyı kontrol edin');
}
const KD_OLAY = { '🚛': ['kamyon', 'uyari'], '📡': ['wifi-yok', 'tehlike'], '🛑': ['rota', 'tehlike'] };
// Araç haberini olay akışına yazar (son 30'u, telefonda saklanır)
function kdOlay(metin, simge, ton) {
  KD.ol = KD.ol.slice(-29).concat([[Date.now(), metin.replace(/\.$/, ''), simge, ton]]);
  store.set('it_kdOl', KD.ol);
}
// Sakin uyarı: her olay için yalnız bir kez (sinyal kaybı, rota dışında uzun duruş, geride kalan araç). Ana ekranda şerit, art arda
// gelenler sırayla; uygulama arka plandaysa ve izin varsa sistem bildirimi (bildirimde olayın simgesi korunur). olay: olay akışındaki yazı,
// şeritteki kişiye söylenmişse ("… 2 km arkanızda")
function kdUyar(anah, simge, metin, olay) {
  if (KD.uy[anah]) return;
  kdOlay(olay || metin, ...KD_OLAY[simge]);
  KD.uy[anah] = Date.now();
  const T0 = Date.now() - 24 * 3600e3;
  Object.keys(KD.uy).forEach(k => {
    if (KD.uy[k] < T0) delete KD.uy[k];
  });
  store.set('it_kdUy', KD.uy);
  const el = $('kdUy');
  if (!el) return;
  if (!el._kd) {
    el._kd = 1;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-is]');
      if (!b) return;
      if (b.dataset.is === 'goster') KD.sira = []; // hepsi listede yazar
      kdUyIleri();
      if (b.dataset.is === 'goster') kdAc();
    });
  }
  KD.sira.push({ anah, metin, t: Date.now() });
  if (!KD.uyA) kdUyIleri();
  try {
    titret(120);
  } catch (_) {}
  try {
    if (document.hidden && window.Notification && Notification.permission === 'granted' && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(r =>
        r.showNotification('HİSAR – Konvoy durumu', { body: simge + ' ' + metin, icon: 'icon-192.png', tag: 'kd-' + anah })
      );
  } catch (_) {}
}
/* Sıradaki haberi şeride yazar, yoksa şeridi kaldırır. Haber bir dakika durur, arkasında bekleyen varsa yirmi saniye; telefon kilitliyken
   süresi işlemez, on dakikadan eskisi gösterilmez */
function kdUyIleri() {
  const x = KD.sira.shift(),
    el = $('kdUy'),
    eski = () => Date.now() - x.t > 10 * 60000;
  let sn = 60;
  clearInterval(KD.uyT);
  if (x && eski()) return kdUyIleri();
  KD.uyA = x ? x.anah : '';
  if (x) {
    htmlYaz(
      el,
      '<span>' +
        esc(x.metin) +
        '</span><button type="button" data-is="goster">Göster</button><button type="button" data-is="kapat" aria-label="Uyarıyı kapat">' +
        ik('kapat') +
        '</button>'
    );
    KD.uyT = setInterval(() => {
      if (!document.hidden) sn -= 5;
      if (sn <= (KD.sira.length ? 40 : 0) || eski()) kdUyIleri();
    }, 5000);
  }
  gizle(el, !x);
}
// Konusu kalmayan haberi kaldırır (yetişen araç, 632)
function kdUySil(anah) {
  KD.sira = KD.sira.filter(x => x.anah !== anah);
  if (KD.uyA === anah) kdUyIleri();
}
/* Konvoy durumunu denetler: açık listeyi yeniler (araç telefonunda da); izleyen telefonda sessiz kalan ya da rota dışında uzun duran araç
   için uyarı verir (araç telefonuna ve biten intikalde uyarı yok). Susan araçlar tek haberdedir; aynı araçtaki öbür telefondan (ana
   araçta yürütenden) konum geliyorsa araç susmuş değildir. İki saatten eski satır yalnız bu intikalde konvoyla birlikte görülmüş araçta
   sayılır (gece kalınan yerde kalan). Kendi bağlantısı kesik olan ya da uykudan yeni uyanan telefonda satırların hepsi eskidir, önce
   okur. Kayıt aracındır (gkKim), aynı suskunlukta bir kez söylenir: ana aracın takibi başka telefona geçince satırı değişir */
function kdKontrol() {
  try {
    if (pencereAcikMi('ovKd')) kdCiz();
    if ((AR.w != null && watchId == null) || arsivMi()) return;
    const an = Date.now(),
      anah = o => gkAnah(o, 'k'),
      L_ = gkTek((AR.L || []).concat(gkAnaSusan() || [])),
      sus =
        an - AR.okT < 90000
          ? L_.filter(o => aracSustu(o) && !o._ana && !(KD.uy[anah(o)] > o.t) && (an - o.t < 2 * 3600e3 || gkVar(o, 'y')))
          : [];
    if (sus.length) {
      const ne = sus.every(o => gkUyur(o)) ? 'konvoy kalktığından beri konum gelmiyor.' : '',
        o = sus[0];
      sus.forEach(x => (KD.uy[anah(x)] = an));
      delete KD.uy[anah(o)]; // şeridi açan yazar
      kdUyar(
        anah(o),
        '📡',
        sus.length > 1
          ? sus.length + ' araçtan ' + (ne || 'konum gelmiyor.')
          : (o.plaka || 'Araç') + ' – ' + (ne || sureDir(an - o.t) + ' konum gelmiyor.')
      );
    }
    L_.forEach(o => {
      const d = KD.dur[o.c];
      if (o._dis && d && o.sp <= 1.5 && kdDurus(o) >= 15 * 60000 && an - o.t < 10 * 60000)
        kdUyar(o.c + ':d:' + d.t0, '🛑', (o.plaka || 'Araç') + ' güzergah dışında ' + sureDir(kdDurus(o)) + ' duruyor.');
    });
    // konvoydan hiç konum gelmiyorsa üstteki bant yazar ("Konum yok · Son konum …", 100): ayrıca şerit çıkmaz
  } catch (_) {}
}
setInterval(() => {
  if (!document.hidden) kdKontrol();
}, 15000);
