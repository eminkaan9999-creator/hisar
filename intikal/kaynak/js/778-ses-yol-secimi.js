/* ===== SESLE YOL SEÇİMİ (v270) =====
   "otoyoldan gidelim", "otoyola girmeyelim", "en kısa yoldan", "öbür yolu seç", "D750'den gidelim": ekrandaki yollardan (510 YT.R) biri seçilir.
   "Ilgaz'a otoyoldan gidelim" yeri de söyler: yol hesaplanınca seçilir (780 'yolTarifi'). Giderken ve intikalde seçilecek yol yoktur; hangi yola
   girilirse tarif ve güzergah kendiliğinden ona uyar. v269'a dek "otoyoldan" adında bir yer aranıyordu. */
const YS_YOL = 'yol(u|a|dan|un|una|unu|undan|lar\\w*)?(?= |$)(?! (tarif|durum|haritas|yardim|kay[id]))',
  // [söz, tür]; "otoyolsuz", "otoyol"dan önce bakılır
  YS_TUR = [
    ['(oto ?yol|oto ?ban)s[iu]z\\w*|(eski|ucretsiz|parasiz|bedava|normal|alt) ' + YS_YOL + '|devlet yolu\\w*', 'otosuz'],
    ['(oto ?yol|oto ?ban)(u|un|a|dan|una|unu|undan)?(?= |$)|(parali|ucretli) ' + YS_YOL, 'oto'],
    ['((en|daha) )?kisa( bir)? ' + YS_YOL + '|en yakin yoldan|kestirme(den)?(?= |$)( ' + YS_YOL + ')?', 'kisa'],
    ['((en|daha) )?(hizli|cabuk|erken)( bir)? ' + YS_YOL, 'hizli'],
    ['(baska|diger|obur|oteki|alternatif|farkli)( bir)? ' + YS_YOL + '|yolu(muzu)? degistir\\w*', 'baska'],
    ['(ilk|birinci|ikinci|ucuncu|dorduncu|[1-4]) ' + YS_YOL, 'no'],
    ['bu yoldan', 'bu'],
    ['([deo] ?\\d{2,3}|o ?\\d)(?= |$)( (yolu\\w*|[dt][ae]n|[iu])(?= |$))?|[a-z]{3,} yol(undan|u uzerinden)(?= |$)', 'ad']
  ].map(([k, ne]) => [new RegExp('(^| )(' + k + ')'), ne]),
  // yol sözünün yanında durabilecek kelimeler
  YS_DOLGU =
    /^(git(sek|sene|mek|in)?|gid(elim|eyim|ecegiz|ecez|iyoruz|ersek|er|ilsin)|gir(elim|sek|er|ebil\w*|in|ecegiz|ecez)?|cik(alim|sak|ar|in|acagiz|acaz)?|kullan(alim|sak|ir|in|acagiz)?|gec(elim|sek|er|in|ecegiz)?|sec(elim|sek|sene|er|in|ilsin)?|al(alim|sak|sana)?|sur(elim)?|don(elim|sek)?|ol(sun|ur|abilir)?|goster\w*|dene\w*|bul\w*|bak\w*|istiyor\w*|istesek|tercih|et(elim|sek)?|devam|lutfen|hadi|haydi|tamam|peki|artik|simdi|bu|o|sefer|kez|defa|d[ae]|biz\w*|beni|bizi|ben|gotur\w*|olarak|m[iu]|m[iu]s[iu]n\w*|m[iu]y[iu]z|uzerinden|ile|yol|var|hangi(si\w*)?|tarafi?)$/,
  YS_DEGIL =
    /^((gir|git|gec|sec)me(y\w*|den|sin|k|z\w*)?|(kullan|cik|al)ma(y\w*|dan|sin|k|z\w*)?|istemiyor\w*|istemez|olmasin|haric|disinda)$/,
  YS_SORU =
    /^(ne|neler?|nedir|kadar|nasil|kac|kilometre|km|saat|dakika|surer|suruyor|surede|tutar|tutuyor|ceker|cekiyor|uzunlukta|uzun|kisa|hizli|yakin|iyi|daha|en|varir\w*|varilir|say\w*|soyle\w*|oku\w*)$/;
/* Sözün yol seçimi: { tip: 'yolSec', ne, no, ad, soru }; yer de söylendiyse 'yolTarifi' + yolu; değilse null */
function ysSozu(ham, s) {
  const dolu = w => YS_DOLGU.test(w) || YS_DEGIL.test(w) || YS_SORU.test(w),
    // "hangi yoldan gidelim", "kaç yol var", "yolları say"
    hangi = /^(peki )?((hangi|kac) yol(dan|u|lar)?|(baska |diger |yol )?secenek(ler\w*)?|yollar(i|dan)?)( |$)/.exec(s);
  if (/^yollar (nasil|(iyi|kisa|uzun|hizli) m[iu])$/.test(s) && !(YT.acik && !YT.nav)) return null; // yolun hâli sorulur (779)
  if (hangi && s.slice(hangi[0].length).split(' ').filter(Boolean).every(dolu))
    // giderken "hangi yoldan gidiyoruz" sıradaki dönüşü sorar (774)
    return /(^| )gidiyoruz( |$)/.test(s) && !(YT.acik && !YT.nav) ? null : { tip: 'yolSec', soru: 1 };
  for (const [rx, tur] of YS_TUR) {
    const m = rx.exec(s);
    if (!m) continue;
    const a = m.index + m[1].length,
      W = s
        .slice(a + m[2].length)
        .split(' ')
        .filter(Boolean),
      // "otoyoldan değil eski yoldan"
      B = s
        .slice(0, a)
        .split(/(?:^| )degil /)
        .pop()
        .split(' ')
        .filter(Boolean),
      sil = YS_DEGIL.test(W[0] || ''); // "otoyola girmeden Ilgaz'a": yol sözüyle birlikte çıkarılır
    // "otoyoldan çıkalım" da otoyolsuzdur
    const degil = W.concat(B).some(w => YS_DEGIL.test(w)) !== (tur === 'oto' && /dan$/.test(m[2]) && /^cik/.test(W[0] || ''));
    if (/degistirme(y\w*|sin\w*)?$/.test(m[2])) return { tip: 'olmaz', ne: 'koru' };
    if (degil && tur !== 'oto' && tur !== 'otosuz') return null;
    const k = { ne: !degil ? tur : tur === 'oto' ? 'otosuz' : 'oto' };
    if (tur === 'no') k.no = /^\d/.test(m[2]) ? +m[2][0] : m[2].startsWith('ilk') ? 1 : AS_SIRA.indexOf(m[2].split(' ')[0]) + 1;
    if (tur === 'ad')
      k.ad = /^[deo] ?\d/.test(m[2])
        ? m[2].toUpperCase().replace(/^([DEO]) ?(\d+).*/, (_, h, n) => (h === 'O' ? 'O-' : h) + n)
        : ilkBuyuk(asOzgun(ham, s, a, a + m[2].indexOf(' '), true));
    const hep = B.concat(W);
    if (hep.every(dolu)) {
      if (!hep.length && (tur === 'oto' || tur === 'ad') && !/dan$|den$/.test(m[2])) return null; // yalnız "otoyol", "D750"
      const soru = hep.some(w => YS_SORU.test(w) || /^(m[iu]|var|hangi\w*)$/.test(w)) && !ysRica(s);
      return Object.assign({ tip: 'yolSec' }, k, soru && { soru: 1 });
    }
    // "Ilgaz'a otoyoldan gidelim", "otoyola girmeden Ilgaz'a yol tarifi", "Ilgaz'a en kısa yol": yer yönelmeyle söylenir
    const son = a + m[2].length + (sil ? 1 + W[0].length : 0),
      soz = (asOzgun(ham, s, 0, Math.max(0, a - 1), true) + ' ' + (son < s.length ? asOzgun(ham, s, son + 1, s.length, true) : '')).trim(),
      sz = asSade(soz),
      git = /(^| )(git|gid|gotur\w*|tarif\w*|yola cik)/.test(sz),
      y =
        git ||
        (/[ae]$/.test(sz) &&
          (/[dt][ae]n$/.test(m[2]) || /^(kisa|hizli)$/.test(tur)) &&
          !asSoruMu(sz) &&
          !AY_YUKLEM.test(sz.split(' ').pop()))
          ? asistanAnla(git ? soz : soz + ' gidelim')
          : null;
    return y && y.tip === 'yolTarifi' && y.hedef ? Object.assign(y, { yolu: k }) : null;
  }
  return null;
}
// "otoyoldan gider misin": soru biçiminde rica
const ysRica = s => /(^| )(git|gir|sec|gec|gid|kullan|al|gotur|bul|goster)\w*( |$)m[iu]s[iu]n/.test(s);
// Yolun otoyol metresi; hızlı konvoyda hesaplıdır (310 hzYol)
const ysOto = r => (r.oto != null ? r.oto : r.st.reduce((t, s) => t + (/^O-\d/.test(yolNo(s.ref) || s.name) ? +s.distance || 0 : 0), 0)),
  // ne kadarı otoyol (310 hzOtoPay); adlar ekrandaki listeyle aynıdır
  ysPay = r => hzOtoPay(ysOto(r), r.d),
  ysTur = (r, R_) =>
    (p => (p > 1 ? 'otoyoldan' : p > 0 ? 'kısmen otoyoldan' : p < 0 && R_.some(x => ysPay(x) > 0) ? 'otoyolsuz' : ''))(ysPay(r)),
  // Yolun okunan adı: "otoyoldan", "otoyolsuz"; öyle iki yol varsa ya da hiçbiri otoyol değilse "D750 üzerinden"
  ysAd = (r, R_ = YT.R) => {
    const t = ysTur(r, R_),
      no = r.no || (r.via || '').split(', ')[0];
    return t && !R_.some(x => x !== r && ysTur(x, R_) === t) ? t : no ? no + ' üzerinden' : t;
  };
// Söylenen yolun ekrandaki (ya da ytTutBul'un bulduğu) yollar içindeki sırası; yoksa -1
function ysSira(k, R_ = YT.R) {
  const hepsi = R_.map((_, i) => i),
    en = (L, f) => (L.length ? L.reduce((a, i) => (f(R_[i]) < f(R_[a]) ? i : a)) : -1),
    sure = r => r.s;
  if (k.ne === 'bu') return YT.sec;
  if (k.ne === 'kisa') return en(hepsi, r => r.d);
  if (k.ne === 'hizli') return en(hepsi, sure);
  if (k.ne === 'no') return k.no <= R_.length ? k.no - 1 : -1;
  if (k.ne === 'baska') return R_.length > 1 ? ((R_ === YT.R ? YT.sec : hzSecili(R_, syDizin(YT.R[YT.sec].g))) + 1) % R_.length : -1;
  if (k.ne === 'ad') {
    const ad_ = araKucuk(k.ad),
      bu = q => q.distance > 1000 && (yolNo(q.ref) === k.ad || araKucuk(q.name || '').startsWith(ad_));
    return en(
      hepsi.filter(i => R_[i].st.some(bu)),
      sure
    );
  }
  // "otoyoldan": otoyolun payı en büyük olanlardan; "otoyolsuz": hiç girmeyenlerden en çabuğu
  const P_ = R_.map(ysPay),
    oto = k.ne === 'oto' && Math.max(0, ...P_);
  return en(
    hepsi.filter(i => (k.ne === 'oto' ? P_[i] === oto : P_[i] < 0)),
    sure
  );
}
const ysYok = k =>
  k.ne === 'no' || k.ne === 'baska'
    ? 'Başka yol bulunamadı.'
    : k.ne === 'ad'
      ? k.ad + ' yolundan giden seçenek bulunamadı.'
      : k.ne === 'oto'
        ? 'Otoyoldan giden yol bulunamadı.'
        : 'Otoyola girmeyen yol bulunamadı.';
/* Hesaplanan yollardan söyleneni seçer (780 'yolTarifi', 774 asYtSor). Dönen: seçilemediyse söylenecek söz, seçildiyse '' */
function ysSec(k) {
  const i = ysSira(k);
  if (i < 0) return ysYok(k);
  ytSec(i);
  ytTut(YT.R[i], 1);
  return '';
}
const ysSoz = (r, R_ = YT.R) => [ysAd(r, R_), asKm(r.d), sureSoz(r.s * 1000)].filter(Boolean).join(', ');
async function asYolSec(k, ham) {
  if (!YT.acik || YT.nav)
    return asKonus(
      YT.nav || asIntikalVar() || AR.w != null || (PTS.length > 1 && R.length && !gzGizli() && !varisVar() && !arsivMi())
        ? 'Hangi yola girilirse ' + (YT.nav ? 'tarif' : 'güzergah') + ' kendiliğinden ona göre değişir.'
        : 'Önce gidilecek yeri söyleyin. Örneğin: Ilgaz’a yol tarifi.'
    );
  if (!(await asYtHazir())) return asYtOlmadi();
  if (!asTurGecerli()) return;
  // duraklı yolda yol servisi seçenek vermez: ekranda olmayan yol, duraksız uçlar arasındaki yollarda aranır (513)
  if (YT.n.length > 2 && k.ne && !/^(no|bu)$/.test(k.ne) && (ysSira(k) < 0 || (YT.R.length < 2 && /^(kisa|hizli|baska)$/.test(k.ne)))) {
    asKonus('Yollar aranıyor…', 0, { ara: true });
    const R_ = await ytTutBul();
    if (!asTurGecerli()) return;
    const i = R_.length ? ysSira(k, R_) : -1;
    if (i < 0) return asKonus(R_.length ? ysYok(k) : 'Yollar şu an alınamadı.');
    if (k.soru) return asKonus('Duraksız ' + ysSoz(R_[i], R_) + '.');
    if (!(await ytTutGec(R_[i], R_))) return YT.acik && asTurGecerli() ? asYtOlmadi() : undefined;
    if (!asTurGecerli()) return;
    asKapat();
    return AS.sesli ? asYtSor(ham) : asKonus('Seçilen yol: ' + ysSoz(R_[i], R_) + '.', 5, { penceresiz: true });
  }
  const tek = YT.R.length < 2 && !/^(oto|otosuz|ad|bu)$/.test(k.ne || '');
  if (k.soru && (!k.ne || k.ne === 'baska' || k.ne === 'kisa' || k.ne === 'hizli')) {
    const i = k.ne === 'kisa' || k.ne === 'hizli' ? ysSira(k) : -1,
      ad_ = j => ['birinci', 'ikinci', 'üçüncü', 'dördüncü'][j] || j + 1 + '.';
    if (tek) return asKonus('Tek yol bulundu: ' + ysSoz(YT.R[0]) + '.');
    if (i >= 0) return asKonus((k.ne === 'kisa' ? 'En kısası ' : 'En çabuğu ') + ad_(i) + ' yol: ' + ysSoz(YT.R[i]) + '.');
    return asKonus(YT.R.map((r, j) => ilkBuyuk(ad_(j)) + ' yol ' + ysSoz(r) + '.').join(' ') + ' Seçili olan ' + ad_(YT.sec) + '.');
  }
  if (k.soru) {
    const i = ysSira(k);
    return asKonus(i < 0 ? ysYok(k) : ilkBuyuk(ysSoz(YT.R[i])) + '. Varış ' + saatSoz(Date.now() + YT.R[i].s * 1000) + '.');
  }
  if (tek && k.ne !== 'no') return asKonus('Tek yol bulundu: ' + ysSoz(YT.R[0]) + '.');
  const yok = ysSec(k);
  if (yok) return asKonus(yok);
  asKapat();
  return AS.sesli ? asYtSor(ham) : asKonus('Seçilen yol: ' + ysSoz(YT.R[YT.sec]) + '.', 5, { penceresiz: true });
}
