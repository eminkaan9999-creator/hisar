/* ===== Asistan: komutların işlenmesi, dinleme ve yapay zekâ sohbeti =====
   Önce yerel komut tanıma (asistanAnla) çalışır; yalnız tanınmayan sözler sunucudaki yapay zekâya gider.
   Yapay zekânın cevabındaki yan etkili komutlar (mesaj, bildirim, mola, geçiş…) kullanıcı onaylamadan yapılmaz. */
const YZ = { var: null, t: 0, gecmis: [] };
/* yapay zekâdan gelince kullanıcıya sorulan (yan etkili) işlemler */
const AS_YZ_ONAY = new Set([
  'mesaj',
  'kisiMesaj',
  'bildir',
  'molaVer',
  'konakla',
  'kalkis',
  'molaBit',
  'gecildi',
  'notGonder',
  'sesliMesaj',
  'katman',
  'hatirlatIptal',
  'yolaCik',
  'intikalDur',
  'izleBirak',
  'konumGonder'
]);
// Sunucuda yapay zekâ var mı (başarılı cevap bir saat saklanır; ağ ya da sunucu hatası saklanmaz)
async function yzDurum(signal) {
  if (YZ.var != null && Date.now() - YZ.t < 3600e3) return YZ.var;
  const r = await fetch(SB + '/functions/v1/asistan', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
    body: JSON.stringify({ islem: 'durum' })
  });
  /* geçici sunucu hatası "yapay zekâ yok" diye bir saat saklanmasın: hata olarak gösterilir */
  if (!r.ok) throw { durum: r.status };
  const j = await r.json();
  YZ.var = !!(j && j.var);
  YZ.t = Date.now();
  return YZ.var;
}
// Yapay zekânın kullanıcıya hitabı: rütbeliyse "Komutanım", değilse adı
function yzHitap() {
  try {
    const h = store.get('it_hesap') || {},
      p = h.profil || {};
    const sub = /(Asteğm|Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Astsb)/i.test((p.rutbe || '') + ' ' + (h.ad || ''));
    // kişinin adı dış yapay zekâ hizmetine gönderilmez (panelde "ad söylemeyin" yazıyor); yalnız rütbeliye hitap
    return sub ? 'Komutanım' : '';
  } catch (_) {
    return '';
  }
}
// Yapay zekâya giden bağlam: yalnız adsız durum sayıları (isim, plaka, yer adı ve güzergah gönderilmez)
function yzBaglam() {
  const b = {
    saat: new Date().toLocaleString('tr-TR', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'long' }),
    hitap: yzHitap()
  };
  try {
    b.hiz_kmsa = Math.round(+($('nhV') && $('nhV').textContent) || 0);
  } catch (_) {}
  try {
    if (asIntikalVar()) {
      const n = onNokta();
      b.intikal = { kalan_km: Math.round((WPD[WPD.length - 1] - prog) / 1000), tahmini_varis: saatGun(eta(ORD.length - 1)) };
      b.intikal.kalan_km = Math.round(kalanYol(WPD[last()]) / 1000); // ekrandaki kalan yol (güzergah dışındayken de)
      if (n >= 0) b.intikal.siradaki = { kalan_km: Math.round(asNoktayaKalan(n) / 1000), saat: saatGun(eta(n)) };
      const ym = yolMola();
      if (ym && ym.kon) b.intikal.konaklama = konakYazi(ym);
      else if (ym) b.intikal.mola_dk = Math.round((Date.now() - ym.ts) / 60000);
    } else b.intikal = 'aktif intikal yok';
  } catch (_) {}
  try {
    const L_ = ((AR && AR.L) || []).filter(o => o.tur !== 'kisi');
    if (L_.length)
      b.konvoy = L_.slice(0, 40).map(o => ({
        hiz: o.sp != null ? Math.round(o.sp * 3.6) : null,
        son_dk: o.t ? Math.round((Date.now() - o.t) / 60000) : null
      }));
  } catch (_) {}
  try {
    const hv = $('hava');
    if (hv && hv.textContent.trim())
      b.hava = String(hv.dataset.metin || hv.textContent)
        .split('\n')[0]
        .trim()
        .slice(0, 140);
  } catch (_) {}
  return b;
}
// Ağsız kısa sohbet cevapları (selam, teşekkür, şaka…); tanımazsa null
function yerelSohbet(ham) {
  const s = asKatla(ham),
    h = yzHitap(),
    saat = new Date().getHours(),
    sel = h ? h + ', ' : '';
  let durum = '';
  try {
    if (asIntikalVar()) {
      const n = onNokta();
      if (n >= 0) durum = ' Konvoy yolda; sıradaki nokta ' + ad(n) + ', ' + asKm(asNoktayaKalan(n)) + ' kaldı.';
    }
  } catch (_) {}
  if (/gunaydin/.test(s)) return 'Günaydın ' + (h || '') + '. Hayırlı bir gün olsun.' + durum;
  if (/iyi aksamlar|iyi geceler/.test(s)) return 'İyi akşamlar ' + (h || '') + '.' + durum;
  if (/tesekkur|sag ol|eyvallah/.test(s)) return 'Rica ederim ' + (h || '') + ', her zaman buradayım.';
  if (/kimsin|adin ne/.test(s)) return 'Ben HİSAR Asistan. Konvoyu takip eder, sorularınızı cevaplar, mesaj ve bildirimlerinizi iletirim.';
  if (/saka|fikra/.test(s)) return 'Konvoyda en hızlı haber, telsizden önce kantine ulaşır derler. Ben ikisinden de önce size ulaşırım.';
  if (/ne haber|naber|nbr|nasilsin|nasil gidiyor|merhaba|selam|sohbet|konusalim|canim sikildi/.test(s))
    return (
      (saat >= 5 && saat < 11 ? 'Günaydın ' : '') +
      sel +
      'iyiyim, teşekkür ederim. Siz nasılsınız?' +
      (durum || ' Şu an aktif bir intikal görünmüyor; isterseniz hızlı konvoy kurabilirim.')
    );
  return null;
}
// Komutun kullanıcıya gösterilen adı (yapay zekâ önerisinde ve onay kartında)
function asIsAdi(k) {
  const tirnak = t => '“' + String(t || '').slice(0, 160) + '”';
  switch (k.tip) {
    case 'mesaj':
      return 'Konvoya mesaj gönder: ' + tirnak(k.metin);
    case 'kisiMesaj':
      return (k.hedef || 'Kişi') + ' kişisine mesaj gönder: ' + tirnak(k.metin);
    case 'bildir':
      return 'Komutana ve konvoya “' + k.etiket + '” bildirimi gönder';
    case 'molaVer':
      return 'Mola başlat';
    case 'ugra':
      return (k.sil ? 'Mola yerini ya da durağı kaldır' : k.ne === 'durak' ? 'Durak ekle' : 'Mola yeri bul') + (k.yer ? ': ' + k.yer : '');
    case 'konakla':
      return 'Konaklama yaz' + (k.yer ? ': ' + k.yer : '') + (k.kalk ? ', kalkış ' + saatGun(k.kalk) : '');
    case 'kalkis':
      return 'Kalkış saatini yaz: ' + saatGun(k.kalk);
    case 'molaBit':
      return (konaklama() ? 'Konaklamayı' : 'Molayı') + ' bitir, yola devam et';
    case 'gecildi':
      return 'Sıradaki kontrol noktasını geçildi işaretle';
    case 'notGonder':
      return 'Bilgi notunu paylaş';
    case 'sesliMesaj':
      return 'Sesli mesaj kaydını başlat';
    case 'katman':
      return 'Haritayı ' + (k.a === 'gece' ? 'gece' : k.a === 'uydu' ? 'uydu' : 'sokak') + ' görünümüne çevir';
    case 'hatirlatIptal':
      return 'Hatırlatmayı sil';
    case 'sonraki':
      return 'Sıradaki nokta';
    case 'kalan':
      return 'Kalan yol';
    case 'varis':
      return 'Varış saati';
    case 'hiz':
      return 'Hız';
    case 'hava':
      return 'Hava durumu';
    case 'yolSoru':
      return 'Yolda bildirilenler';
    case 'yer':
      return 'En yakın ' + asKatAd(k.kat || '');
    case 'konvoy':
      return 'Konvoy durumu';
    case 'oneri':
      return 'Öneri';
    case 'hatirlat':
      return 'Hatırlatma kur';
    case 'notHazirla':
      return 'Bilgi notunu aç';
    case 'notOku':
      return 'Bilgi notunu oku';
    case 'brifing':
      return 'Özet';
    case 'mesajOku':
      return 'Son mesajları oku';
    case 'harita':
      return k.is === 'yak' ? 'Haritayı yakınlaştır' : k.is === 'uzak' ? 'Haritayı uzaklaştır' : 'Haritayı konuma ortala';
    case 'geride':
      return 'Geride kalanlar';
    case 'konvoyNerede':
      return 'Konvoyun yeri';
    case 'yolTarifi':
      return k.hedef + ' için yol tarifi';
    case 'uzaklik':
      return k.hedef + ' uzaklığı';
    case 'aracNerede':
      return k.hedef + ' nerede';
    case 'molaSoru':
      return 'Mola durumu';
    case 'hizSinir':
      return 'Hız sınırı';
    case 'gunes':
      return 'Gün batımı ve doğumu';
    case 'saat':
      return 'Saat';
    case 'ytBitir':
      return 'Yol tarifini kapat';
    case 'guzSil':
      return 'Güzergahı sil';
    case 'gecmis':
      return 'Geçmiş intikaller';
    case 'yardim':
      return 'Komutları say';
    case 'ozellik':
      return ozsAd(k.L[0]) + (k.ne === 'kapat' ? ' · kapat' : ' · aç');
    case 'yolaCik':
      return k.yt ? 'Yol tarifini başlat' : 'İntikali başlat';
    case 'intikalDur':
      return 'İntikali durdur';
    case 'izleBirak':
      return 'Konvoyu izlemeyi bırak';
    case 'donusSoru':
      return 'Sıradaki dönüş';
    case 'tekrar':
      return 'Son sözü yinele';
    case 'yolFark':
      return 'Yol farkı';
    case 'yerim':
      return k.rakim ? 'Rakım' : 'Koordinat';
    case 'konumGonder':
      return 'Konumunuzu gönder' + (k.hedef ? ': ' + k.hedef : '');
  }
  return '';
}
// Yapay zekâ isteğinin hatasını kullanıcıya söylenecek cümleye çevirir: [başlık, açıklama]
function yzHataMetni(e) {
  const d = (e && e.durum) || 0;
  if (e && e.zaman)
    return ['Cevap gecikti', 'Yapay zekâ zamanında cevap vermedi. Biraz sonra yeniden sorun; komutları yine kullanabilirsiniz.'];
  if (!d) return ['Bağlantı yok', 'Yapay zekâya ulaşılamadı. İnternet bağlantınızı kontrol edin; komutları yine kullanabilirsiniz.'];
  if (d === 401) return ['Oturum doğrulanamadı', 'Yapay zekâ için oturumunuz doğrulanamadı. Hesabınıza yeniden giriş yapın.'];
  if (d === 403) return ['Yetki yok', 'Bu kurulumda yapay zekâ kullanılamıyor. Komutları yine kullanabilirsiniz.'];
  if (d === 429) return ['Çok sık soruldu', 'Kısa sürede çok soru soruldu. Birkaç dakika sonra yeniden deneyin.'];
  return ['Cevap alınamadı', 'Yapay zekâ şu an cevap vermiyor. Komutları yine kullanabilirsiniz.'];
}
// Tanınmayan söz: yapay zekâya sorulur (kapalıysa, çevrimdışıysa ya da hesap yoksa yerel cevap verilir)
async function asYZ(ham) {
  const yerel = yerelSohbet(ham),
    anlamadim = 'Bunu anlayamadım. Örneğin “sıradaki nokta”, “en yakın benzinlik” ya da “ne zaman varırız” diyebilirsiniz.';
  if (store.get('it_yzKapali')) return asKonus(yerel || anlamadim + ' Yapay zekâ ile sohbet kapalı.', 8);
  if (navigator.onLine === false)
    return asKonus(
      yerel || 'İnternet bağlantısı yok; soru yapay zekâya gönderilemedi. Komutları yine kullanabilirsiniz.',
      6,
      yerel ? null : { tur: 'hata', baslik: 'Bağlantı yok' }
    );
  if (!hesapVar() || !(CFG && CFG.c))
    return asKonus(yerel || 'Yapay zekâ ile sohbet için hesabınızla giriş yapın. Komutları yine kullanabilirsiniz.', 8);
  const ac = new AbortController(),
    bb = asBalon('bekle', 'Düşünüyorum…');
  let zaman = false,
    j,
    durum = 0;
  const zt = setTimeout(() => {
    zaman = true;
    ac.abort();
  }, 11000);
  AS.yzAc = ac;
  AS.yzBekle = true;
  asDurumYaz();
  try {
    if (!(await yzDurum(ac.signal))) j = { yok: 1 };
    else {
      const k = await pushKimlik(),
        h = store.get('it_hesap') || {};
      const r = await fetch(SB + '/functions/v1/asistan', {
        method: 'POST',
        signal: ac.signal,
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({
          kanal: k && k.kanal,
          jeton: k && k.jeton,
          c: h.c,
          oturum: store.get('it_oturum'),
          mesaj: ham,
          gecmis: YZ.gecmis.slice(-8),
          baglam: yzBaglam()
        })
      });
      durum = r.status;
      j = await r.json().catch(() => null);
      if (!r.ok || !j) throw { durum: durum || 500 };
    }
  } catch (e) {
    j = null;
    durum = (e && e.durum) || 0;
  } finally {
    clearTimeout(zt);
    if (AS.yzAc === ac) AS.yzAc = null;
    AS.yzBekle = false;
    bb.remove();
    asDurumYaz();
  }
  if (!asTurGecerli()) return; /* kullanıcı pencereyi kapattı ya da yeni soru sordu */
  if (j && j.yok) {
    YZ.var = false;
    YZ.t = Date.now();
    return asKonus(yerel || anlamadim, 8);
  }
  if (!j || typeof j.cevap !== 'string' || !j.cevap.trim()) {
    if (yerel) return asKonus(yerel, 6);
    const [baslik, metin] = yzHataMetni({ durum, zaman });
    return asKonus(metin, 6, { tur: 'hata', baslik });
  }
  const cevap = j.cevap.trim().slice(0, 1500),
    komut = typeof j.komut === 'string' ? j.komut.trim().slice(0, 200) : '';
  YZ.gecmis.push({ r: 'k', t: ham }, { r: 'a', t: cevap });
  if (YZ.gecmis.length > 16) YZ.gecmis.splice(0, YZ.gecmis.length - 16);
  const k2 = komut ? asistanAnla(komut) : null,
    gecerli = !!k2 && !['bilinmiyor', 'sohbet', 'bos', 'olmaz', 'sonraya'].includes(k2.tip);
  // yapay zekânın önerdiği iş bir hâli değiştiriyorsa ("canlı konumu aç") sorulur, ekran açıyorsa sorulmaz (772)
  if (gecerli && (AS_YZ_ONAY.has(k2.tip) || (k2.tip === 'ozellik' && OZS_DEGISEN.includes(k2.L[0])))) {
    asOnaySor(k2, komut, asIsAdi(k2));
    return asKonus(cevap + (AS.sesli ? ' Onaylıyor musunuz?' : ''), 0, { tur: 'yz' });
  }
  const tamam = await asKonus(cevap, null, { tur: 'yz', komut: gecerli ? asIsAdi(k2) : '' });
  if (gecerli && tamam && asTurGecerli()) return asistanYap(k2, komut);
}
// Rehberde kişiyi arar; bulamazsa rehberi bir kez yeniler (yeni katılan kişi için) ve yeniden arar
async function asRehberdeBul(hedef) {
  let h = null,
    yenilendi = false;
  // yalnız "komutan": konum bildirimi için seçilen kişi (486); makamı ya da adı da söylendiyse ("tabur komutanı", "Murat komutan") rehberdeki
  const kb = /^komutan\w*$/.test(asSade(hedef)) && kbKime();
  if (kb && kb.c && kb.ad) return kb;
  try {
    if (!MS.kisi || !Object.keys(MS.kisi).length) {
      await kisiYenile();
      yenilendi = true;
    }
    h = asKisiBul(hedef);
    if (!h && !yenilendi) {
      await kisiYenile();
      h = asKisiBul(hedef);
    }
  } catch (_) {}
  return h;
}
/* "En yakın hastane / benzinlik / eczane": yer listesi telefondadır (516), konum hiçbir yere gitmez. Önümüzde yol varsa o yolun üstündeki ilk
   yer söylenir (v261, kullanıcının isteği), pencere açılmaz: harita sürücünün önünde kalır. Yol yoksa en yakına yol tarifi açılır */
// Kategorinin söylenişi: "benzinlik", "karakol"
function asKatAd(kat) {
  const k = KAT.find(x => x[1] === kat);
  return kat === 'Benzinlik' || !k ? kat.toLocaleLowerCase('tr-TR') : katTekil(k);
}
async function asYakinYerel(kat, ham) {
  const i = KAT.findIndex(x => x[1] === kat),
    ad_ = asKatAd(kat),
    acil = /Hastane|Polis/.test(kat),
    ll = await asBenLL();
  if (!asTurGecerli() || i < 0) return;
  if (!ll) return asKonumYok();
  asKonus('En yakın ' + ad_ + ' aranıyor…', 0, { ara: true });
  let S = null,
    y = null;
  try {
    // yolda değilken sorulan hastane, karakol güzergahtaki değil en yakındakidir
    S = await katBul(i, acil && watchId == null && AR.w == null && !YT.nav);
    // yolda kuş uçuşu en yakını da bilinsin: yolun üstündeki çok uzaktaysa o da söylenir
    y = !S.yol ? S.L[0] : !S.L.length || acil ? (await yvYakin(ll, KAT[i][2], 1))[0] : null;
  } catch (_) {
    if (asTurGecerli()) return asKonus('Yer listesi indirilemedi. Bağlantınızı kontrol edip yeniden sorun.');
  }
  if (!asTurGecerli()) return;
  const sonYer = (S.yol && S.L[0]) || y;
  if (sonYer) AS.sonYer = { ll: sonYer.ll, ad: poiAd(sonYer), t: Date.now() }; // "oraya uğrayalım" (776)
  const yakini = y && 'En yakın ' + ad_ + ': ' + poiAd(y) + ', kuş uçuşu ' + asKm(y.uz) + ' uzakta.';
  if (S.yol) {
    const p = S.L[0];
    if (!p) return asKonus('Kalan yolda kayıtlı ' + ad_ + ' yok.' + (yakini ? ' ' + yakini : ''));
    const m = Math.abs(p.d - S.yol.a);
    // hizasındaysak "0 metre ileride" denmez; yoldan içerideyse "hemen yanınızda" da denmez
    const yeri = [
      m >= 30 ? asKm(m) + (p.d < S.yol.a ? ' geride' : ' ileride') : p.off > 300 ? '' : 'hemen yanınızda',
      p.off > 300 ? 'yoldan ' + asKm(p.off) + ' içeride' : p.off < 15 ? '' : p.yan < 0 ? 'yolun solunda' : 'yolun sağında'
    ];
    return asKonus(
      (acil ? 'Yolunuzdaki en yakın ' : 'Yolunuzdaki ilk ') +
        ad_ +
        ': ' +
        poiAd(p) +
        ', ' +
        yeri.filter(Boolean).join(', ') +
        '.' +
        (yakini && y.uz < m / 2 ? ' ' + yakini : '')
    );
  }
  if (!y) return asKonus('Kayıtlı ' + ad_ + ' bulunamadı.');
  if (!yerKapiAcik('bYt')) return asKonus(yakini);
  asKapat();
  try {
    ytAc({ ad: poiAd(y), ll: y.ll });
  } catch (_) {}
  return AS.sesli && YT.acik && !YT.nav
    ? asYtSor(ham, asKonus(yakini, 6, { penceresiz: true }))
    : asKonus(yakini + ' Yol tarifi açılıyor.', 6, { penceresiz: true });
}
// Kayda geçen iş (geçiş, mola) mesajdaki gibi geri sayımla yapılır: yanlış anlaşıldıysa "İptal"
function asOnceSay(is, k, ham) {
  asKonus(is + '. Vazgeçmek için İptal düğmesine dokunun.', 0);
  asBekleBaslat(is, 5, () => asistanYap(Object.assign({}, k, { onayli: true }), ham));
  AS.bekle.is = k;
}
// Sıradaki n noktasına kalan yol (m): ekrandaki bantla aynı (100 bantYol); güzergah dışındayken planın metresi yanlıştı (v259)
function asNoktayaKalan(n) {
  return n === onNokta() && bantYol != null ? bantYol : Math.max(0, WPD[n] - prog);
}
/* Adı söylenen iş yeri buradan uzaktaysa ("Ilgaz'da konaklayacağız") adı; yakındaysa, bilinmiyorsa ya da söylenmediyse ''. Güzergah noktası 3 km,
   ilçe 15 km öteden uzaktır */
function asUzakYer(yer) {
  const n = yer ? asNoktaBul(yer) : -1,
    s = asSade(yer),
    x = yer && n < 0 && ilceListe().find(i => asSade(i.ad) === s),
    ben = lastFix || aracYeri();
  if (n > 0) return asNoktayaKalan(n) > 3000 ? ad(n) : '';
  return x && ben && hav(ben, [x.la, x.lo]) > 15000 ? x.ad : '';
}
/* Söylenen konaklama burada mı başlıyor (true), ilerideki gece mi: "burada" dendiyse, söylenen yer yakındaysa (olmakta olan iş için 30 km),
   araç dururken yer söylenmediyse ya da olan iş anlatılıyorsa ("konaklıyoruz") burasıdır. Araç giderken söylenen "konaklayacağız" geceyi
   anlatır: önceden ilk kırmızı ışıkta konaklama başlıyordu. Bilinmeyen yer ("misafirhanede kalacağız") akşam burası, gündüz ilerisidir */
function asKonakBurada(k, surer) {
  if (k.burada) return true;
  const gider = benimHareket().sp > 4,
    n = k.yer ? asNoktaBul(k.yer) : -1,
    x = k.yer && n < 0 && ilceListe().find(i => asSade(i.ad) === asSade(k.yer)),
    ben = lastFix || aracYeri(),
    uz = n > 0 ? asNoktayaKalan(n) : x && ben ? hav(ben, [x.la, x.lo]) : null,
    sa = new Date().getHours();
  if (!k.yer) return !!(surer || k.simdi || !gider);
  if (uz != null) return uz < (k.simdi ? 30000 : n > 0 || gider ? 3000 : 15000);
  return !!k.simdi || (!gider && (sa >= 18 || sa < 5));
}
/* Konaklama söylendi ama burada başlamıyor (yola çıkılmadı, söylenen yer ileride, "yarın Ilgaz'da konaklayacağız"): gece planlanır (252).
   Güzergahın noktası geri sayımla yazılır; başka yer plan penceresinde seçili gelir, yer söylenmediyse orada seçilir. no: noktanın sırası biliniyorsa.
   Planlanamıyorsa 0 */
function asKonakPlan(k, ham, no) {
  if (!konakPlanlanir()) return 0;
  const n = no || (k.yer ? asNoktaBul(k.yer) : -1),
    s = k.kalk ? hm(k.kalk) : konakPlanSaat() ? CFG.n.ks : '',
    soz = ': ' + (n > 0 ? ad(n) : '') + (s ? ', kalkış saat ' + s : '') + '.',
    // plan yalnız saati tutar; birden çok gecede kalkış günü konaklama başlarken seçilir
    gun = k.gece ? ' Kalkış gününü konaklama başlarken seçin.' : '';
  if (n === last()) return asKonus(ad(n) + ' varış noktası, intikal orada biter; konaklama yazılmadı.');
  if (konakAday().includes(n)) {
    if (!k.onayli) return asOnceSay('Konaklama planlanacak' + soz.slice(0, -1), k, ham) || 1;
    // orada zaten bir gece planlıysa yalnız kalkışı değişir
    return konakPlanYaz({ k: n }, s, konakPlanlari().includes(n) ? n : undefined).then(ok =>
      asKonus(ok ? 'Konaklama planlandı' + soz + gun : 'Konaklama planlanamadı; güzergah az önce değişti.')
    );
  }
  return asKonakSec(k.yer, s, gun);
}
// Plan penceresini söylenen yer seçili açar: ilçe, yoksa aramada bulunan yer ("Kuyubaşı köyünde konaklayacağız"); türü söylenen ("otelde") aranmaz
async function asKonakSec(yer, s, gun) {
  const i = yer && ilceListe().find(x => asSade(x.ad) === asSade(yer)),
    y = i ? { ad: i.ad, ll: [i.la, i.lo] } : yer && !AS_YER_TUR.test(asSade(yer)) ? await asYerBul(yer) : null;
  if (!asTurGecerli()) return;
  asKapat();
  konakPlanAc({ yer: y, s });
  return asKonus((y ? 'Yeri ve kalkış saatini kontrol edip kaydedin.' : 'Gece kalınacak yeri seçin.') + gun, 5, { penceresiz: true });
}
// Sonraya bırakılan mola ve konaklama: o zaman ne söyleneceği
const asSonraSoz = (kon, yer) =>
  (yer ? yer + ' noktasına varınca' : kon ? 'Konaklama yerine varınca' : 'Mola vereceğiniz zaman') +
  (kon ? ' “burada konaklayacağız” deyin.' : ' “mola ver” deyin.');
// Güzergahta adı ("Ilgaz"), sırası ("YKN-2") ya da yeri ("sıradaki nokta") söylenen, geçilmemiş nokta (-1: yok)
function asNoktaBul(ad_) {
  const s = asSade(ad_),
    no = /^ykn ?(\d+)$/.exec(s);
  if (no) return ORD.findIndex((_, i) => i > 0 && !gecilen.has(i) && kod(i) === 'YKN-' + no[1]);
  if (s === 'siradaki nokta') return onNokta();
  let en = -1,
    es = 0.79;
  for (let i = 1; i < ORD.length; i++) {
    const p = gecilen.has(i) ? 0 : asBenzer(ad_, ad(i));
    if (p > es) {
      es = p;
      en = i;
    }
  }
  return en;
}
// Kalan yol, varış ve sıradaki nokta sorusuna yolun söyleyemeyeceği an: varıldı ya da konvoydan konum gelmiyor; yoksa boş
function asYolBitti() {
  if (varisVar() || gorVaris()) {
    const v = varisAni();
    return ad(last()) + ' noktasına varıldı' + (v ? ', ' + saatSoz(v) : '') + '.';
  }
  if (yerTaze()) return 'Konvoy yolda; güzergahı bu telefona daha gelmedi.';
  if (!yayinKesik()) return '';
  return (
    (takipDurdu() ? 'İntikal takibi durduruldu' : 'Konvoydan ' + sureDir(Date.now() - CS.taban.t) + ' konum gelmiyor') +
    '; son konum ' +
    saatSoz(CS.taban.t) +
    '.'
  );
}
/* Mola ve kalkış sorusunun yanıtı ("mola bitti mi", "ne zaman yola çıkıyoruz", "mola yerine ne kadar kaldı"); yer: önce sıradaki mola yeri;
   kon: konaklama soruldu ("gece nerede kalacağız") */
function asMolaDurum(yer, kon) {
  const saat = t => {
      const g = gunAdi(t);
      return (g ? g + ' ' : '') + 'saat ' + saatEk(t);
    },
    m = yolMola(),
    my = !kon && myYer(), // konvoya bildirilen mola yeri (455)
    kendisi = watchId != null ? ' Araç hareket edince kendiliğinden biter.' : '',
    sonraki = m && my && my.m > 1000 ? 'Sonraki mola yeri ' + auMolaSoz(my) + '.' : '';
  if (m && m.kon) return 'Konaklama sürüyor, ' + saat(m.ts) + ' başladı.' + (m.kalk ? ' Kalkış ' + saatSoz(m.kalk) + '.' : '');
  if (m)
    return [yer && sonraki, 'Mola sürüyor: ' + saat(m.ts) + ' başladı, ' + sureSoz(Date.now() - m.ts) + ' oldu.' + kendisi, !yer && sonraki]
      .filter(Boolean)
      .join(' ');
  const gece = konakPlani(),
    konak = gece
      ? 'Gece ' + ad(gece) + ' noktasında konaklanacak' + (konakPlanSaat() ? ', kalkış saat ' + CFG.n.ks : '') + '.'
      : kon && !EV.some(e => e.kon)
        ? 'Konaklama planlanmadı.'
        : '',
    kaldi = i => asKm(asNoktayaKalan(i)) + ' kaldı, tahmini varış ' + saatSoz(eta(i)) + '.';
  const bildirilen = my ? 'Mola yeri ' + auMolaSoz(my) + '.' : '',
    n = ORD.findIndex((_, i) => i > 0 && i < last() && mola(i) && !konakNoktasi(i) && !gecilen.has(i)),
    siradaki =
      my && !(n > 0 && WPD[n] < my.d)
        ? ''
        : n > 0
          ? 'Sıradaki mola yeri ' + kod(n) + ' ' + ad(n) + '; ' + kaldi(n)
          : yer && !konak
            ? 'Güzergahta mola yeri işaretli değil.'
            : '';
  // "mola yeri nerede" yola çıkmadan da yeri sorar (v270: "henüz hareket edilmedi" deniyordu)
  if (!syHareket() && !kon) return [bildirilen || (yer ? '' : 'Henüz hareket edilmedi.'), yer && siradaki, konak].filter(Boolean).join(' ');
  if (!syHareket()) return konak;
  if (kon && gece) return konak + ' ' + kaldi(gece);
  const son = EV.filter(e => e.t === 'mx' && e.bit && !molaCikista(e)).sort((a, b) => b.bit - a.bit)[0],
    L = [
      bildirilen,
      siradaki,
      konak,
      son ? 'Son ' + (son.kon ? 'konaklama ' : 'mola ') + saat(son.bit) + ' bitti.' : 'Henüz mola verilmedi.'
    ];
  if (!yer) L.unshift('Yoldasınız; ' + saat(syHareket()) + ' hareket edildi.');
  return L.filter(Boolean).join(' ');
}
// Tanınan komutu yapar ve sonucu söyler
async function asistanYap(k, ham) {
  const yok = 'Aktif bir intikal yok.';
  switch (k.tip) {
    /* yolda sorulanlar (774) */
    case 'donusSoru':
      return asDonusYap();
    case 'tekrar':
      return SES.dedi === '' ? asDonusYap() : asKonus(SES.dedi || 'Daha bir şey söylemedim.');
    case 'yolFark':
      return asKonus(asYolFarki());
    case 'yerim':
      return asYerimYap(k);
    case 'konumGonder':
      return asKonumGonder(k, ham);
    case 'sonraki': {
      if (!asIntikalVar()) return asKonus(asYtSoz(k) || yok);
      const b = asYolBitti(),
        n = onNokta(),
        g = k.gec && EV.filter(e => e.k > 0 && e.k < last() && e.t === 'gec' && gecilen.has(e.k)).sort((x, y) => y.k - x.k)[0];
      let t = !k.gec ? '' : g ? 'Son geçilen nokta ' + kod(g.k) + ' ' + ad(g.k) + ', ' + saatSoz(g.ts) + '. ' : 'Henüz nokta geçilmedi. ';
      if (b) return asKonus(t + b);
      if (n < 0) return asKonus(t + 'Geçilecek kontrol noktası kalmadı.');
      t += 'Sıradaki nokta ' + kod(n) + ' ' + ad(n) + '. ' + asKm(asNoktayaKalan(n)) + ' kaldı, tahmini varış ' + saatSoz(eta(n)) + '.';
      return asKonus(t);
    }
    case 'kalan': {
      const yt = asYtSoz(k); // başka bir yere yol tarifi yürüyorsa önce onunki, ardından süren intikalinki
      if (!asIntikalVar()) return asKonus(yt || asHazirSoz());
      const t = ad(last()) + ' varış noktasına ' + asKm(kalanYol(WPD[last()])) + ' yol kaldı. Tahmini varış ' + saatSoz(eta(last())) + '.',
        g = k.yari && !yt && !asYolBitti() ? intikalOzet().gid : 0; // "yolun yarısına geldik mi" (779)
      return asKonus((yt && yt + ' ') + (g > 1000 ? 'Şu ana kadar ' + asKm(g) + ' gidildi. ' : '') + (asYolBitti() || t));
    }
    case 'varis': {
      const yt = asYtSoz(k),
        yolda = !yt && (!asIntikalVar() || asNoktaBul(k.hedef) < 0) && (await auYolda(k.hedef));
      if (yolda) return asTurGecerli() ? asKonus(yolda) : null;
      if (!asIntikalVar() || (yt && k.hedef)) return asKonus(yt || asHazirSoz());
      if (yt) return asistanYap({ tip: 'kalan' }, ham);
      const b = asYolBitti();
      if (b) return asKonus(b);
      const n = k.hedef ? asNoktaBul(k.hedef) : last(),
        i = n > 0 ? n : last(),
        e = eta(i),
        m = konaklama();
      // konaklarken kalan süre yola çıkıştan sayılır (252)
      return asKonus(
        (n < 0 ? k.hedef + ' bu güzergahta yok. ' : '') +
          (n > 0 && n < last() ? ad(n) + ' için tahmini varış ' : 'Tahmini varış ') +
          saatSoz(e) +
          '. ' +
          (m
            ? i === last()
              ? 'Yola çıkınca yaklaşık ' + sureSoz(kalanSurus()) + ' sürer.'
              : 'Kalkış ' + saatSoz(yolaDevam()) + '.'
            : 'Yaklaşık ' + sureSoz(e - Date.now()) + ' sonra ' + ad(i) + '.')
      );
    }
    case 'hiz': {
      // izleyen komutanın değil, konvoyun hızı (v259); yol tarifi yürüten ya da yalnız giden telefonda kendininki
      const kendi = watchId != null || AR.w != null || YT.nav || (!CS.izle && Date.now() - GM.t < 60000);
      if (!kendi && !CS.izle) return asKonus('Takip açık değil.');
      if (!kendi && asYolBitti()) return asKonus(asYolBitti());
      const v = parseInt(($('nhV') || {}).textContent) || parseInt(($('kHiz') || {}).textContent) || 0;
      return asKonus((kendi ? 'Hızınız' : 'Konvoyun hızı') + ' saatte ' + v + ' kilometre.');
    }
    case 'hizSinir': {
      const h = hizSiniri();
      return asKonus(
        !h
          ? 'Bulunduğunuz yolun hız sınırı bilinmiyor.'
          : (h.kaynak === 'konvoy' ? 'Konvoyun hız sınırı' : 'Bu yolda aracınızın hız sınırı') +
              ' saatte ' +
              Math.round(h.v) +
              ' kilometre.'
      );
    }
    case 'saat':
      return asKonus(k.gun ? asTarihSoz() : 'Saat ' + hm(Date.now()) + '.');
    case 'onumde':
      return asOnumde(k);
    case 'cikisSoru':
      return asKonus(asCikisSoz());
    case 'vazgec':
      return asKonus('Tamam, göndermiyorum.', 3);
    case 'gunes': {
      const ll = await asBenLL(),
        an = Date.now();
      if (!ll) return asKonumYok();
      const b = gunOlaylari(ll[0], ll[1], an),
        y = gunOlaylari(ll[0], ll[1], an + 864e5);
      const yt = k.varis && YT.nav && asYtYer(''),
        v = yt ? yt.var : k.varis && asIntikalVar() && !asYolBitti() ? eta(last()) : 0;
      return asKonus(
        (v ? 'Tahmini varış ' + saatSoz(v) + '. ' : '') +
          'Gün batımı ' +
          saatSoz(an < b.bat ? b.bat : y.bat) +
          ', gün doğumu ' +
          saatSoz(an < b.dog ? b.dog : y.dog) +
          '.'
      );
    }
    /* soru, olumsuz ve ileriye dönük mola sözleri (v259): saat yazılmaz, durum söylenir */
    case 'molaSoru':
      if (k.yer && YT.nav && !asIntikalVar()) return asKonus(asYtSoz({ hedef: 'sıradaki durak' }) || 'Yolunuzda durak yok.');
      return asKonus(
        !asIntikalVar() && !konakPlani() && !(k.kon || k.yer ? WPD.length > 1 : myYer())
          ? yok
          : varisVar()
            ? asYolBitti()
            : asMolaDurum(k.yer, k.kon)
      );
    case 'olmaz': {
      if (k.ne === 'koru') return asKonus('Tamam, değiştirmiyorum.', 3); // "konaklamayı iptal etmeyin"
      if (k.ne === 'ses') return asKonus('Ses, telefonun yan düğmelerinden ayarlanır.', 4);
      const m = (k.ne === 'mola' || k.ne === 'konak') && asIntikalVar() && yolMola(),
        G = k.ne === 'konak' && konakPlanlanir() ? konakPlanlari() : [],
        n = k.yer ? asNoktaBul(k.yer) : k.burada && !konakYerinde(lastFix) ? 0 : konakPlani();
      if (k.ne === 'konak' && m && m.kon && !(k.yer && G.includes(n)))
        return asKonus('Konaklama sürüyor. Bitirmek için “yola devam” deyin.');
      // "konaklamayı iptal et", "Ilıca'da kalmayacağız": planlanan gece güzergahtan kalkar (252)
      if (G.includes(n)) {
        if (!k.onayli) return asOnceSay('Konaklama planı kaldırılacak: ' + ad(n), k, ham);
        const ok = await konakPlanYaz(null, '', n);
        return asKonus(ok ? 'Konaklama planı kaldırıldı.' : 'Konaklama planı kaldırılamadı; güzergah az önce değişti.');
      }
      if (k.ne === 'mola' && !m && auGuz() && myYer()) return asUgra({ tip: 'ugra', ne: 'mola', sil: 1 }, ham);
      if (G.length && k.yer)
        return asKonus('Gece ' + ad(G[0]) + ' noktasında konaklanacak; değiştirmedim. Kaldırmak için “konaklamayı kaldır” deyin.');
      return asKonus(
        'Tamam, ' +
          (m
            ? (m.kon ? 'konaklama' : 'mola') + ' sürüyor'
            : { mesaj: 'göndermiyorum', bildir: 'bildirim göndermiyorum', mola: 'mola yazmıyorum', konak: 'konaklama yazmıyorum' }[k.ne] ||
              'yapmıyorum') +
          '.',
        3
      );
    }
    case 'ugra':
      return asUgra(k, ham); // durak ve mola yeri (776)
    case 'sonraya': {
      if (k.haber) return asKonus('Şimdi göndermiyorum. Zamanı gelince yeniden söyleyin.', 4); // "varınca komutana haber ver"
      // "yarım saat sonra mola verelim": yolda oraya denk gelen tesis önerilir
      if (k.sonra && (auGuz() || YT.acik) && !yolMola()) return asUgra({ tip: 'ugra', ne: 'mola', sonra: k.sonra }, ham);
      const m = asIntikalVar() && yolMola(),
        p = k.kon && !(m && m.kon && !k.yer) && asKonakPlan(k, ham);
      if (p) return p;
      return asKonus(
        m && m.kon
          ? 'Konaklama sürüyor. Kalkış saatini yazmak için “sabah altıda çıkacağız” deyin.'
          : m
            ? asMolaDurum()
            : k.mola || k.kon
              ? asSonraSoz(k.kon, k.yer)
              : watchId != null
                ? 'İntikal zaten sürüyor.'
                : AR.w != null
                  ? 'İntikali, yürüten telefon başlatır.'
                  : k.gecti
                    ? 'İntikali başlatmak için “yola çık” deyin.' // "dün yola çıktık"
                    : 'Hareket edince “yola çık” deyin.'
      );
    }
    case 'guzSil':
      if (k.yt && YT.acik) return asistanYap({ tip: 'ytBitir' }, ham);
      if (PTS.length < 2) return asKonus('Silinecek güzergah yok.', 3);
      if (watchId != null) return asKonus('Önce süren intikali durdurun.', 3);
      if (gzIzlenir()) return asKonus('Konvoy yolda. Güzergah, intikal bitince silinebilir.', 3);
      if (!menuSatirAcik('bDuzenle')) return asKonus('Güzergahı silme yetkiniz yok.', 3); // yolda konvoy varsa gzSil söyler
      return (await asSoruluIs(gzSil)) && PTS.length < 2 ? asKonus('Güzergah silindi.', 3, { penceresiz: true }) : undefined;
    case 'gecmis': {
      gcBak(); // az önce biten intikal de sayılır (205)
      await gcListe();
      const n = gcGorunen().length;
      if (!n) return asKonus('Bu telefonda biten intikal kaydı yok.', 3);
      asKapat();
      await gcAc();
      return asKonus(n + ' intikal kayıtlı. Raporunu görmek istediğinize dokunun.', null, { penceresiz: true });
    }
    case 'ytBitir':
      if (k.sonra)
        return asKonus((YT.nav ? 'Yol tarifi varınca kendiliğinden biter. ' : '') + 'Şimdi kapatmak için “yol tarifini kapat” deyin.');
      if (!YT.acik) return k.yon ? asOzellikYap({ L: ['bYonT'], ne: 'kapat' }, ham) : asKonus('Açık yol tarifi yok.', 3);
      ytKapat();
      return asKonus('Yol tarifi kapatıldı.', 3);
    case 'yolSoru': {
      if ((YT.nav || (R.length > 1 && !varisVar() && (watchId != null || CS.izle))) && isrYolda()) return asKonus(asYolCevap(k.no));
      const ll = CS.izle && watchId == null ? asKonvoyLL() : await asBenLL();
      return ll ? asKonus(asYolCevap(k.no, ll)) : asKonumYok();
    }
    case 'hava': {
      if (!HAVA || !HAVA.l || !HAVA.l[0]) return asKonus('Hava bilgisi henüz alınamadı.');
      /* yerin adı: izleyende konvoyun, konumu bilinmeyen telefonda çıkış noktasının havasıdır; saatler önceki bilgi saatiyle söylenir (v259) */
      const cik = /^Çıkış yeri \((.+)\)$/.exec(HAVA.l[0].ad || ''),
        eski = Date.now() - HAVA.t > HAVA_ESKI ? ', ' + saatSoz(HAVA.t) + ' bilgisi' : '';
      let t =
        (watchId == null && CS.izle ? 'Konvoyun bulunduğu yerde ' : cik ? cik[1] + ' çıkış yerinde ' : 'Bulunduğunuz yerde ') +
        havaCumle(HAVA.l[0]).replace(/^./, h => h.toLocaleLowerCase('tr-TR')) +
        eski +
        '.';
      const yol = hzcYol(), // 790
        r = yol.find(x => x.risk);
      if (r)
        t +=
          ' Yolda dikkat: ' +
          saatSoz(r.ts) +
          ' civarı ' +
          (r.ara || ad(r.k)) +
          ' bölgesinde ' +
          r.risk.toLocaleLowerCase('tr-TR') +
          ', ' +
          Math.round(r.t) +
          ' derece.';
      else if (yol.length) {
        const s = yol[yol.length - 1];
        t +=
          (s.k === last() ? ' Varışta ' : ' ') +
          ad(s.k) +
          ' için ' +
          (WMO[s.c] || '').toLocaleLowerCase('tr-TR') +
          ', ' +
          Math.round(s.t) +
          ' derece bekleniyor.';
      }
      return asKonus(t);
    }
    case 'molaVer': {
      // mola sürerken söylenen yer sonraki molanındır
      if (!k.onayli && (!yolMola() || k.ug)) {
        const ug = auMolaNerede(k);
        if (ug) return asUgra(Object.assign({ tip: 'ugra', ne: 'mola' }, ug), ham);
      }
      if (watchId == null)
        return asKonus(CS.izle ? 'Molayı intikali yürüten telefon başlatır.' : 'Mola vermek için intikal takibinin açık olması gerekir.');
      if (yolMola()) return asKonus('Zaten moladasınız.');
      if (asUzakYer(k.yer)) return asKonus(asSonraSoz(0, asUzakYer(k.yer)));
      if (!k.onayli) return asOnceSay('Mola başlatılacak', k, ham);
      await yolMolaBaslat();
      return asKonus(yolMola() ? 'Mola başlatıldı, saat ' + hm(yolMola().ts) + '. Bilgi notuna eklendi.' : 'Mola başlatılamadı.');
    }
    /* konaklama (252): mola yokken başlar, süren mola konaklamaya döner; söylenmeyen kalkış saati uydurulmaz. Yoldayken yalnız kalkış saati
       söylendiyse planlanan gecenin kalkışıdır */
    case 'kalkis':
      if (!konaklama())
        return (
          (syHareket() && konakPlani() && asKonakPlan(k, ham, konakPlani())) ||
          // "saat sekizde yola çıkıyoruz": konaklama yoksa intikalin kendisidir
          (/yola|hareket/.test(asSade(ham)) ? asistanYap({ tip: 'sonraya', mola: false }, ham) : asYZ(ham))
        );
    // falls through
    case 'konakla': {
      const m = yolMola(),
        kon = !!(m && m.kon),
        burada = k.tip === 'kalkis' || (asKonakBurada(k, kon) && (watchId != null || !!m || k.burada)),
        p = !burada && asKonakPlan(k, ham);
      if (p) return p;
      if (kon && burada && !k.kalk && !k.gece) return asKonus('Konaklama sürüyor' + (m.kalk ? ', kalkış ' + saatSoz(m.kalk) : '') + '.');
      if (watchId == null)
        return asKonus(
          CS.izle
            ? kon
              ? 'Kalkış saatini intikali yürüten telefon yazar.'
              : 'Konaklamayı intikali yürüten telefon başlatır.'
            : 'Konaklama için intikal takibinin açık olması gerekir.'
        );
      if (!m && !noktaHedef()) return asKonus('İntikalin varış noktasındasınız; konaklama yazılmadı.');
      if (!burada) return asKonus(asSonraSoz(1, asUzakYer(k.yer) || k.yer));
      // "iki gece buradayız": gün ve saat pencerede seçilir
      if (k.gece && !k.kalk) {
        asKapat();
        molaSor(1, k.gece);
        return asKonus('Kalkış gününü ve saatini kontrol edip kaydedin.', 5, { penceresiz: true });
      }
      const kalk = k.kalk || (konakYerinde(lastFix) && konakPlanSaat() ? konakOneri(Date.now()) : 0),
        soz = kalk ? saatSoz(kalk) : '';
      if (!k.onayli) return asOnceSay(kon ? 'Kalkış ' + soz + ' yazılacak' : 'Konaklama başlatılacak' + (soz && ', kalkış ' + soz), k, ham);
      if (m) konakYaz(m, kalk, 1);
      else await yolMolaBaslat({ kon: 1, kalk });
      if (!konaklama()) return asKonus('Konaklama başlatılamadı.');
      if (!kalk) return asKonus('Konaklama bilgi notuna yazıldı. Kalkış saatini söylerseniz onu da yazarım.');
      konakSaatSakla(kalk);
      return asKonus(kon ? 'Kalkış ' + soz + ' olarak değişti.' : 'Konaklama yazıldı, kalkış ' + soz + '. Bilgi notuna eklendi.');
    }
    case 'ozellik':
      return asOzellikYap(k, ham);
    case 'yolaCik':
      return asYolaCik(k, ham);
    case 'intikalDur':
      return asIntikalDur(k, ham);
    case 'izleBirak':
      return asIzleBirak();
    case 'molaBit': {
      const m = yolMola();
      // "yola çıkıyoruz", "hareket ettik": intikal daha başlamadıysa başlatılır (v269; düğmeye dokunması söyleniyordu)
      if (watchId == null && !CS.izle && k.yola && /(^| )(yola cik|hareket (ed|et))/.test(asSade(ham))) return asYolaCik(k, ham);
      if (watchId == null)
        return asKonus(
          CS.izle ? 'Molayı intikali yürüten telefon bitirir.' : k.yola ? 'Hareket edince “yola çık” deyin.' : 'Şu an molada değilsiniz.'
        );
      if (!m) return asKonus('Şu an molada değilsiniz.');
      await asOnaysiz(noktaBas);
      const ad_ = m.kon ? 'Konaklama' : 'Mola';
      return asKonus(!m.bit ? ad_ + ' bitirilemedi.' : ad_ + ' sona erdi, ' + saatSoz(m.bit) + '. İyi yolculuklar.');
    }
    case 'mesaj': {
      if (!hesapVar()) return asKonus('Mesaj için hesabınızla giriş yapın.');
      if (k.durum && !(k.metin = asDurumMetni())) return asKonus(yok);
      if (!k.metin) return asMetinSor('mesaj', '');
      if (!(k.metin = asMetinDoldur(k.metin))) return asKonus('Gönderilecek bilgi yok.');
      const gonder = () => asIletiGonder(k.metin, null, 'Mesaj');
      if (k.onayli) return gonder();
      asKonus('Konvoya gönderiyorum: ' + k.metin, 0);
      asBekleBaslat('Mesaj 3 saniye içinde konvoya gidecek', 3, gonder);
      return;
    }
    case 'bildir': {
      if (!hesapVar()) return asKonus('Bildirim için hesabınızla giriş yapın.');
      /* Yolda bildir ekranı açılmadan gönderilir (270 yoldaBildir); gidemezse bildirim sıraya alınır */
      const gonder = async () => {
        const ok = await yoldaBildir(k.etiket);
        return asKonus(
          ok
            ? k.etiket + ' bildirimi komutana ve konvoya iletildi.'
            : k.etiket + ' bildirimi şu an gönderilemedi; sıraya alındı, bağlantı gelince otomatik gönderilecek.',
          4
        );
      };
      if (k.onayli) return gonder();
      asKonus(k.etiket + ' bildirimi konumunuzla birlikte gönderilecek. Vazgeçmek için İptal düğmesine dokunun.', 0);
      asBekleBaslat('“' + k.etiket + '” bildirimi 5 saniye içinde gidecek', 5, gonder);
      return;
    }
    case 'yer':
      return asYakinYerel(k.kat, ham);
    case 'konvoy': {
      const L = (typeof AR !== 'undefined' && AR.L) || [];
      if (!L.length && !asIntikalVar()) return asKonus('Takip edilen konvoy yok.');
      asKapat(); /* konvoy durumu penceresi görünsün */
      try {
        kdAc();
      } catch (_) {}
      const n = aracSay([kdAna()].concat(L)), // ekrandaki gibi: iki telefonlu araç bir araçtır
        kayip = gkTek(L).filter(o => o.t && !o._ana && aracSustu(o)).length;
      return asKonus(
        (n ? 'Konvoyda ' + n + ' araç var.' : L.length + ' kişi konumunu paylaşıyor.') +
          (kayip ? ' ' + kayip + ' araçtan on dakikadır konum gelmiyor.' : L.some(gkBilinmez) ? '' : ' Tüm araçlardan konum geliyor.') +
          ' Ayrıntılar ekranda.',
        null,
        { penceresiz: true }
      );
    }
    case 'oneri': {
      let x = null;
      try {
        x = onerHesap()[0];
      } catch (_) {}
      return asKonus(x ? 'Önerim: ' + x.m + '.' : 'Şu an için bir önerim yok, her şey yolunda görünüyor.');
    }
    case 'hatirlat': {
      const t = k.abs || (k.dk ? Date.now() + k.dk * 60000 : 0);
      if (!t) return asKonus('Ne zaman hatırlatayım? Örneğin: on dakika sonra hatırlat, yakıt al.');
      const L_ = store.get('it_hatirlat') || [];
      L_.push({ t, metin: k.metin || '' });
      store.set('it_hatirlat', L_.slice(-20));
      asHatirlatPlanla();
      asHatirlarCiz();
      try {
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      } catch (_) {}
      return asKonus('Tamam, ' + saatSoz(t) + ' için hatırlatma kuruldu' + (k.metin ? ': ' + k.metin : '') + '.');
    }
    case 'hatirlatIptal': {
      const L_ = (store.get('it_hatirlat') || []).filter(h => h && +h.t);
      if (!L_.length) return asKonus('Kurulu hatırlatma yok.');
      let sil = L_;
      if (!k.hepsi && (L_.length > 1 || k.metin)) {
        sil = k.metin ? L_.filter(h => h.metin && asBenzer(k.metin, h.metin) >= 0.8) : [];
        if (sil.length !== 1) {
          asHatirlarCiz();
          return asKonus(
            L_.length > 1
              ? 'Birden çok hatırlatma var. Silmek istediğinizi listeden seçin ya da “bütün hatırlatmaları iptal et” deyin.'
              : 'Kurulu tek hatırlatma: ' +
                  (L_[0].metin || 'metni yok') +
                  ', ' +
                  saatSoz(+L_[0].t) +
                  '. Silmek için “hatırlatmayı iptal et” deyin.',
            0
          );
        }
      }
      store.set(
        'it_hatirlat',
        (store.get('it_hatirlat') || []).filter(h => !sil.some(x => +x.t === +h.t && x.metin === h.metin))
      );
      asHatirlatPlanla();
      asHatirlarCiz();
      return asKonus(
        sil.length > 1
          ? sil.length + ' hatırlatma iptal edildi.'
          : (sil[0].metin ? sil[0].metin + ' hatırlatması' : 'Hatırlatma') + ' iptal edildi.'
      );
    }
    case 'notHazirla': {
      asKapat(); /* bilgi notu penceresi görünsün */
      try {
        notAc();
      } catch (_) {}
      let m = '';
      try {
        m = notMetni();
      } catch (_) {}
      const n = (m.match(/^\s*\d+\./gm) || []).length;
      return asKonus(
        'Bilgi notu hazır' +
          (n ? ', ' + n + ' madde var' : '') +
          '. Ekranda açtım; paylaşmak için “bilgi notunu gönder” diyebilir ya da Paylaş düğmesine dokunabilirsiniz.',
        null,
        { penceresiz: true }
      );
    }
    case 'notOku': {
      let m = '';
      try {
        m = notMetni();
      } catch (_) {}
      if (!m) return asKonus('Bilgi notu henüz oluşmadı.');
      const bosV = /\.{6,}/.test(m);
      m = m.replace(/\.{4,}(’de)?/g, ' ');
      const oz = (m.split(/OLAY ÖZETİ:?/i)[1] || m)
        .replace(/Arz ederim\.?/i, '')
        .replace(/^[\s;:,.-]+/, '')
        .trim();
      const t = oz
        .split('\n')
        .map(x => x.trim())
        .filter(Boolean)
        .slice(0, 6)
        .join(' ');
      return asKonus((bosV ? 'Notta doldurulmamış yerler var. ' : '') + (t.length > 700 ? t.slice(0, 700) + '…' : t));
    }
    case 'notGonder': {
      let m = '';
      try {
        m = notMetni();
      } catch (_) {}
      if (!m) return asKonus('Bilgi notu henüz oluşmadı.');
      try {
        if (navigator.share) {
          await navigator.share({ text: m });
          return asKonus('Bilgi notu paylaşıldı.', 3);
        }
      } catch (_) {}
      asKapat();
      try {
        notAc();
      } catch (_) {}
      return asKonus('Bilgi notunu ekranda açtım. Göndermek için Paylaş düğmesine dokunun.', null, { penceresiz: true });
    }
    case 'brifing': {
      if (!R.length) return asKonus('Kayıtlı intikal yok.');
      let z;
      try {
        z = intikalOzet();
      } catch (_) {
        return asKonus('Özet hazırlanamadı.');
      }
      const km_ = z.gid > 1000 ? Math.round(z.gid / 1000) + ' kilometre yol' : 'henüz yol kaydı yok',
        ml =
          (z.mlN ? z.mlN + ' mola, toplam ' + sureSoz(z.mt) : z.knN ? 'mola yok' : 'mola verilmedi') +
          (z.knN ? ', konaklama ' + sureSoz(z.kt) : '');
      if (k.alt === 'mola') return asKonus(z.mlN || z.knN ? 'Bu intikalde ' + ml + '.' : 'Henüz mola verilmedi.');
      if (k.alt === 'km') return asKonus(z.gid > 1000 ? 'Şu ana kadar ' + km_ + ' yapıldı.' : 'Henüz yol kaydı yok.');
      if (k.alt === 'oh') return asKonus(z.oh ? 'Ortalama hız saatte ' + z.oh + ' kilometre.' : 'Ortalama hız için yeterli yol kaydı yok.');
      let t = 'İntikal özeti: ' + km_ + ', ' + ml + (z.oh ? ', ortalama hız saatte ' + z.oh + ' kilometre' : '') + '.';
      try {
        if (asIntikalVar() && asYolBitti()) t += ' ' + asYolBitti();
        else if (asIntikalVar()) {
          const n = onNokta();
          if (n >= 0)
            t +=
              ' Sıradaki nokta ' + kod(n) + ' ' + ad(n) + ', ' + asKm(asNoktayaKalan(n)) + '. Tahmini varış ' + saatSoz(eta(last())) + '.';
        }
      } catch (_) {}
      try {
        const n = aracSay([kdAna()].concat(AR.L)),
          kp = gkTek(AR.L).filter(o => o.t && !o._ana && aracSustu(o)).length;
        if (AR.L.length && n) t += ' Konvoyda ' + n + ' araç var' + (kp ? ', ' + kp + ' araçtan konum gelmiyor.' : '.');
      } catch (_) {}
      return asKonus(t);
    }
    case 'sesliMesaj': {
      if (!hesapVar()) return asKonus('Sesli mesaj için hesabınızla giriş yapın.');
      let th = '';
      if (k.hedef) {
        const h = await asRehberdeBul(k.hedef);
        if (!h) return asKonus(k.hedef + ' rehberde bulunamadı.');
        th = h.c;
      }
      asKapat();
      try {
        await msjAc();
        konusmaAc(th);
      } catch (_) {}
      setTimeout(() => {
        try {
          sesKayitBasla();
        } catch (_) {}
      }, 600);
      return;
    }
    case 'mesajOku': {
      try {
        if (!MS.L || !MS.L.length) await msjOku();
      } catch (_) {}
      const benC = kimBilgi().c;
      const L_ = (MS.L || [])
        .filter(m => !(m.kim && m.kim.c === benC) && (m.txt || m.ses || m.foto || m.ek))
        .sort((a, b) => b.t - a.t)
        .slice(0, 3)
        .reverse();
      if (!L_.length) return asKonus('Yeni mesaj yok.');
      const t = L_.map(
        m =>
          (adDuzelt(m.kim && m.kim.ad) || 'Biri') +
          (m.to ? ' size' : '') +
          ': ' +
          (m.txt ? konumMesajKisa(String(m.txt)).slice(0, 160) : m.ses ? 'sesli mesaj' : m.foto ? 'fotoğraf' : 'ek')
      ).join('. ');
      return asKonus('Son mesajlar. ' + t + '.');
    }
    case 'kisiMesaj': {
      if (!hesapVar()) return asKonus('Mesaj için hesabınızla giriş yapın.');
      const h = await asRehberdeBul(k.hedef);
      if (!h) return asKisiYok(k.hedef, 'konvoya mesaj');
      if (k.durum && !(k.metin = asDurumMetni())) return asKonus(yok);
      if (!k.metin) return asMetinSor('kisiMesaj', k.hedef, h);
      if (!(k.metin = asMetinDoldur(k.metin))) return asKonus('Gönderilecek bilgi yok.');
      const gonder = () => asIletiGonder(k.metin, h, 'Mesaj');
      if (k.onayli) return gonder();
      asKonus(adDuzelt(h.ad) + ' kişisine gönderiyorum: ' + k.metin, 0);
      asBekleBaslat('Mesaj 3 saniye içinde ' + adDuzelt(h.ad) + ' kişisine gidecek', 3, gonder);
      return;
    }
    case 'gecildi': {
      if (watchId == null) return asKonus('Geçiş için intikal takibinin açık olması gerekir.');
      if (yolMola())
        return asKonus(konaklama() ? 'Konaklama sürüyor. Önce “yola devam” deyin.' : 'Şu an moladasınız. Önce “mola bitti” deyin.');
      const h = noktaHedef();
      if (!h) return asKonus('İşaretlenecek kontrol noktası kalmadı.');
      const ad_ = kod(h.k) + ' ' + ad(h.k);
      // başka bir yerin adı ("yakıtı geçtik") ya da sırası ("üçüncü noktayı geçtik") söylendi: sıradaki nokta geçildi yazılmaz
      if ((k.ad && asBenzer(k.ad, ad(h.k)) < 0.7) || (k.no && k.no !== +(/\d+/.exec(kod(h.k)) || [k.no])[0]))
        return asKonus('Sıradaki nokta ' + ad_ + '. Onu geçtiyseniz “geçildi” deyin.');
      if (!k.onayli) return asOnceSay(ad_ + ' geçildi yazılacak', k, ham);
      await asOnaysiz(noktaBas);
      return asKonus(
        gecilen.has(h.k)
          ? ad_ + ' geçildi olarak işaretlendi, saat ' + hm(Date.now()) + '. Bilgi notuna eklendi.'
          : ad_ + ' işaretlenemedi.'
      );
    }
    case 'harita': {
      try {
        if (k.is === 'yak') map.zoomIn(2);
        else if (k.is === 'uzak') map.zoomOut(2);
        else {
          const ll = await asBenLL();
          if (!ll) return asKonumYok();
          navOrtala(ll, Math.max(map.getZoom(), 13));
        }
      } catch (_) {}
      return asKonus(k.is === 'yak' ? 'Yakınlaştırdım.' : k.is === 'uzak' ? 'Uzaklaştırdım.' : 'Haritayı konumunuza ortaladım.', 2.5);
    }
    case 'katman': {
      /* kullanıcının açık isteği: katman düğmesiyle aynı yol (030 altlikSecElle: elle seçim ve gündüz haritası kaydı) */
      const a = k.a === 'gunduz' ? store.get('it_gunduz') || 'uydu' : k.a;
      try {
        altlikSecElle(a);
      } catch (_) {}
      return asKonus(a === 'gece' ? 'Gece haritası açıldı.' : a === 'uydu' ? 'Uydu haritası açıldı.' : 'Sokak haritası açıldı.', 2.5);
    }
    case 'ilce':
      return asIlceSoz(k); // 779
    case 'kapan': // "tamam", "sus"
      return AS.sesli ? asKapat() : asKonus('Tamam.', 3);
    case 'geride': {
      const L_ = gkTek(((typeof AR !== 'undefined' && AR.L) || []).filter(o => o.tur !== 'bagimsiz' && o.tur !== 'kisi')),
        ben = gkBenAra(), // bu telefonun aracı (632)
        ana = watchId == null ? gkAnaAra() : 0; // yolda kalan ana araç
      if (!L_.length && !gkBenVar()) return asKonus('Takip edilen araç yok.');
      if (konakUykusu() && L_.every(aracKonakta)) return asKonus('Konvoy konaklamada.');
      const g = L_.map(o => ({ o, g: asGoreli(o), kp: o.t && aracSustu(o) }))
          .filter(x => !x.o._ana && (x.kp || (x.g != null && (x.o._a > (gkGeride(x.o) ? GK_YAKIN : GK_UZAK) || gkKaldi(x.o, x.g)))))
          .sort((a, b) => (a.g || 0) - (b.g || 0)),
        donmedi = ben < -GK_UZAK && gkDonmedi(),
        yok = !g.length && !(ben > GK_UZAK) && !donmedi && !ana,
        sus = L_.filter(o => !o._ana && gkBilinmez(o)), // giderken susmuş: nerede olduğu bilinmiyor
        toplu = !varisVar() && !yolMola() && !L_.some(o => !o._ana && Math.abs(asGoreli(o)) > 5000); // öndeki araç da uzaklaşmış olabilir
      if (yok && !sus.length)
        return asKonus(yayinKesik() ? asYolBitti() : 'Geride kalan araç yok' + (toplu ? ', konvoy toplu ilerliyor.' : '.'));
      try {
        const x = g[0];
        if (x && x.o.ll) aracHaritadaGoster(x.o.ll);
      } catch (_) {}
      return asKonus(
        (ben > GK_UZAK ? ['Siz konvoyun ' + Math.round(ben / 1000) + ' kilometre gerisindesiniz'] : [])
          .concat(donmedi ? ['Konvoy geri döndü, ' + Math.round(-ben / 1000) + ' kilometre arkanızda'] : [])
          .concat(ana ? [(anaArac().plaka || 'Ana araç') + ', ' + Math.round(ana / 1000) + ' kilometre geride'] : [])
          .concat(
            g.map(
              x =>
                (x.o.plaka || x.o.ad || 'Bir araç') +
                (x.g < -500 && (!x.kp || gkGeride(x.o)) ? ', ' + Math.round(-x.g / 1000) + ' kilometre geride' + (x.kp ? ',' : '') : '') +
                (x.kp ? ' sinyal vermiyor' : '')
            )
          )
          .concat(yok ? ['Geride kalan araç görünmüyor'] : [])
          .concat(
            sus.length > 2
              ? [sus.length + ' araçtan birkaç dakikadır konum gelmiyor']
              : sus.map(o => (o.plaka || o.ad || 'Bir araç') + ', ' + sureDir(Date.now() - o.t) + ' konum vermiyor')
          )
          .join('; ') + '.'
      );
    }
    case 'konvoyNerede': {
      // konvoyun yeri konvoyun konumundandır: v258'de komutana kendi bulunduğu yer "konvoy şu an …" diye okunuyordu. Konvoy yoksa kendi yeri
      const konvoy = asIntikalVar(),
        ll = konvoy ? asKonvoyLL() : await asBenLL();
      if (!ll) return konvoy ? asKonus('Konvoyun konumu henüz bilinmiyor.') : asKonumYok();
      let yer = '';
      try {
        const y = await yerAdiBul(ll);
        yer =
          y && y.kisa && !/^Konum /.test(y.kisa)
            ? y.kisa + (y.uzun && !/bulunamadı|Kontrol noktası|Yakındaki/.test(y.uzun) ? ', ' + y.uzun.split(' · ')[0] : '')
            : '';
      } catch (_) {}
      if (!asTurGecerli()) return;
      const biten = konvoy && asYolBitti();
      let t =
        (konvoy ? (yayinKesik() ? 'Konvoyun son yeri ' : 'Konvoy şu an ') : 'Şu an ') +
        (yer
          ? yer + (yayinKesik() ? ' civarı' : konvoy ? ' civarında' : ' civarındasınız')
          : konvoy
            ? 'haritada gösterilen konumda'
            : 'haritada gösterilen konumdasınız') +
        '.';
      const uz = konvoy ? gkBenGeri() : null; // konvoya katılmış telefona göre (632)
      if (Math.abs(uz) >= GK_GELDI) t += ' Sizden ' + asKm(Math.abs(uz)) + (uz > 0 ? ' ileride.' : ' geride.');
      try {
        if (biten) t += ' ' + biten;
        else if (konvoy) {
          const n = onNokta();
          if (n >= 0) t += ' Sıradaki nokta ' + kod(n) + ' ' + ad(n) + ', ' + asKm(asNoktayaKalan(n)) + ' ileride.';
        }
      } catch (_) {}
      try {
        navOrtala(ll, Math.max(map.getZoom(), 12));
      } catch (_) {}
      return asKonus(t);
    }
    case 'aracNerede': {
      const o = asAracBul(k.hedef);
      const sira = !o && AS_ARAC_SIRA.exec(asSade(k.hedef));
      if (!o)
        return asKonus(
          sira
            ? !(AR.L || []).length
              ? 'Takip edilen araç yok.'
              : (sira[3] ? 'Arkada' : 'Önde') + ' takip edilen araç yok.'
            : k.hedef + ' bulunamadı. Plakayı ya da araç komutanının adını söyleyin.'
        );
      if (!o.ll) return asKonus((o.plaka || o.ad) + ' için konum yok.');
      aracHaritadaGoster(o.ll);
      const g = asGoreli(o, true),
        yas = o.t ? Date.now() - o.t : 0;
      let t = (o.plaka || o.ad) + ' ';
      t +=
        g == null
          ? 'haritada gösterildi'
          : watchId != null || AR.w != null
            ? Math.abs(g) < 150
              ? 'yanınızda'
              : asKm(Math.abs(g)) + (g < 0 ? ' arkanızda' : ' önünüzde')
            : Math.abs(g) < 1000
              ? 'konvoyla birlikte'
              : Math.round(Math.abs(g) / 1000) + ' kilometre ' + (g < 0 ? 'geride' : 'ileride');
      if (yas > 10 * 60000 && aracKonakta(o)) t += ', konaklıyor';
      else if (o.t && (aracSustu(o) || gkBilinmez(o))) t += ', ancak ' + sureDir(yas) + ' konum gelmiyor';
      else if (o._var) t += ', varış noktasında';
      else if (kdDurus(o) >= 60000) t += ', ' + sureDir(kdDurus(o)) + ' duruyor';
      else if (yas > 10 * 60000 || o.sp < 0.7) t += ', duruyor';
      else if (o.sp != null) t += ', hızı saatte ' + Math.round(o.sp * 3.6) + ' kilometre';
      return asKonus(t + '.');
    }
    case 'yolSec':
      return asYolSec(k, ham);
    case 'yolTarifi': {
      if (k.kon) {
        // "Ilgaz'a yola çık" (772): hazır ya da süren intikalin varışıysa o intikaldir; hızlı konvoy kuramayan hesapta yol tarifi açılır
        const n = PTS.length > 1 && !gzGizli() && !varisVar() ? asNoktaBul(k.hedef) : -1;
        if (n > 0 && (n === last() || watchId != null))
          return k.ileri ? asistanYap({ tip: 'sonraya', mola: false }, ham) : asYolaCik({ tip: 'yolaCik', sefer: 1, hazir: 1 }, ham);
        if (k.yola && watchId != null && yolMola()) return asistanYap({ tip: 'molaBit', yola: true }, ham);
        try {
          menuKurallar();
        } catch (_) {}
        k.kon = menuSatirAcik('bHizli');
      }
      /* kurucu "Yol tarifi"ni bu hesaba kapattıysa (550) asistan da açmaz; yalnız uzaklığı söyler */
      if (!k.kon && !yerKapiAcik('bYt')) return asistanYap({ tip: 'uzaklik', hedef: k.hedef, ytKapali: true }, ham);
      // "oraya götür": az önce söylenen yer (776)
      const son = /^ora(ya|si)?$/.test(asSade(k.hedef)) && auSonYer();
      if (!son) asKonus(k.hedef + ' aranıyor…', 0, { ara: true });
      const iki = !son && (await asIkiYer(k.hedef)),
        y = son || (iki ? iki[1] : await asYerBul(k.hedef));
      if (!y) return asKonus(k.hedef + ' bulunamadı.');
      const via = k.via && (await asYerBul(k.via)); // "Taşköprü üzerinden" (776)
      if (k.via && !via) return asKonus(k.via + ' bulunamadı.');
      asKapat();
      if (k.kon) {
        if (!(await asSoruluIs(() => hizliAc({ ad: y.ad, ll: y.ll }))) || !YT.kon) return;
      } else
        try {
          ytAc({ ad: y.ad, ll: y.ll, bas: iki && iki[0] });
        } catch (_) {}
      if (via && YT.acik) ytDurakEkle(via);
      // sesle istenen, sesle de başlar (774); başka yerden başlayan yol tarifi yalnız gösterilir
      if (AS.sesli && YT.acik && !YT.nav && (k.kon || !iki))
        return asYtSor(ham, asKonus(y.ad + ' için yol hesaplanıyor.', 6, { penceresiz: true }), k.yolu);
      if (k.yolu)
        void asYtHazir().then(hazir => {
          const yok = hazir && !YT.nav && ysSec(k.yolu);
          if (yok) toast(yok);
        });
      const b = iki ? iki[0].ll : await asBenLL();
      return asKonus(y.ad + ' için yol tarifi hesaplanıyor.' + (b ? ' Kuş uçuşu ' + asKm(hav(b, y.ll)) + '.' : ''), 6, {
        penceresiz: true
      });
    }
    case 'uzaklik': {
      const kapali = k.ytKapali ? 'Yol tarifi bu hesapta kapalı. ' : '',
        n = asIntikalVar() && !asYolBitti() ? asNoktaBul(k.hedef) : -1,
        yt = k.hedef && asYtSoz(k);
      if (yt) return asKonus(yt); // yol tarifinin varışı ya da durağı
      // güzergahtaki nokta: kuş uçuşu değil, yoldan kalan
      if (n > 0)
        return asKonus(
          kapali +
            ad(n) +
            ' noktasına ' +
            asKm(n === last() ? kalanYol(WPD[n]) : asNoktayaKalan(n)) +
            ' yol kaldı. Tahmini varış ' +
            saatSoz(eta(n)) +
            '.'
        );
      asKonus(k.hedef + ' aranıyor…', 0, { ara: true });
      const yolda = await auYolda(k.hedef);
      if (yolda) return asTurGecerli() ? asKonus(kapali + yolda) : null;
      const iki = await asIkiYer(k.hedef);
      if (iki) return asKonus(kapali + iki[0].ad + ' – ' + iki[1].ad + ' arası kuş uçuşu ' + asKm(hav(iki[0].ll, iki[1].ll)) + '.');
      const y = await asYerBul(k.hedef);
      if (!y) return k.kal && asIntikalVar() ? asistanYap({ tip: 'kalan' }, ham) : asKonus(kapali + k.hedef + ' bulunamadı.');
      const b = await asBenLL();
      if (!b) return asKonumYok(kapali);
      try {
        haritaGez();
        navOlc();
        navSigdir(L.latLngBounds([b, y.ll]));
      } catch (_) {}
      return asKonus(
        kapali +
          y.ad +
          ' kuş uçuşu ' +
          asKm(hav(b, y.ll)) +
          ' uzakta.' +
          (yerKapiAcik('bYt') ? ' Yol tarifi için “' + y.ad + ' yol tarifi” deyin.' : '')
      );
    }
    case 'yardim':
      return asKonus(
        'Şunları söyleyebilirsiniz: yola çık, intikali durdur, planları aç, raporu aç; her özellik adıyla açılır. ' +
          'Sıradaki nokta, nereden döneceğim, tekrar söyle, ne zaman varırız, ' +
          'hava nasıl, ' +
          'mola ver, burada konaklayacağız, özet ver, kim geride kaldı, konvoya mesaj, komutana yola çıktığımızı bildir, konumumu gönder, son mesajları oku, bilgi notunu oku, on dakika sonra hatırlat, ' +
          'en yakın hastane, bir yere yol tarifi, geçildi işaretle.'
      );
    default:
      return asYZ(ham);
  }
}
/* sohbet kipi: bu tür cevaplardan sonra mikrofon yeniden açılır */
const AS_DEVAM = new Set([
  'sohbet',
  'sonraki',
  'kalan',
  'varis',
  'hiz',
  'hava',
  'konvoy',
  'konvoyNerede',
  'geride',
  'aracNerede',
  'brifing',
  'mesajOku',
  'oneri',
  'yer',
  'uzaklik',
  'molaSoru',
  'hizSinir',
  'gunes',
  'saat',
  'notOku',
  'yardim',
  'yolSec',
  'onumde',
  'ilce',
  'cikisSoru',
  'metin',
  'bilinmiyor'
]);
// Sohbet kipi: sesli bilgi cevabından sonra en fazla iki kez daha dinler; sessizlikte pencere kapanır
function asDevamPlanla() {
  if (!AS_DEVAM.has(AS.devTip) || AS.bas || (AS.tur >= 2 && AS.devTip !== 'metin') || document.hidden) return false;
  if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) return false;
  const g = $('asGirdi');
  if (g && (g.value.trim() || document.activeElement === g)) return false;
  let dn = 0;
  AS.devT = setTimeout(function dene() {
    if (!pencereAcikMi('asPanel') || AS.dinle || AS.bekle || AS.onay || AS.konusuyor) return;
    // başka bir okuma (sesli uyarı) sürüyorsa bitmesi beklenir: mikrofon uygulamanın kendi sesini duymasın
    if (sesSuruyor() && ++dn < 80) {
      AS.devT = setTimeout(dene, 300);
      return;
    }
    AS.tur++;
    asistanBaslat({ devam: true });
  }, 350);
  return true;
}
// Telefon konuşma tanımayı bu uygulamaya hiç açmıyor (iPhone'da ana ekrana eklenen uygulama): bir ay yeniden denenmez, küre yazma alanını açar
function asSrYok() {
  return Date.now() - (+store.get('it_srYok') || 0) < 30 * 864e5;
}
// Mikrofonu açıp bir cümle dinler. op.bas: basılı tutarak konuşma · op.devam: sohbet kipinde ek dinleme · op.onay: evet/hayır
function asistanBaslat(op) {
  op = op && op.type ? {} : op || {};
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || asSrYok()) {
    asPanelAc();
    $('asGirdi').focus();
    return;
  }
  if (AS.dinle) {
    // bırakılan dinleme daha kapanıyorsa yenisi o kapanınca başlar: mikrofona basış boşa gitmesin
    if (AS.r._iptal) AS.r._sonra = op;
    else
      try {
        AS.r.stop();
      } catch (_) {}
    return;
  }
  asPanelAc();
  if (AS.bekle) return toast('Geri sayım sürüyor; vazgeçmek için İptal düğmesine dokunun'); /* geri sayım sürerken dinlemez */
  if (!op.devam && !op.onay) AS.tur = 0;
  asTurBaslat();
  AS.bas = !!op.bas;
  AS.sesli = true;
  AS.konus++;
  AS.konusuyor = false;
  sesKes();
  sesAc();
  let r;
  try {
    r = new SR();
  } catch (_) {
    return asKonus('Dinleme başlatılamadı. Yazarak sorabilirsiniz.', 0, { sessiz: true });
  }
  AS.r = r;
  r.lang = 'tr-TR';
  r.interimResults = true;
  r.continuous = !!op.bas;
  r.maxAlternatives = 3;
  let son = '',
    sonAlt = [],
    izinYok = false,
    hizmetYok = false,
    agYok = false;
  AS.dinle = true;
  asDurumYaz();
  try {
    titret(15);
  } catch (_) {}
  r.onresult = e => {
    let t = '';
    sonAlt = [];
    for (let i = op.bas ? 0 : e.resultIndex; i < e.results.length; i++) {
      t += e.results[i][0].transcript;
      if (e.results[i].isFinal) for (let j = 0; j < e.results[i].length; j++) sonAlt.push(e.results[i][j].transcript);
    }
    son = t.trim();
    if (son && !r._iptal) asGeciciYaz(son);
  };
  r.onerror = e => {
    if (e.error === 'service-not-allowed' && KUR_IOS && BAGIMSIZ) hizmetYok = true;
    else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') izinYok = true;
    else if (e.error === 'network') agYok = true;
  };
  r.onend = () => {
    if (AS.r === r) {
      AS.r = null;
      AS.dinle = false;
      asDurumYaz();
    }
    if (r._bitti) return;
    r._bitti = true;
    if (r._iptal) {
      asGeciciBitir('');
      return r._sonra ? asistanBaslat(r._sonra) : undefined;
    }
    if (hizmetYok) {
      store.set('it_srYok', Date.now());
      asGeciciBitir('');
      return asKonus(
        'iPhone, ana ekrandaki uygulamada sesli komutu açmıyor. Yazma alanına dokunup klavyedeki mikrofonla söyleyin; yazıya çevrilir.',
        0,
        {
          tur: 'hata',
          baslik: 'Klavyenin mikrofonunu kullanın',
          sessiz: true
        }
      );
    }
    if (izinYok) {
      asGeciciBitir('');
      return asKonus(
        'Mikrofon izni verilmedi. Telefonun ayarlarından bu uygulamaya mikrofon izni verin; o zamana kadar yazarak sorabilirsiniz.',
        0,
        { tur: 'hata', baslik: 'Mikrofon kapalı', sessiz: true }
      );
    }
    if (!son) {
      asGeciciBitir('');
      if (op.devam) return asOtoKapat();
      if (op.onay) return;
      if (agYok)
        return asKonus('Konuşma tanıma için internet gerekiyor. Yazarak sorabilirsiniz.', 6, {
          tur: 'hata',
          baslik: 'Bağlantı yok',
          sessiz: true
        });
      return asKonus('Ses algılanamadı. Mikrofona dokunup yeniden konuşun.', 6, { sessiz: true });
    }
    asGeciciBitir(son);
    asIsle(son, { sesli: true, alt: sonAlt, yazildi: true });
  };
  try {
    r.start();
  } catch (_) {
    AS.r = null;
    AS.dinle = false;
    asDurumYaz();
    if (op.devam) return asOtoKapat();
    asKonus('Dinleme başlatılamadı. Yeniden deneyin ya da yazarak sorun.', 4, { sessiz: true });
  }
}
// Soruya ya da geri sayıma "hayır"la birlikte söylenen yeni iş ("hayır, Tepeören'e yola çık"); yoksa boş: yalnız vazgeçilmiştir
function asHayirSonra(t) {
  const s = t.replace(/^\s*(?:hay[ıi]r|yok|olmaz)(?:[\s,.!]+(?:hay[ıi]r|yok|olmaz|vazge[cç]tim|iptal))*[\s,.!]+/i, ''),
    k = s !== t && asistanAnla(s);
  return k && !/^(bilinmiyor|olmaz|sonraya|tekrar|molaBit)$/.test(k.tip) ? s : '';
}
// Geri sayım sürerken: iş yanlış anlaşıldı
const AS_YANLIS =
  /(^| )(yanlis\w*( anla\w*| duy\w*| oldu)?|olmadi|(oyle|onu) de(medim|gil)|(soyle|haber ver)m[ae]\w*|kaldir|sil|silelim|geri al)$/;
// Yazılan ya da söylenen cümleyi işler: önce bekleyen onay sorusunun cevabı, sonra komut, tanınmazsa yapay zekâ
async function asIsle(metin, op) {
  op = op || {};
  metin = String(metin || '')
    .trim()
    .slice(0, 600);
  if (!metin) return;
  asPanelAc();
  if (!op.yazildi) asBalon('ben', metin);
  // "Opet'ten vazgeç", "Shell olsun", "Opet yerine Shell'e uğrayalım" (776), "otoyola girmeyelim" (778) sorunun cevabı değil, yeni istektir
  const is = (AS.onay || AS.bekle) && asUgraSozu(metin, asSade(metin)),
    yerSayimi = !!AS.bekle && (AS.bekle.is || {}).tip === 'ugra', // "Mola yeri Opet… bildirilecek"
    istek =
      is &&
      (is.yeni ||
        (AS.onay
          ? is.tip === 'yolSec' || (is.sil && (is.yer || is.ne))
          : yerSayimi && is.tip === 'ugra' && !is.sil && !is.bilgi && (is.yer || is.kat || is.ora))),
    yeni = (AS.bekle || AS.onay) && (istek ? metin : asHayirSonra(metin));
  if (yeni) {
    metin = yeni;
    asBekleBitir();
    if (AS.onay) asOnayKapat();
  }
  // geri sayım sürerken yazılan "gönderme", "dur": İptal düğmesiyle aynı
  if (AS.bekle) {
    // "mola yerini kaldır", "Opet'e uğramayalım", "yanlış"
    const sade = asSade(metin),
      kaldirir = (AS.bekle.is || {}).sil && /(^| )(kaldir|sil|silelim)$/.test(sade), // sayım zaten kaldırmak için
      c = kaldirir ? true : (yerSayimi && is && is.sil) || AS_YANLIS.test(sade) ? false : asEvetHayir(metin);
    if (c === false || c === 0) return asBekleIptal(); // "tamam ama sonra" da
    if (c) return; // "tamam": geri sayım sürer
  }
  if (AS.onay) {
    // "evet orada mola verelim": sorulan yer içindir (776)
    const sade = asSade(metin),
      x = is || (!asSoruMu(sade) && !asOlumsuzMu(sade, /mola/) && auMolaUg(metin, sade)) || {},
      c = x.ora && AS.onay.tip === 'ugra' && !(x.soru || x.sil || x.oner || x.baska) ? true : asEvetHayir(metin, AS.onay);
    // "efendim", "tekrar söyle" ya da iki işten hangisi olduğu anlaşılmayan "evet": soru yeniden sorulur, cevabı beklenir (774)
    if (c === 0 || (AY_TEKRAR.test(sade) && SES.dedi)) {
      asTurBaslat();
      AS.sesli = !!op.sesli;
      AS.onay.dinlendi = false;
      return asKonus(AS.onay.soz || SES.dedi, 0);
    }
    if (c != null) {
      AS.sesli = !!op.sesli;
      return asOnayCevap(c);
    }
    asOnayKapat();
  }
  if (AS.yzAc) AS.yzAc.abort();
  asTurBaslat();
  const tur = AS.aktif;
  AS.sesli = !!op.sesli;
  const cevap = asMetinCevap(metin, op.sesli); // "Ne yazayım?" (779)
  let k = cevap || asistanAnla(metin);
  if (!cevap && k.tip === 'bilinmiyor' && op.alt)
    for (const a of op.alt) {
      const x = asistanAnla(a);
      if (x.tip !== 'bilinmiyor') {
        k = x;
        metin = a;
        break;
      }
    }
  // yalın "bitir", "durdur": o an süren iş; intikalde sorulur
  if (k.tip === 'bilinmiyor' && /^((tamam|artik|hadi) )*(bitir|durdur|sonlandir)(elim|alim|ir|ur)?$/.test(asSade(metin)))
    k = YT.nav ? { tip: 'ytBitir' } : /^(durdur|arac|canli)$/.test(anaYolDurum()) ? { tip: 'intikalDur' } : k;
  AS.devTip = k.tip === 'ugra' && k.bilgi ? 'yer' : k.tip;
  AS.isBitti = false;
  try {
    await asistanYap(k, metin);
  } catch (_) {
    asKonus('Bu işlem şu an yapılamadı.', 4);
  }
  if (tur !== AS.aktif) return;
  AS.isBitti = true;
  asSonra();
}
