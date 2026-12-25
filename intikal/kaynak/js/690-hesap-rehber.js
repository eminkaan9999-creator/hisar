// ===== Rehber: yüzlerce personel için gruplu, aranabilir kişi listesi ve yeni sohbet =====
const RUT_SIRA = [
  'Org',
  'Korg',
  'Tümg',
  'Tuğg',
  'Alb',
  'Yb',
  'Bnb',
  'Yzb',
  'Ütğm',
  'Tğm',
  'Asteğm',
  'Kd.Bçvş',
  'Bçvş',
  'Kd.Üçvş',
  'Üçvş',
  'Kd.Çvş',
  'Çvş',
  'Astsb',
  'Uzm.Çvş',
  'Uzm.Onb',
  'Uzm.Er'
];
const RUT_RE = RUT_SIRA.map(r => new RegExp('(^|[.\\s])' + r.replace('.', '\\.') + '\\.', 'i'));
const RH_C = /^[0-9a-z]{6,10}$/; // geçerli hesap kodu
// amac: '' (yeni sohbet) | 'konum' (konum bildiriminin kişisi, 486: kişiye dokununca seçilir, "Kimseye bildirme" satırı)
const RH = { L: [], acik: new Set(), zt: null, komutaAc: false, yukleniyor: false, hata: false, amac: '' };

// Adın rütbe sırası (küçük = kıdemli); rütbesiz ad sona düşer
function rutbeSira(ad) {
  const t = String(ad || '');
  for (let i = 0; i < RUT_RE.length; i++) if (RUT_RE[i].test(t)) return i;
  return 99;
}
// Favori kişilerin kodları
function rehberFav() {
  return new Set(store.get('it_fav') || []);
}
// Kişiyi favorilere ekler ya da çıkarır; yeni durumu döndürür
function rehberFavDegis(c) {
  const f = rehberFav();
  f.has(c) ? f.delete(c) : f.add(c);
  store.set('it_fav', [...f]);
  return f.has(c);
}
// Bu telefondaki hesabın bölüğü (rehber önce onu gösterir)
function rhbBenBl() {
  return String(((store.get('it_hesap') || {}).profil || {}).bl || '').trim();
}
// Rehber penceresini açar: önce eldeki kişilerle çizer, izleyen kayıtları gelince yeniler
function yeniSohbet() {
  return rehberAc('');
}
// Rehberi verilen amaçla açar ('' yeni sohbet, 'konum' konum bildiriminin kişisi)
async function rehberAc(amac) {
  RH.amac = amac || '';
  const bas = [...$('rhBaslik').childNodes].find(n => n.nodeType === 3);
  if (bas) bas.nodeValue = RH.amac === 'konum' ? 'Konum kime bildirilsin?' : 'Rehber';
  $('ysAra').value = '';
  gizle($('ovYeniS').querySelector('[data-is=araTemizle]'), true);
  RH.komutaAc = false;
  RH.acik = new Set(store.get('it_rhAcik') || [rhbBenBl() || 'Diğer']);
  RH.yukleniyor = true;
  RH.hata = false;
  RH.L = rehberKur([]);
  rehberCiz();
  hsBasaAl('ovYeniS');
  pencereAc('ovYeniS');
  const L0 = await izleyenler();
  if (!pencereAcikMi('ovYeniS')) return;
  RH.yukleniyor = false;
  RH.hata = !!izleyenlerHam.hata;
  RH.L = rehberKur(L0);
  rehberCiz();
}
// Kişileri toplar (mesajlaştıklarım, araçlar, izleyen hesaplar); kodu geçersiz ya da gerçek adı olmayanlar atlanır
function rehberKur(L0) {
  const benC = kimBilgi().c,
    H = new Map();
  const ekle = x => {
    if (!x || typeof x.c !== 'string' || !RH_C.test(x.c) || x.c === benC) return;
    H.set(x.c, Object.assign(H.get(x.c) || {}, x));
  };
  Object.values(MS.kisi || {}).forEach(ekle);
  (AR.L || []).forEach(a => {
    if (a && a.c && a.pub) ekle({ c: a.c, pub: a.pub, ad: a.ad });
  });
  (L0 || []).forEach(ekle);
  if (!MS.rhHam || Object.getPrototypeOf(MS.rhHam) !== null) MS.rhHam = Object.assign(Object.create(null), MS.rhHam || {});
  H.forEach((v, c) => (MS.rhHam[c] = v));
  const L = [...H.values()]
    .filter(x => x.pub && gercekAd(x.ad))
    .map(x => {
      const k = kisiBilgi(x.c);
      return Object.assign(k, {
        bl: String(x.bl || '').trim(),
        tk: String(x.tk || '').trim(),
        gr: String(x.gr || '').trim(),
        pub: k.pub || x.pub,
        rs: rutbeSira(k.ad),
        sub: subayMi(k.ad)
      });
    });
  MS.rehber = Object.create(null);
  L.forEach(k => (MS.rehber[k.c] = k));
  return L;
}
// Rütbe sırasına, sonra ada göre sıralar
function rhbSirala(a, b) {
  return a.rs - b.rs || a.ad.localeCompare(b.ad, 'tr');
}
// Tek kişi satırı: dokununca sohbet açılır; yıldız favoriye ekler
function rhbSatir(k, fav, benBl) {
  const alt = [k.bl && k.bl !== benBl ? k.bl : '', k.tk, k.gr || (k.sub ? 'Komutan' : 'Personel')].filter(Boolean).join(' · ');
  return (
    '<div class="satir rhb-satir"><button type="button" class="rhb-kisi" data-c="' +
    esc(k.c) +
    '"><span class="avatar' +
    (k.arac ? ' bilgi' : k.sub ? ' komuta' : '') +
    '" aria-hidden="true">' +
    (k.arac ? ik('kamyon') : esc(basHarf(k.ad))) +
    '</span><span class="satir-govde"><span class="satir-ad kes">' +
    esc(k.ad) +
    '</span><span class="satir-alt kes">' +
    (k.cev ? '<i class="nokta olumlu"></i> çevrimiçi · ' : '') +
    esc(alt) +
    '</span></span></button><button type="button" class="dugme-ik' +
    (fav ? ' uyari' : '') +
    '" data-fav="' +
    esc(k.c) +
    '" aria-pressed="' +
    fav +
    '" aria-label="Favori: ' +
    esc(k.ad) +
    '">' +
    ik('yildiz', fav ? 'rhb-dolu' : '') +
    '</button></div>'
  );
}
// Rehberi çizer: arama sonuçları ya da son konuşulanlar, favoriler, komuta zinciri ve birlik grupları
function rehberCiz() {
  const el = $('ysL'),
    L = RH.L,
    benBl = rhbBenBl(),
    fav = rehberFav(),
    kq = x => katla(String(x || '').replace(/['’`]/g, '')),
    q = kq($('ysAra').value.trim()),
    mod = store.get('it_rhMod') || 'birlik',
    satirlar = K =>
      '<div class="liste' + (K.length > 30 ? ' uzun' : '') + '">' + K.map(k => rhbSatir(k, fav.has(k.c), benBl)).join('') + '</div>';
  $('rhMod')
    .querySelectorAll('[data-m]')
    .forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === mod)));
  yaz($('rhSay'), L.length ? L.length + ' kişi' : '');
  let h =
    RH.amac === 'konum'
      ? kbRehberBas()
      : '<div class="liste"><button type="button" class="satir" data-c=""><span class="avatar vurgu" aria-hidden="true">' +
        ik('kullanicilar') +
        '</span><span class="satir-govde"><span class="satir-ad">Konvoy – herkes</span><span class="satir-alt">Kuruluma bağlı tüm hesaplar</span></span>' +
        ik('ileri', 'satir-ok') +
        '</button></div>';
  if (q) {
    const qs = q.split(/\s+/).filter(Boolean),
      R = L.filter(k => {
        const t = kq(k.ad + ' ' + k.bl + ' ' + k.tk + ' ' + k.gr);
        return qs.every(w => t.includes(w));
      }).sort(rhbSirala);
    h +=
      '<h3 class="bolum-bas">Sonuçlar · ' +
      R.length +
      '</h3>' +
      (R.length ? satirlar(R.slice(0, 80)) : hsBosDurum('ara', 'Kimse bulunamadı', 'Adı, rütbeyi ya da birliği farklı yazmayı deneyin.')) +
      (R.length > 80 ? '<p class="dipnot ub-2">İlk 80 sonuç gösteriliyor; aramayı daraltın.</p>' : '');
    return htmlYaz(el, h);
  }
  const bolum = (bas, K) => (K.length ? '<h3 class="bolum-bas">' + bas + '</h3>' + satirlar(K) : '');
  // son konuşulanlar: özel mesajlaştığım kişiler, en yeni önce
  const son = [],
    benC = kimBilgi().c,
    M = MS.L || [];
  for (let i = M.length - 1; i >= 0 && son.length < 5; i--) {
    const m = M[i];
    if (!(m.ozel || m.to)) continue;
    const c = msjBenim(m, benC) ? m.to && m.to.c : m.kim && m.kim.c;
    if (c && MS.rehber[c] && !son.includes(c)) son.push(c);
  }
  h += bolum(
    'Son konuşulanlar',
    son.map(c => MS.rehber[c])
  );
  h += bolum('Favoriler', L.filter(k => fav.has(k.c)).sort(rhbSirala));
  /* konum bildirimi seçiminde (486) bütün komutanlar başta: komutan çoğu zaman başka birliktedir (ör. tabur karargâhı) ve
     "Diğer birlikler" kapalı grubunda kalmasın */
  const konumKipi = RH.amac === 'konum',
    komuta = L.filter(k => k.sub && (konumKipi || mod === 'tum' || !benBl || k.bl === benBl || k.rs <= 6)).sort(rhbSirala);
  h += bolum(konumKipi ? 'Komutanlar' : 'Komuta zinciri', komuta.slice(0, RH.komutaAc ? 60 : 6));
  if (komuta.length > 6 && !RH.komutaAc)
    h += '<button type="button" class="dugme sessiz kucuk ub-1" data-is="komutaDaha">' + (komuta.length - 6) + ' komutan daha</button>';
  // birlik grupları: katlanır; kapalı grubun satırları açılınca çizilir
  const G = new Map();
  L.forEach(k => {
    const g = k.bl || 'Diğer';
    if (!G.has(g)) G.set(g, []);
    G.get(g).push(k);
  });
  let gruplar = [...G.keys()].sort(
    (a, b) => (b === benBl) - (a === benBl) || (a === 'Diğer') - (b === 'Diğer') || a.localeCompare(b, 'tr')
  );
  const gizli = mod === 'birlik' && benBl ? gruplar.filter(g => g !== benBl) : [];
  if (gizli.length) gruplar = gruplar.filter(g => g === benBl);
  if (gruplar.length) h += '<h3 class="bolum-bas">Birlikler</h3>';
  h += gruplar.map(g => rhbGrup(g, G.get(g), fav, benBl)).join('');
  if (gizli.length) {
    const n = gizli.reduce((t, g) => t + G.get(g).length, 0);
    h +=
      '<button type="button" class="dugme tam ub-3" data-is="tumunuGoster">Diğer birlikler: ' +
      gizli.length +
      ' birlik, ' +
      n +
      ' kişi</button>';
  }
  if (!benBl && L.length)
    h +=
      '<div class="bildiri bilgi ub-3">' +
      ik('bilgi') +
      '<div>Profilinizde bölüğünüzü seçerseniz rehber önce kendi birliğinizi gösterir. <button type="button" class="dugme sessiz kucuk" data-is="profil">Profilimi aç</button></div></div>';
  if (!L.length)
    h += RH.yukleniyor
      ? hsBosDurum('donen', '', 'Kişiler yükleniyor…')
      : RH.hata
        ? hsBosDurum(
            'bulut-yok',
            'Kişi listesi alınamadı',
            'İnternet bağlantınızı kontrol edin.',
            '<button type="button" class="dugme" data-is="rehberYenile">Yeniden dene</button>'
          )
        : hsBosDurum(
            'kullanicilar',
            konumKipi ? 'Bildirim gönderilebilecek kişi henüz yok' : 'Özel mesaj gönderilebilecek kişi henüz yok',
            konumKipi
              ? 'Kişiler uygulamayı açtığında burada görünür.'
              : 'Kişiler uygulamayı açtığında burada görünür; o zamana kadar Konvoy – herkes sohbetini kullanın.'
          );
  htmlYaz(el, h);
}
// Bir birlik grubu: başlık satırı (aç / kapa) ve açıksa kişi satırları aynı listede
function rhbGrup(g, K, fav, benBl) {
  const ac = RH.acik.has(g);
  return (
    '<div class="liste rhb-grup' +
    (ac && K.length > 30 ? ' uzun' : '') +
    '" data-g="' +
    esc(g) +
    '"><button type="button" class="satir sikisik" data-is="grup" aria-expanded="' +
    ac +
    '">' +
    ik(g === benBl ? 'bina' : 'kullanicilar') +
    '<span class="satir-govde"><span class="satir-ad kes">' +
    esc(g) +
    '</span></span><span class="satir-deger">' +
    K.length +
    '</span>' +
    ik(ac ? 'yukari' : 'asagi', 'satir-ok') +
    '</button>' +
    (ac
      ? K.sort(rhbSirala)
          .map(k => rhbSatir(k, fav.has(k.c), benBl))
          .join('')
      : '') +
    '</div>'
  );
}
// Rehberdeki tıklamalar: kişi (sohbet aç), yıldız, grup aç / kapa, kip ve diğer düğmeler
function rehberTikla(e) {
  const t = e.target.closest('[data-c], [data-fav], [data-is], [data-m]');
  if (!t || !$('ovYeniS').contains(t)) return;
  if (t.dataset.m) {
    store.set('it_rhMod', t.dataset.m);
    return rehberCiz();
  }
  if (t.dataset.fav) {
    const on = rehberFavDegis(t.dataset.fav);
    toast(on ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
    return rehberCiz();
  }
  if (t.dataset.c != null) return rehberSec(t.dataset.c);
  const is = t.dataset.is;
  if (is === 'grup') {
    const g = t.closest('.rhb-grup').dataset.g;
    RH.acik.has(g) ? RH.acik.delete(g) : RH.acik.add(g);
    store.set('it_rhAcik', [...RH.acik].slice(-30));
    rehberCiz();
  } else if (is === 'komutaDaha') {
    RH.komutaAc = true;
    rehberCiz();
  } else if (is === 'tumunuGoster') {
    store.set('it_rhMod', 'tum');
    rehberCiz();
  } else if (is === 'araTemizle') {
    $('ysAra').value = '';
    gizle(t, true);
    rehberCiz();
    $('ysAra').focus();
  } else if (is === 'profil') {
    pencereKapat('ovYeniS');
    profilAc(false);
  } else if (is === 'rehberYenile') rehberAc(RH.amac);
}
// Kişi seçildi: rehber kapanır, kişi sohbet listesine eklenir ve sohbet açılır ('' = Konvoy – herkes)
function rehberSec(c) {
  if (c && !RH_C.test(c)) return;
  pencereKapat('ovYeniS');
  if (RH.amac === 'konum') {
    RH.amac = '';
    if (c) {
      const k = MS.rehber && MS.rehber[c];
      if (k) {
        MS.kisi = MS.kisi || {};
        MS.kisi[c] = MS.kisi[c] || { c, ad: k.ad, pub: k.pub, rol: k.rol || '' };
      }
    }
    kbKimeYaz(c);
    return;
  }
  if (c) {
    (MS.rehberSec = MS.rehberSec || new Set()).add(c);
    const k = MS.rehber && MS.rehber[c];
    if (k) {
      MS.kisi = MS.kisi || {};
      MS.kisi[c] = MS.kisi[c] || { c, ad: k.ad, pub: k.pub, rol: k.rol || '' };
    }
  }
  msjAc(c);
}
// Arama kutusuna yazıldıkça (kısa gecikmeyle) rehberi süzer
function rehberAra() {
  gizle($('ovYeniS').querySelector('[data-is=araTemizle]'), !$('ysAra').value);
  clearTimeout(RH.zt);
  RH.zt = setTimeout(rehberCiz, 120);
}
