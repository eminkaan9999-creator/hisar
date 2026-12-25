/* ===== v237: Fotoğraftan güzergah =====
   Rota planının, güzergah listesinin ya da yer adları yazılı bir kâğıdın fotoğrafı çekilir (ya da galeriden seçilir) →
   yazı TELEFONUN İÇİNDE okunur (tesseract.js + Türkçe dil verisi, kendi sitemizden: lib/ocr; fotoğraf hiçbir yere gönderilmez) →
   satırlardaki yer adları kendi arama dizinimizde (515) bulunur (aynı adlı yerlerden bir öncekine en yakını; küçük okuma hataları
   düzeltilir) → kullanıcı listeyi görür, istemediğini çıkarır → "Yol tarifine aktar": duraklar sırasıyla yol tarifine girer, yol
   telefonda hesaplanır; oradan plana kaydedilebilir. */
const FRT = { w: null, wP: null };
const FR_YOL = 'lib/ocr/';
// Yazı okuyucuyu bir kez kurar (dosyalar kendi sitemizden; ilk kullanımda ~6 MB iner, sonra telefonda saklı)
function frOkuyucu() {
  if (FRT.w) return Promise.resolve(FRT.w);
  if (!FRT.wP)
    FRT.wP = (async () => {
      if (!window.Tesseract)
        await new Promise((ok, red) => {
          const s = document.createElement('script');
          s.src = FR_YOL + 'tesseract.min.js';
          s.onload = ok;
          s.onerror = red;
          document.head.appendChild(s);
        });
      const tam = u => new URL(FR_YOL + u, location.href).href;
      FRT.w = await Tesseract.createWorker('tur', 1, {
        workerPath: tam('worker.min.js'),
        corePath: tam(''),
        langPath: tam(''),
        gzip: false,
        workerBlobURL: false
      });
      return FRT.w;
    })().catch(e => {
      FRT.wP = null;
      throw e;
    });
  return FRT.wP;
}
// Fotoğraf seçtirir (kamera ya da galeri)
function frBasla() {
  const i = document.createElement('input');
  i.type = 'file';
  i.accept = 'image/*';
  i.onchange = () => {
    if (i.files && i.files[0]) frIsle(i.files[0]);
  };
  i.click();
}
// Fotoğrafı küçültür (en uzun kenar 2000 px; okuma hızı) ve okur
async function frIsle(dosya) {
  const ov = pencereKur('ovFoto', {
    tur: 'tam',
    sinif: 'foto-rota',
    baslik: 'Fotoğraftan güzergah',
    govde: '<div id="frGovde"></div>',
    alt: '<button type="button" class="dugme" id="frYeni">Başka fotoğraf</button><button type="button" class="dugme ana" id="frAktar" disabled>Yol tarifine aktar</button>'
  });
  ov.querySelector('#frYeni').onclick = () => {
    pencereKapat(ov);
    frBasla();
  };
  const g = ov.querySelector('#frGovde');
  const durum = m => htmlYaz(g, '<div class="fr-durum"><span class="dondur"></span><span>' + esc(m) + '</span></div>');
  pencereAc(ov);
  durum('Fotoğraf hazırlanıyor…');
  let metin = '';
  try {
    const bm = await createImageBitmap(dosya),
      o = Math.min(1, 2000 / Math.max(bm.width, bm.height)),
      cv = document.createElement('canvas');
    cv.width = Math.round(bm.width * o);
    cv.height = Math.round(bm.height * o);
    const c = cv.getContext('2d');
    c.filter = 'grayscale(1) contrast(1.35)';
    c.drawImage(bm, 0, 0, cv.width, cv.height);
    durum(FRT.w ? 'Yazı okunuyor…' : 'Yazı okuyucu hazırlanıyor (ilk seferde biraz sürer)…');
    const w = await frOkuyucu();
    durum('Yazı okunuyor… (telefonun içinde)');
    const r = await w.recognize(cv);
    metin = (r && r.data && r.data.text) || '';
  } catch (e) {
    htmlYaz(
      g,
      araBos(
        'uyari',
        'Yazı okunamadı',
        'Fotoğraf açılamadı ya da yazı okuyucu yüklenemedi. Tekrar deneyin; ilk kullanımda internet gerekir.'
      )
    );
    return;
  }
  durum('Yer adları aranıyor…');
  let L_ = [];
  try {
    L_ = await frEslestir(metin);
  } catch (_) {}
  frCiz(ov, L_, metin);
}
// Okunan yazıdan aday yer adları: satırlara ve "-", "→", ">", "," ayraçlarına bölünür; kodlar, saatler, km ve numaralar atılır
function frAdaylar(metin) {
  const A = [];
  String(metin || '')
    .split(/\n+/)
    .forEach(sat =>
      sat.split(/\s[-–—]\s|→|->|>|=>|,|;|\||\//).forEach(p => {
        let t = p
          // \b Türkçe harfleri tanımaz: "Ilıca"nın başındaki "Il" kelime sanılıyordu (v259)
          .replace(/(^|\P{L})[A-ZÇĞİÖŞÜ]{1,4}[- ]?\d+[A-Z]?(?![\p{L}\d])/gu, '$1 ') /* YKN-1, KN3, D400 */
          .replace(/(?:(^|\P{L})saat\s*)?\d+([.,:]\d+)*(\s*(km|kilometre|m|dk|sa|saat)(?!\p{L}))?/giu, '$1 ')
          .replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû' ]/g, ' ')
          .replace(
            /(^|\P{L})(?:kavşağı|kavsagi|kavşak|kontrol|noktası|noktasi|mola|yeri|istikameti|istikamet|yolu|çıkışı|girişi|il|ilçe|köyü|koyu|merkezi|merkez|kışla|kislasi|kışlası|tabur|tugay|bölük)(?!\p{L})/giu,
            ' '
          )
          .replace(/\s+/g, ' ')
          .trim();
        if (t.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, '').length >= 3) A.push({ ham: p.trim(), t });
      })
    );
  return A.slice(0, 40);
}
// Levenshtein (küçük okuma hataları için; en çok 2)
function frFark(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let o = d[0];
    d[0] = i;
    let en = d[0];
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, o + (a[i - 1] === b[j - 1] ? 0 : 1));
      o = t;
      en = Math.min(en, d[j]);
    }
    if (en > 2) return 9;
  }
  return d[b.length];
}
// Adayları dizindeki yerlerle eşleştirir; aynı adlı yerlerden bir önceki bulunan yere (ilk için harita ortasına) en yakını seçilir
async function frEslestir(metin) {
  const D = await yaDizin(),
    ada = new Map();
  for (let i = 0; i < D.n; i++) {
    const k = yaSade(D, i),
      a = ada.get(k);
    if (a) a.push(i);
    else ada.set(k, [i]);
  }
  let onc = haritaMerkez() || [39, 35];
  const turP = t => (t[0] === 'y' ? +t[1] : 5),
    S = [];
  for (const a of frAdaylar(metin)) {
    const k = araKucuk(a.t);
    let ad = ada.get(k),
      tahmin = false;
    if (!ad) {
      /* kelimelerden biri (uzundan kısaya) tam eşleşiyor mu */
      const kel = k
        .split(' ')
        .filter(x => x.length >= 3)
        .sort((x, y) => y.length - x.length);
      for (const x of kel) if ((ad = ada.get(x))) break;
    }
    if (!ad && k.length >= 5) {
      /* okuma hatası: aynı iki harfle başlayan adlarda 1–2 harf farkı */
      const bas = k.slice(0, 2);
      let en = null;
      for (const [kk, rr] of ada)
        if (kk.startsWith(bas)) {
          const f = frFark(k, kk);
          if (f <= (k.length >= 8 ? 2 : 1) && (!en || f < en.f)) en = { f, rr };
        }
      if (en) {
        ad = en.rr;
        tahmin = true;
      }
    }
    if (!ad) {
      S.push({ ham: a.ham, bulunan: null });
      continue;
    }
    const cos = Math.cos((onc[0] * Math.PI) / 180);
    const r = ad
      .map(i => yaKayit(D, i))
      .sort(
        (x, y) =>
          ((x.la - onc[0]) ** 2 + ((x.lo - onc[1]) * cos) ** 2) * (1 + turP(x.tur) * 0.15) -
          ((y.la - onc[0]) ** 2 + ((y.lo - onc[1]) * cos) ** 2) * (1 + turP(y.tur) * 0.15)
      )[0];
    onc = [r.la, r.lo];
    const tur = YA_TUR[r.tur] || r.tur;
    S.push({ ham: a.ham, tahmin, sec: true, bulunan: { ll: [r.la, r.lo], ad: r.ad, alt: tur + ' · ' + ilceTam([r.la, r.lo]) } });
  }
  /* art arda aynı yer tek */
  return S.filter((x, i) => !x.bulunan || !S[i - 1] || !S[i - 1].bulunan || S[i - 1].bulunan.ad !== x.bulunan.ad);
}
// Eşleşme listesini çizer: her satırda okunan yazı → bulunan yer (seç/çıkar)
function frCiz(ov, L_, metin) {
  const g = ov.querySelector('#frGovde'),
    B = L_.filter(x => x.bulunan);
  if (!B.length) {
    htmlYaz(
      g,
      araBos(
        'ara',
        'Yer adı bulunamadı',
        'Fotoğrafta okunabilir yer adı bulunamadı. Yazının net, düz ve iyi ışıkta çekildiğinden emin olun.'
      ) +
        (metin.trim() ? '<details class="fr-ham"><summary>Okunan yazı</summary><pre>' + esc(metin.slice(0, 2000)) + '</pre></details>' : '')
    );
    return;
  }
  const h =
    '<p class="dipnot">Fotoğraf telefonun içinde okundu, hiçbir yere gönderilmedi. Sıra fotoğraftaki gibidir; istemediğiniz satırı çıkarın.</p><div class="liste fr-liste">' +
    L_.map((x, i) =>
      x.bulunan
        ? '<label class="satir fr-satir"><input type="checkbox" data-i="' +
          i +
          '"' +
          (x.sec ? ' checked' : '') +
          '><span class="satir-govde"><span class="satir-ad">' +
          esc(x.bulunan.ad) +
          (x.tahmin ? ' <span class="etiket uyari">tahmin</span>' : '') +
          '</span><span class="satir-alt">' +
          esc(x.bulunan.alt) +
          ' · okunan: “' +
          esc(x.ham.slice(0, 40)) +
          '”</span></span></label>'
        : '<div class="satir fr-satir bulunamadi"><span class="satir-govde"><span class="satir-alt">Bulunamadı: “' +
          esc(x.ham.slice(0, 50)) +
          '”</span></span></div>'
    ).join('') +
    '</div>';
  htmlYaz(g, h);
  const btn = ov.querySelector('#frAktar'),
    say = () => {
      const n = g.querySelectorAll('input:checked').length;
      btn.disabled = n < 2;
      yaz(btn, n < 2 ? 'En az 2 yer seçin' : 'Yol tarifine aktar (' + n + ' yer)');
    };
  g.onchange = e => {
    const c = e.target.closest('input[data-i]');
    if (c) L_[+c.dataset.i].sec = c.checked;
    say();
  };
  say();
  btn.onclick = () => {
    const S = L_.filter(x => x.bulunan && x.sec).map(x => ({ ad: yerAdKisa(x.bulunan.ad), ll: x.bulunan.ll }));
    if (S.length < 2) return;
    pencereKapat(ov);
    try {
      if (YT.nav) ytNavDur();
    } catch (_) {}
    YT.n = S.length > 25 ? S.slice(0, 24).concat(S.slice(-1)) : S; // en çok 25 nokta; varış düşmez
    YT.hepsi = false;
    YT.oto = 0;
    ytAc();
    toast(
      'Güzergah fotoğraftan kuruldu: ' +
        YT.n.length +
        ' nokta' +
        (S.length > 25 ? ' (en çok 25; aradaki son ' + (S.length - 25) + ' yer alınmadı)' : '') +
        '. Plana kaydetmek için alttaki "Plana kaydet".'
    );
  };
}
