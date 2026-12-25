// ===== Bilgi notu pencereleri: tek dinleyiciyle düğmeler, sekmeler, bant, paylaşım adımları, eşitleme kutusu, biçim ayarları =====
const NOT = { sekme: 'intikal', oto: 0 }; // oto: "Başka olay" sekmesini kullanıcı değil not penceresi seçti
let nAdim = 1;
// Paylaşım adımını gösterir: 1 = önce yazı, 2 = sonra aynı kişiye görsel (vurgulu düğme ve alt yazı değişir)
function nAdimAyar(a) {
  nAdim = a === 2 ? 2 : 1;
  sinifYaz($('nPaylas'), 'ana', nAdim === 1);
  sinifYaz($('notGorselGonder'), 'ana', nAdim === 2);
  yaz(
    $('nAdim'),
    nAdim === 1
      ? 'Önce notu, sonra aynı kişiye görseli gönderin; satırlar bozulmaz.'
      : 'Not gönderildi. Şimdi aynı kişiye görseli gönderin.'
  );
}
// 1. adım: not metnini panoya alır ve paylaşır
async function notYaziGonder() {
  let t = '';
  try {
    if (PTS.length > 1) t = notMetni();
  } catch (_) {}
  if (!t) return;
  try {
    await navigator.clipboard.writeText(t);
  } catch (e) {}
  if (navigator.share) {
    try {
      await navigator.share({ text: t });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  } else toast('Kopyalandı');
  nAdimAyar(2);
  toast('Şimdi görseli gönderin');
  // not uygulama içinden de konvoya gider (aynı metin bir kez; hesap ya da kurulum yoksa gitmez): 365
  notKonvoyaGonder(t, 'i').then(d => {
    if (d && nAdim === 2) yaz($('nAdim'), $('nAdim').textContent.trim() + ' ' + notGittiYazi(d));
  });
}
// 2. adım: durum görselini paylaşır, sonra ilk adıma döner
async function notGorselGonder() {
  await sadeceGorsel();
  nAdimAyar(1);
}
// Not penceresinde sekme seçer: 'intikal' (intikal notu) ya da 'olay' (başka bir olay için anlık not)
function notSekmeSec(ad) {
  NOT.sekme = ad === 'olay' ? 'olay' : 'intikal';
  document.querySelectorAll('#ovNot [data-sekme]').forEach(b => {
    const on = b.dataset.sekme === NOT.sekme;
    sinifYaz(b, 'on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  gizle($('notIntikal'), NOT.sekme !== 'intikal');
  gizle($('notOlay'), NOT.sekme !== 'olay');
  gizle($('notAlt'), NOT.sekme !== 'intikal');
  if (NOT.sekme === 'olay') anlikHazirla();
}
// Tarih-saat grubunu çözer; iki yazımı da okur: "121600 C ARA 26" ve "121600 ARA C 26" (R2-29)
function dtgCoz(t) {
  const m = /^(\d\d)(\d\d)(\d\d)\s*(?:C\s*([^\s\d]+)|([^\s\d]+)\s*C)\s*(\d\d)/i.exec(String(t || '').trim());
  if (!m) return null;
  const ay = AY_TSK.indexOf((m[4] || m[5]).toLocaleUpperCase('tr-TR'));
  if (ay < 0) return null;
  return new Date(2000 + +m[6], ay, +m[1], +m[2], +m[3]).getTime();
}
// Yapıştırılan nottaki OLAY ÖZETİ maddeleri: numarası bir öncekinden büyük paragraflar; maddenin içindeki boş satır
// (sonrasında numaralı paragraf sürüyorsa) maddeye katılır, numarasız ilk bölümde (ör. "Konvoy Beyanı;") okuma biter
function ozetMaddeleri(metin) {
  const oz = String(metin || '').split(/OLAY ÖZETİ[;:]?/i)[1] || '',
    P = oz.split(/\n\s*\n/),
    M = [],
    no = p => +((/^\s*(\d+)\.\s/.exec(p) || [])[1] || 0);
  for (let i = 0; i < P.length; i++) {
    const n = no(P[i]),
      son = M.length ? M[M.length - 1].n : 0;
    if (n > son) M.push({ n, t: P[i].replace(/^\s*\d+\.\s*/, '') });
    else if (!M.length) continue;
    else if (P.slice(i + 1).some(q => no(q) > son)) M[M.length - 1].t += ' ' + P[i];
    else break;
  }
  M.forEach(m => (m.t = m.t.replace(/\s+/g, ' ').trim()));
  return M.filter(m => m.t);
}
// Yapıştırılan (başka telefondan gönderilmiş) nottaki maddeleri alır; geçilen noktalar işlenir, yeni maddeler bunun devamına eklenir.
// Nokta kodu düzenli ifadeye kaçışlı verilir (R2-36); saatler ilk olayın gününden ilerletilir, gece yarısı aşılır (R2-16).
// Yapıştırılan notta geçişi anlatılan ve bu telefonda da yazılmış noktanın otomatik maddesi ikinci kez eklenmez (elle düzeltilmiş olsa da)
function notMetnindenEsitle(metin) {
  const M = ozetMaddeleri(metin);
  if (!M.length) return 0;
  const st0 = EV.find(e => e.k === 0 && e.t === 'gec'),
    yeniIT = [],
    sil = new Set(SIL);
  let son = (st0 && st0.ts) || dtgCoz(yon === 'G' ? N().tG : N().tD) || 0,
    konak = false;
  // 1. madde hareket saatini taşır ("… YÇN saat 08.00’de intikale başlanmıştır"): bu telefonda kaydı yoksa oradan yazılır, raporun kalkışı
  // boş kalmaz (v259). Günü notun OLAY TARİHİ'nden, yoksa bugünden (saat henüz gelmediyse dünden)
  const m1 = !st0 && M[0].n === 1 && /başlanmıştır|hareket edilmiştir/.test(M[0].t) && /saat\s+(\d\d)[.:](\d\d)/i.exec(M[0].t);
  if (m1) {
    const d = new Date(dtgCoz((/OLAY TARİHİ[;:]?\s*(\d{6}[^\n]*)/i.exec(metin) || [])[1]) || son || Date.now());
    d.setHours(+m1[1], +m1[2], 0, 0);
    if (d.getTime() > Date.now() + 60000) d.setDate(d.getDate() - 1);
    son = d.getTime();
    gecilen.add(0);
    EV = EV.filter(e => !(e.k === 0 && e.t === 'gec'));
    EV.push({ k: 0, t: 'gec', ts: son, el: 1 });
  }
  if (!son) son = Date.now() - 12 * 3600e3;
  M.filter(m => m.n >= 2).forEach((m, j) => {
    let ts = null;
    const a = maddeGunAyir(m.t); // "23 Aralık 2026 günü …": gün maddenin saatine geçer, yazısından çıkar (not yazılırken yeniden eklenir)
    m.t = a.t;
    if (a.g > son) son = a.g;
    const s = /saat\s+(\d\d)[.:](\d\d)/i.exec(m.t) || /(\d\d)\.(\d\d)/.exec(m.t);
    if (s) {
      const d = new Date(son);
      d.setHours(+s[1], +s[2], 0, 0);
      // saat geriye gittiyse gece geçilmiştir: konaklamadan sonra hemen, başka yerde 4 saatten çok geri gidince (birkaç dakikalık
      // sıra karışıklığı ertesi gün sayılmaz)
      if (!a.g && son - d.getTime() > (konak ? 0 : 4 * 3600e3)) d.setDate(d.getDate() + 1);
      ts = d.getTime();
    }
    konak = /konakla/i.test(m.t);
    if (ts == null || ts < son) ts = son + 60000;
    son = ts;
    ORD.forEach((pi, k) => {
      if (k === 0) return;
      const kd = kod(k);
      if (!new RegExp(kd.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '(?![0-9])').test(m.t)) return;
      if (/geçilmiştir|giriş yapılmış/.test(m.t)) {
        for (let x = 0; x <= k; x++) gecilen.add(x);
        const t = k === last() ? 'var' : 'gec'; // son nokta varıştır: rapor ve kart yalnız "var" olayına bakar
        EV = EV.filter(e => !(e.k === k && (e.t === 'gec' || e.t === t)));
        EV.push({ k, t, ts });
        sil.add(k + t);
      }
      /* bu telefonda da yazılmış geçişin (ya da varışın) otomatik maddesi, düzeltilmiş hâli notta olduğu için yeniden eklenmez */
      if (/geçil|giriş|çıkış|varıl|ulaşıl/i.test(m.t))
        ['gec', 'var'].forEach(t => {
          if (EV.some(e => e.k === k && e.t === t)) sil.add(k + t);
        });
    });
    yeniIT.push({ id: 'y' + j + '_' + ts, ts, txt: m.t, key: '', el: 1 });
  });
  EV.forEach(e => {
    if (e.t === 'mx') e.notta = 1;
  });
  IT = yeniIT;
  SIL = [...sil];
  prog = Math.max(prog, WPD[Math.max(...[...gecilen])] || 0);
  saveProg();
  try {
    render(false);
  } catch (_) {}
  MD.acik = null;
  notYaz();
  mCiz();
  return yeniIT.length;
}
// "Bu notla eşitle": yapıştırılan notu alır, sonucu söyler
function notEsitleDugme() {
  const n = notMetnindenEsitle($('esTxt').value);
  if (!n) {
    $('esTxt').setAttribute('aria-invalid', 'true');
    toast('Not okunamadı: OLAY ÖZETİ bölümü bulunamadı');
    return;
  }
  $('esTxt').value = '';
  $('esTxt').removeAttribute('aria-invalid');
  notTaslakYaz('es', null);
  toast(n + ' madde alındı, sonraki maddeler ' + (n + 2) + '. maddeden devam eder');
}
// Menü çekmecesini / menü penceresini kapatır (menüden açılan pencereler için)
function menuKapat() {
  try {
    cekmeceKapat();
  } catch (_) {}
  try {
    if (pencereAcikMi('ovMenu')) pencereKapat('ovMenu');
  } catch (_) {}
}
// Bilgi notu biçimi penceresini açar; kaydedilmemiş taslak varsa geri getirir
function ayarAc() {
  menuKapat();
  const taslak = !!SBD && SBD_KIRLI;
  try {
    if (taslak) sbCiz();
    else sbAc();
  } catch (_) {
    /* kayıtlı biçim bozuk: düzenleyici varsayılan biçimle açılır (Kaydet'e dek kayıt değişmez); kurulum bölümüne her durumda
       ulaşılır (v220'deki yedek formun yerine) */
    try {
      SBD = sbVarsayilan(N());
      SBD_KIRLI = false;
      sbCiz();
    } catch (_) {}
  }
  gizle($('ayarTaslak'), !taslak);
  $('af_kod').value = '';
  $('af_kod').removeAttribute('aria-invalid');
  pencereAc('ovAyar');
}
// Biçimi kaydeder; kurulum kodu yapıştırıldıysa yeni kurulumu yükleyip uygulamayı yeniden açar (R3-18: eski anahtar/kanal kalmasın)
function ayarKaydet() {
  const kod = $('af_kod').value.trim();
  if (kod) {
    let c;
    try {
      c = kurulumOku(kod);
    } catch (e) {
      $('af_kod').setAttribute('aria-invalid', 'true');
      $('ayarKurulum').open = true;
      toast('Kurulum kodu geçersiz');
      return;
    }
    kurulumUygula(c); // önceki kurulum farklıysa it_cfgOnceki'ye saklanır (kurulum ekranındaki gibi)
    ['G', 'D'].forEach(y => {
      const st = store.get('it_s_' + y);
      if (st) {
        const t = (c.i && c.i[y]) || {};
        st.it = (t.m || []).map((m, j) => ({ id: 't' + j, ts: m.ts, txt: m.txt }));
        st.sil = (t.sil || []).slice();
        store.set('it_s_' + y, st);
      }
    });
    pencereKapat('ovAyar');
    toast('Yeni kurulum yüklendi, uygulama yeniden açılıyor');
    setTimeout(yenile, 600);
    return;
  }
  if (!SBD) {
    pencereKapat('ovAyar');
    return;
  }
  // yalnız burada değişen gider: başka telefonun bu arada doldurduğu personel, komutan ve plakalar silinmez (v259)
  if (!NB.bekleyen) NB.taban = nbKopya(CFG.n);
  sbKaydet();
  nbDegisti();
  SBD = null;
  SBD_KIRLI = false;
  pencereKapat('ovAyar');
  toast('Bilgi notu biçimi kaydedildi');
  try {
    notYaz();
  } catch (_) {}
}
// Biçim değişikliklerini bırakır ve pencereyi kapatır
function ayarVazgec() {
  SBD = null;
  SBD_KIRLI = false;
  pencereKapat('ovAyar');
}
// Kurulumu bu telefondan kaldırır (onaylı; bütün it_ kayıtları silinir)
async function kurulumKaldir() {
  if (
    !(await onay('Kurulum kaldırılsın mı?', 'Güzergah, bilgi notu ve ilerleme bu telefondan silinir.', { evet: 'Kaldır', tehlike: true }))
  )
    return;
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith('it_'))
      .forEach(k => localStorage.removeItem(k));
  } catch (e) {}
  // adresteki kurulum bağlantısı (#k= / #a=) bırakılır: yoksa açılışta kurulum kendiliğinden geri yüklenirdi
  await geriBitti();
  location.replace(location.pathname + '?v=' + Date.now());
}
Object.assign(NOT_DUGME, {
  tnEksi: () => tnAyar(tnAl() - 1),
  tnArti: () => tnAyar(tnAl() + 1),
  nPaylas: b => dugmeKilit(b, notYaziGonder),
  notGorselGonder: b => dugmeKilit(b, notGorselGonder),
  esBtn: notEsitleDugme,
  mEkle: maddeEkle
});
const AYAR_DUGME = {
  aKaydet: ayarKaydet,
  aKapat: ayarVazgec,
  aKodPay: () => paylas(location.origin + location.pathname + '#k=' + enc(CFG)),
  aSil: kurulumKaldir
};
$('ovNot').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.sekme) {
    NOT.oto = 0;
    notSekmeSec(b.dataset.sekme);
  } else if (NOT_DUGME[b.id]) NOT_DUGME[b.id](b, e);
});
$('ovAyar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !b.disabled && AYAR_DUGME[b.id]) AYAR_DUGME[b.id](b, e);
});
$('ovNot').addEventListener('pencere:kapandi', e => {
  if (e.target !== $('ovNot')) return;
  kayitBekleyen();
  if (MD.acik) {
    MD.acik = null;
    bosMaddeTemizle();
  }
  clearTimeout(anlikTaslakYaz.z);
  anlikTaslakYaz();
});
$('esTxt').addEventListener('input', () => {
  clearTimeout(notEsitleDugme.z);
  notEsitleDugme.z = setTimeout(() => notTaslakYaz('es', $('esTxt').value.trim() ? $('esTxt').value : null), 400);
});
{
  const es = notTaslak().es;
  if (es) $('esTxt').value = es;
}
$('bNot').onclick = notAc;
$('bnGonder').onclick = () => {
  NOT.sekme = 'intikal';
  notAc();
};
$('bnKapat').onclick = bantKapat;
$('bAyar').onclick = ayarAc;
