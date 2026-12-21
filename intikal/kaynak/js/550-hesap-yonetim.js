// ===== Yönetim (yalnız kurucu): kim neyi görür, birlik yapısı, onay yetkisi =====
// Listede menüdeki adlar görünür (MENU_AD, 560); buradaki ad yalnız yedektir
const YON_OGE = [
  ['bFit', 'Tüm güzergah'],
  ['bFollow', 'Aracı takip et'],
  ['bGG', 'Gece görüşü'],
  ['bIndir', 'Haritayı çevrimdışı indir'],
  ['bYt', 'Yol tarifi'],
  ['bPoi', 'Haritadaki yerler (süzgeç)'],
  ['bRadarYenile', 'Radar ve ışıkları yenile'],
  ['bDuzenle', 'Güzergah ve araçlar'],
  ['bRapor', 'İntikal raporu (PDF)'],
  ['bAyar', 'Bilgi notu biçimi'],
  ['bSes', 'Sesli uyarı'],
  ['bIzl', 'Hesaplar ve izleyenler'],
  ['bAracDavet', 'Araç ekle (davet linki)'],
  ['bAracKatil', 'Bu telefon bir araçta'],
  ['bIzci', 'Arka plan takibi'],
  ['bGuncel', 'Güncelle']
];
const YON_DUZEY = [
  ['herkes', 'Herkes'],
  ['yetkili', 'Yetkililer'],
  ['kurucu', 'Yalnız ben']
];
let YON_SAY = 0; // birlik düzenleyicisindeki bölük kimlik sayacı
let YON_DEGISTI = false; // birlik düzenleyicisinde kaydedilmemiş değişiklik var

// Bu telefondaki hesabın görme düzeyi: kurucu 3, onay yetkilisi 2, diğer herkes 1
function benimSeviye() {
  const h = store.get('it_hesap') || {};
  return h.kurucu ? 3 : h.yetkili ? 2 : 1;
}
// Kurucunun "kim neyi görsün" ayarını menüye ve hesap penceresindeki kısayola uygular; Yönetim öğesini yalnız kurucu görür
function yetkiUygula() {
  try {
    const gor = (store.get('it_ayar') || {}).gor || {},
      sv = benimSeviye(),
      gerek = { herkes: 1, yetkili: 2, kurucu: 3 };
    YON_OGE.forEach(([id]) => gizle($(id), sv < yonGerek(id, gor, gerek)));
    gizle($('bYon'), sv < 3);
    gizle($('hsIzlSatir'), sv < yonGerek('bIzl', gor, gerek)); // kısayol, menüde gizli listeye ikinci kapı olmasın
  } catch (_) {}
}
// Bir menü öğesini görmek için gereken düzey. Onay yetkilisi başvuruları "Hesaplar ve izleyenler" penceresinden onaylar:
// kurucu bu öğeyi "Yalnız ben" yapsa da onay yetkilileri görmeye devam eder (yoksa gelen başvuruyu onaylayamazlar)
function yonGerek(id, gor, gerek) {
  const g = gerek[gor[id]] || 1;
  return id === 'bIzl' ? Math.min(g, 2) : g;
}
// Yönetim penceresini açar (yalnız kurucu); içerik açılırken kurulur
function yonAc() {
  if (benimSeviye() < 3) return;
  pencereKapat('ovMenu');
  yonGorCiz();
  yonBirlikCiz(birlikAl());
  yonSekme('gor');
  hsDurumYaz($('yonBirlikDur'), '');
  pencereAc('ovYon');
  birlikYukle().then(B => {
    if (pencereAcikMi('ovYon') && !YON_DEGISTI) yonBirlikCiz(B);
  });
}
// Yönetim penceresinde sekme seçer ve alt çubukta o sekmenin düğmesini gösterir
function yonSekme(k) {
  $('yonSek')
    .querySelectorAll('[data-k]')
    .forEach(b => {
      sinifYaz(b, 'on', b.dataset.k === k);
      b.setAttribute('aria-selected', String(b.dataset.k === k));
    });
  gizle($('yonGor'), k !== 'gor');
  gizle($('yonBirlikB'), k !== 'birlik');
  gizle($('yonOnayB'), k !== 'onay');
  gizle($('yonKaydet'), k !== 'gor');
  gizle($('yonBirlikK'), k !== 'birlik');
  gizle($('yonHesaplar'), k !== 'onay');
  hsBasaAl('ovYon');
}
// "Kim neyi görsün" listesini çizer: her menü öğesi için üç seçenekli seçici
function yonGorCiz() {
  const gor = (store.get('it_ayar') || {}).gor || {};
  htmlYaz(
    $('yonListe'),
    YON_OGE.map(
      ([id, ad]) =>
        '<div class="yon-oge" data-id="' +
        id +
        '"><span class="yon-ad" id="yonO' +
        id +
        '">' +
        esc(MENU_AD[id] || ad) +
        '</span><div class="bolumlu" role="group" aria-labelledby="yonO' +
        id +
        '">' +
        YON_DUZEY.map(
          ([d, m]) => '<button type="button" data-d="' + d + '" aria-pressed="' + ((gor[id] || 'herkes') === d) + '">' + m + '</button>'
        ).join('') +
        '</div>' +
        (id === 'bIzl' ? '<p class="dipnot">Onay yetkilileri başvuruları buradan onayladığı için "Yalnız ben" seçilse de görür.</p>' : '') +
        '</div>'
    ).join('')
  );
}
// "Kim neyi görsün" ayarını kaydeder (yalnız bu ayar gönderilir, diğer ayarlar ezilmez)
async function yonKaydet() {
  const gor = {};
  $('yonListe')
    .querySelectorAll('.yon-oge')
    .forEach(o => {
      const b = o.querySelector('[aria-pressed=true]'),
        d = b ? b.dataset.d : 'herkes';
      if (d !== 'herkes') gor[o.dataset.id] = d;
    });
  const h = store.get('it_hesap');
  if (!h || !h.c) return;
  const b = $('yonKaydet');
  hsDugmeBekle(b, true);
  const j = await hesapIstek({ islem: 'ayarKaydet', c: h.c, oturum: store.get('it_oturum') || '', veri: { gor } });
  hsDugmeBekle(b, false);
  if (!hesapAyni(h.c)) return;
  if (j && j.tamam) {
    store.set('it_ayar', Object.assign({}, store.get('it_ayar') || {}, { gor }));
    yetkiUygula();
    pencereKapat('ovYon');
    toast('Kaydedildi · tüm telefonlarda birkaç saniye içinde uygulanır');
  } else if (j && j.oturum === 0) hesapYenidenGiris(j.hata);
  else toast((j && j.hata) || 'Bağlantı kurulamadı; kaydedilmedi');
}
// Birlik yapısı düzenleyicisini çizer: her bölük için ad ve virgülle ayrılmış takımlar
function yonBirlikCiz(B) {
  $('yonTabur').value = (B && B.tabur) || '';
  htmlYaz($('yonBolukler'), ((B && B.bolukler) || []).map(yonBolukHTML).join(''));
  YON_DEGISTI = false;
}
// Düzenleyicideki tek bölüğün işaretlemesi
function yonBolukHTML(b) {
  const i = ++YON_SAY;
  return (
    '<div class="kart yigin dar yon-boluk"><div class="alan"><label class="alan-ad" for="yonB' +
    i +
    'Ad">Bölük adı</label><div class="girdi-kap"><input class="girdi" id="yonB' +
    i +
    'Ad" data-alan="ad" autocomplete="off" autocapitalize="words" enterkeyhint="next" maxlength="80" value="' +
    esc((b && b.ad) || '') +
    '"><button type="button" class="dugme-ik tehlike" data-is="bolukSil" aria-label="Bölüğü sil">' +
    ik('cop') +
    '</button></div><span class="alan-hata" hidden></span></div><div class="alan"><label class="alan-ad" for="yonB' +
    i +
    'Tk">Takımlar</label><textarea class="girdi" id="yonB' +
    i +
    'Tk" data-alan="tk" rows="4" autocomplete="off" spellcheck="false">' +
    esc(((b && b.takimlar) || []).join('\n')) +
    '</textarea><span class="alan-hata" hidden></span><span class="alan-not">Her satıra bir takım yazın.</span></div></div>'
  );
}
// Düzenleyiciye boş bir bölük ekler ve adına odaklanır
function yonBolukEkle() {
  const k = $('yonBolukler');
  k.insertAdjacentHTML('beforeend', yonBolukHTML(null));
  k._hy = null;
  YON_DEGISTI = true;
  const a = k.lastElementChild.querySelector('[data-alan=ad]');
  a.focus();
  a.scrollIntoView({ block: 'center' });
}
// Birlik yapısını denetleyip kaydeder; hatalar ilgili alanın altında gösterilir
async function birlikKaydet() {
  const L = [],
    adlar = new Set();
  let ilk = null;
  hsHataTemizle('yon');
  hsDurumYaz($('yonBirlikDur'), '');
  $('yonBolukler')
    .querySelectorAll('.yon-boluk')
    .forEach(k => {
      const adE = k.querySelector('[data-alan=ad]'),
        tkE = k.querySelector('[data-alan=tk]'),
        ad = adE.value.trim().replace(/\s+/g, ' '),
        tk = [
          ...new Set(
            tkE.value
              .split(/[\n,]/)
              .map(x => x.trim().replace(/\s+/g, ' ').slice(0, 60))
              .filter(Boolean)
          )
        ],
        anah = ad.toLocaleLowerCase('tr');
      if (!ad && !tk.length) return; // boş bölük yok sayılır
      const m = !ad ? 'Bölük adını yazın.' : adlar.has(anah) ? 'Bu adla başka bir bölük var.' : '';
      const mt = tk.length > 20 ? 'Bir bölükte en çok 20 takım olabilir.' : '';
      if (m) hsAlanHata(adE, m);
      if (mt) hsAlanHata(tkE, mt);
      if ((m || mt) && !ilk) ilk = m ? adE : tkE;
      adlar.add(anah);
      L.push({ ad: ad.slice(0, 80), takimlar: tk });
    });
  if (ilk) return ilk.focus();
  if (!L.length) return hsDurumYaz($('yonBirlikDur'), 'En az bir bölük yazın.', 'tehlike');
  if (L.length > 40) return hsDurumYaz($('yonBirlikDur'), 'En çok 40 bölük olabilir.', 'tehlike');
  const h = store.get('it_hesap');
  if (!h || !h.c) return;
  const B = { tabur: ($('yonTabur').value || '').trim().replace(/\s+/g, ' ').slice(0, 80) || 'Tabur', bolukler: L },
    b = $('yonBirlikK');
  hsDugmeBekle(b, true);
  const j = await hesapIstek({ islem: 'ayarKaydet', c: h.c, oturum: store.get('it_oturum') || '', veri: { birlik: B } });
  hsDugmeBekle(b, false);
  if (!hesapAyni(h.c)) return;
  if (j && j.tamam) {
    store.set('it_birlik', B);
    YON_DEGISTI = false;
    toast('Birlik yapısı kaydedildi');
  } else if (j && j.oturum === 0) hesapYenidenGiris(j.hata);
  else hsDurumYaz($('yonBirlikDur'), (j && j.hata) || 'Bağlantı kurulamadı; kaydedilmedi.', 'tehlike');
}
