// ===== Ortak arayüz altyapısı: ikon, hafif DOM yazıcıları, pencereler, geri tuşu =====
//
// Pencere işaretlemesi (gövdede sabit ya da pencereKur ile üretilmiş):
//   <div class="ov" id="ovX" data-tur="alt|tam|orta" [data-kalici]>
//     <div class="sheet" role="dialog" aria-modal="true">
//       <header class="p-bas"><h2 class="p-baslik">Başlık</h2><button type="button" class="p-kapat" data-kapat aria-label="Kapat">…</button></header>
//       <div class="p-govde">…</div>
//       <footer class="p-alt">…</footer>
//     </div>
//   </div>
// Açık pencere = .ov üzerinde "open" sınıfı. Açıp kapamak için pencereAc / pencereKapat kullanın.
// Pencere hangi yolla kapanırsa kapansın (düğme, perde, aşağı çekme, geri tuşu, Esc) "pencere:kapandi" olayı üretilir;
// kapanınca yapılacak temizlik o olaya bağlanır: ov.addEventListener('pencere:kapandi', …)
// data-kalici: perdeye dokunma, aşağı çekme, geri tuşu ve Esc ile kapanmaz (yanıt bekleyen kutular).

/* Sütunlu düzen: ayrıntılar hep açık bir sütundur, harita yanında durur. Yatay telefonda sütun sağdadır (31); büyük ekranda (GENIS: dizüstü,
   televizyon, yatay tablet) telefondaki parçaların hepsi solda bir sütundadır (96). Ölçüler css'tekilerle aynıdır. Yazdırırken sayfa
   kâğıdın ölçüsüne döner: o sırada "matches" ekrandaki son değerdir, düzen değişmez */
const KAGIT = matchMedia('print'),
  ekranOlcusu = s => {
    const q = matchMedia(s);
    let son = q.matches;
    return {
      get matches() {
        return KAGIT.matches ? son : (son = q.matches);
      },
      degisince: f => q.addEventListener('change', () => KAGIT.matches || f())
    };
  },
  GENIS = ekranOlcusu('screen and (min-width: 900px) and (min-height: 541px)'),
  SUTUN = ekranOlcusu('(orientation: landscape) and (max-height: 540px), screen and (min-width: 900px) and (min-height: 541px)');
// Ekran ölçüsü değişince f çalışır
const olcuDegisince = (q, f) => q.degisince(f);
// Fare tekerleği yana kayan satırı (yer türleri, sekmeler) kaydırır; satırın sonunda sayfa kayar
document.addEventListener(
  'wheel',
  e => {
    const s = !e.deltaX && !e.ctrlKey && e.target.closest && e.target.closest('.cipler,.sekmeler');
    if (!s) return;
    const x = s.scrollLeft;
    s.scrollLeft += e.deltaY;
    if (s.scrollLeft !== x) e.preventDefault();
  },
  { passive: false }
);

// İkon: ik('kapat') → <svg class="ik" aria-hidden="true"><use href="#i-kapat"/></svg>
function ik(ad, sinif) {
  return '<svg class="ik' + (sinif ? ' ' + sinif : '') + '" aria-hidden="true"><use href="#i-' + ad + '"/></svg>';
}

// Değer değişmediyse DOM'a dokunmayan yazıcılar (sık çağrılan güncellemelerde düzen/boyama maliyetini önler)
function yaz(el, metin) {
  if (!el) return;
  metin = metin == null ? '' : String(metin);
  if (el._yz !== metin) {
    el._yz = metin;
    el.textContent = metin;
  }
}
// Yazıyı iki parçada yazar (a + b tek yazı gibi okunur): yer yoksa parçalar css ile ayrı satıra geçer ya da ikincisi gizlenir
function yazIki(el, a, b) {
  if (!el || !b) return yaz(el, a);
  if (el._yz === a + b) return;
  yaz(el, a + b);
  el.innerHTML = '<span></span><span></span>';
  el.firstChild.textContent = a;
  el.lastChild.textContent = b;
}
function htmlYaz(el, html) {
  if (!el) return false;
  html = html == null ? '' : String(html);
  if (el._hy === html) return false;
  el._hy = html;
  el.innerHTML = html;
  return true;
}
/* Sonradan satır eklenen listeyi yazar; değişmeyen satırların düğümü yerinde kalır. iPhone, parmak basılıyken düğümü yenilenen
   satırın dokunuşunu saymaz: geç gelen sonuç, tam o anda basılan satırı yutmasın. */
function listeYaz(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const esle = (eski, yeni) => {
    const E = [...eski.childNodes],
      Y = [...yeni.childNodes];
    Y.forEach((y, i) => {
      const e = E[i];
      if (!e) eski.append(y);
      else if (e.className === 'liste' && y.className === 'liste') esle(e, y);
      else if (!e.isEqualNode(y)) e.replaceWith(y);
    });
    E.slice(Y.length).forEach(e => e.remove());
  };
  esle(el, t.content);
}
function gizle(el, gizli) {
  if (el && el.hidden !== !!gizli) el.hidden = !!gizli;
}
function sinifYaz(el, ad, var_) {
  if (el && el.classList.contains(ad) !== !!var_) el.classList.toggle(ad, !!var_);
}
// Menü satırının (ya da herhangi bir düğmenin) durum etiketi: menuDurum('bSes', true) → "Açık" (yeşil), false → "Kapalı",
// menuDurum('bGorunum', 'Koyu') → serbest kısa metin, menuDurum('bX', 'Zayıf', 'uyari') → tonlu metin, null/'' → etiket gizlenir.
// Düğmenin adını değiştirmez; durum, satırın içindeki <span class="etiket" data-durum> öğesine yazılır (yoksa sona eklenir)
// ve aç/kapa durumları aria-pressed ile de bildirilir. Ton: olumlu | uyari | tehlike | bilgi | komuta | vurgu.
function menuDurum(id, durum, ton) {
  const el = typeof id === 'string' ? $(id) : id;
  if (!el) return;
  const metin = durum === true ? 'Açık' : durum === false ? 'Kapalı' : durum == null ? '' : String(durum);
  if (typeof durum === 'boolean') el.setAttribute('aria-pressed', durum ? 'true' : 'false');
  else el.removeAttribute('aria-pressed');
  let d = el.querySelector('[data-durum]');
  if (!d) {
    if (!metin) return;
    d = document.createElement('span');
    d.setAttribute('data-durum', '');
    el.appendChild(d);
  }
  const sinif = 'etiket' + (ton ? ' ' + ton : durum === true ? ' olumlu' : '');
  if (d.className !== sinif) d.className = sinif;
  if (d.dataset.durum !== metin) d.dataset.durum = metin;
  // yaz()'ın önbelleği değil asıl metin karşılaştırılır: eski kod etikete doğrudan yazmış olabilir
  if (d.textContent !== metin) d.textContent = metin;
  gizle(d, !metin);
}
// Sayı rozeti (okunmamış mesaj, bekleyen başvuru…): rozetYaz('anMesaj', 3) → "3"; 0/boş → rozet boşalır (boş rozet
// kendiliğinden gizlenir); 99'dan büyük → "99+". Rozet, öğenin içindeki .rozet'tir (yoksa sona eklenir).
function rozetYaz(id, sayi) {
  const el = typeof id === 'string' ? $(id) : id;
  if (!el) return;
  const n = +sayi || 0;
  let r = el.querySelector('.rozet');
  if (!r) {
    if (!n) return;
    r = document.createElement('b');
    r.className = 'rozet';
    el.appendChild(r);
  }
  yaz(r, n ? (n > 99 ? '99+' : String(n)) : '');
}

// ---- Geri tuşu (Android) / geri kaydırma: en son açılan katmanı kapatır ----
// Açılan her katman (pencere, çekmece…) geriEkle ile kaydolur; kapanınca geriSil. Tarayıcı geçmişi bu yığınla eşit tutulur:
// her açık katman için geçmişte bir kayıt ({hk: sırası}). Açılışın kaydı aynı görevin sonunda eklenir (katman ekranda
// görünmeden: hemen ardından gelen geri tuşu ya da sayfa yenileme kaydı bulur); kapanışlar toplanıp tek geri gidişle silinir.
// gidiyor: sayfa yeniden yükleniyor ya da başka adrese gidiyor; o sırada geçmişte gezinmek (history.go) o gidişi iptal eder.
// donus: bizim başlattığımız geri gidiş sürüyor; bitene dek kayıt eklenmez (gidişle yarışır), bitince yeniden eşitlenir.
const GERI = { yigin: [], derinlik: 0, bekleyen: 0, hemen: 0, donus: 0, gidiyor: 0 };
function geriKayit() {
  try {
    return (history.state && history.state.hk) || 0;
  } catch (_) {
    return 0;
  }
}
// Geride bu belgenin adresini taşıyan kaç kayıt var (katman kayıtları aynı adresi taşır). Geri gidiş bunu aşmaz:
// uygulamanın dışına (önceki sayfaya, boş sayfaya) gidilmez. Navigation API olmayan ya da eklenen kaydı görmeyen (`kor`) tarayıcıda
// sınır bilinmez.
function geriPayi() {
  try {
    const su = window.navigation && navigation.currentEntry;
    if (!su || GERI.kor) return Infinity;
    const g = navigation.entries();
    let k = 0;
    while (su.index - k > 0 && g[su.index - k - 1] && g[su.index - k - 1].url === su.url) k++;
    return k;
  } catch (_) {
    return Infinity;
  }
}
function geriEsitle() {
  clearTimeout(GERI.bekleyen);
  GERI.bekleyen = 0;
  if (GERI.gidiyor || GERI.donus) return;
  const hedef = GERI.yigin.length;
  try {
    while (GERI.derinlik < hedef) {
      const su = window.navigation && navigation.currentEntry;
      history.pushState({ hk: GERI.derinlik + 1 }, '');
      GERI.derinlik++;
      // Safari'nin gizli sekmesinde Navigation API eklenen kaydı görmez: ona uyulunca kapanan pencerenin kaydı geçmişte kalıyordu
      if (su && navigation.currentEntry === su && geriKayit() === GERI.derinlik) GERI.kor = 1;
    }
    if (GERI.derinlik <= hedef) return;
    // sayfa yüklenirken geçmişte gezinmek yüklemeyi bölebilir: yükleme bitince
    if (document.readyState !== 'complete') {
      addEventListener('load', geriPlanla, { once: true });
      return;
    }
    const n = Math.min(GERI.derinlik - hedef, geriPayi());
    if (n > 0) {
      // popstate 1 sn içinde gelmezse (gidilemedi, gidiş iptal oldu) bulunulan kayıt hedef sırada sayılır; gidiş
      // yinelenmez: geç gelen bir gidişin üstüne ikincisi eklenirse uygulamanın dışına çıkılabilirdi
      GERI.donus = setTimeout(() => {
        GERI.donus = 0;
        geriSabitle(hedef);
      }, 1000);
      history.go(-n);
    } else geriSabitle(hedef);
  } catch (_) {}
}
// Geride uygulamanın kaydı kalmadı: bulunulan kayıt istenen sıraya çekilir (geri tuşu bir sonraki basışta uygulamadan çıkar)
function geriSabitle(hedef) {
  try {
    history.replaceState({ hk: hedef }, '');
  } catch (_) {}
  GERI.derinlik = hedef;
  geriPlanla();
}
// Kapanışlar görev sonunda toplanır (setTimeout); açılışlar aynı görevin sonunda işlenir (hemen)
function geriPlanla(hemen) {
  if (hemen === true) {
    if (!GERI.hemen) {
      GERI.hemen = 1;
      queueMicrotask(() => {
        GERI.hemen = 0;
        geriEsitle();
      });
    }
    return;
  }
  if (!GERI.bekleyen) GERI.bekleyen = setTimeout(geriEsitle, 0);
}
// alta: açık olan pencerelerin altına girer (yer kartı açılınca arkasında haritanın da tam ekran olması, 562): geri önce kartı kapatır
function geriEkle(ad, kapat, alta) {
  const i = GERI.yigin.findIndex(g => g.ad === ad);
  if (i >= 0) GERI.yigin.splice(i, 1);
  else katDegisti(true);
  GERI.yigin[alta ? 'unshift' : 'push']({ ad, kapat });
  geriPlanla(true);
}
function geriSil(ad) {
  const i = GERI.yigin.findIndex(g => g.ad === ad);
  if (i < 0) return;
  GERI.yigin.splice(i, 1);
  katDegisti(false);
  geriPlanla();
}
// Geçmiş eşitlemesi bitince çözülür (en çok ~1,2 sn). Sayfayı yeniden yüklemeden ya da başka adrese gitmeden önce beklenir:
// pencere kapanırken planlanan history.go, hemen ardından başlayan gidişi iptal eder (yenile() bunu kendisi yapar).
function geriBitti() {
  return new Promise(coz => {
    const bak = n => (n < 48 && (GERI.bekleyen || GERI.hemen || GERI.donus) ? setTimeout(() => bak(n + 1), 25) : coz());
    bak(0);
  });
}
try {
  // Navigation API olan tarayıcılarda başka belgeye her gidiş kendiliğinden anlaşılır (location.reload/replace, bağlantı);
  // gidiş gerçekleşmezse (indirme, tel: bağlantısı, iptal) eşitleme 3 sn sonra yeniden açılır
  if (window.navigation && navigation.addEventListener)
    navigation.addEventListener('navigate', e => {
      if (e.destination.sameDocument || e.navigationType === 'traverse' || e.downloadRequest) return;
      clearTimeout(GERI.gidiyor);
      GERI.gidiyor = setTimeout(() => {
        GERI.gidiyor = 0;
        geriPlanla();
      }, 3000);
    });
} catch (_) {}
// sayfa, bir katman açıkken yenilendiyse geçmişte bizim kaydımız kalmıştır: derinlik oradan alınır, eşitleme geri sarar
// (yükleme bitince; geride uygulamanın kaydı yoksa sarılmaz, kayıt sıfırlanır)
GERI.derinlik = geriKayit();
if (GERI.derinlik) geriPlanla();
window.addEventListener('popstate', () => {
  const simdi = geriKayit();
  if (GERI.donus) {
    // bizim geri gidişimiz geldi: sıra kayıttan okunur, arada açılan katman olduysa yeniden eşitlenir
    clearTimeout(GERI.donus);
    GERI.donus = 0;
    GERI.derinlik = simdi;
    geriEsitle();
    return;
  }
  // kullanıcının geri tuşu: aradaki katmanlar en üstten başlayarak kapanır
  const geri = GERI.derinlik - simdi;
  GERI.derinlik = simdi;
  for (let i = 0; i < geri; i++) {
    const g = GERI.yigin.pop();
    if (!g) break;
    try {
      g.kapat();
    } catch (_) {}
  }
  geriPlanla();
});

/* ---- Açılan ekranın altında kalan parmak (v264) ----
   Pencereler, "Tümü" ve harita bir anda yerinde açılıp kapanır: dokunuş bitmeden parmağın altına başka bir düğme gelebilir. Tarayıcı, parmak
   kalkınca tıklamayı o an orada durana verir: ses düğmesi basılı tutulunca açılan pencerede bir anahtar değişiyordu. Şu tıklamalar sayılmaz:
   - basılıyken bir katman açıldı ya da kapandıysa o basışınki,
   - katman açılalı 0,3 sn olmadan başlayan dokunuşunki (çift dokunuşun ikincisi: "Durdur"a iki kez dokunan, soruyu görmeden "Evet" demiş olmasın),
   - katman kapanalı 0,3 sn olmadan aynı yere yinelenen dokunuşunki ("Vazgeç"in altından çıkan kutuya basılmış olmasın).
   Süre, değişen ekranın göründüğü andan sayılır; o ana dek yapılan dokunuş eski ekrana yapılmıştır, nerede olursa olsun sayılmaz. Dokunuşun saati
   parmağın değdiği andır, işlendiği an değil: yavaş telefonda ekranın açılması yarım saniye sürebilir, o sıradaki dokunuş ancak sonra işlenir.
   Katman = geri tuşuyla kapanan her şey (geriEkle, geriSil). Ana ekranla harita yer değiştirince (562) ve ana düğmenin işi değişince (560) de
   katDegisti(false) denir. Klavye ve betik tıklaması etkilenmez. */
const DOKUN = { kat: 0, bas: 0, yut: false, x: 0, y: 0, acT: -1e6, kapT: -1e6, kx: 0, ky: 0 };
function katDegisti(acildi) {
  const t = acildi ? 'acT' : 'kapT',
    gorundu = () => {
      if (DOKUN[t] === Infinity) DOKUN[t] = performance.now();
    };
  DOKUN.kat++;
  DOKUN[t] = Infinity;
  if (!acildi) {
    DOKUN.kx = DOKUN.x;
    DOKUN.ky = DOKUN.y;
  }
  requestAnimationFrame(() => setTimeout(gorundu));
  setTimeout(gorundu, 600); // çizim gelmezse (arkadaki sayfa) dokunuşlar yutulup kalmasın
}
addEventListener(
  'pointerdown',
  e => {
    const simdi = performance.now(),
      gec = simdi - e.timeStamp,
      an = gec > 0 && gec < 1000 ? e.timeStamp : simdi, // dokunuşa başka saat yazan tarayıcıda işlendiği an
      kap = an - DOKUN.kapT;
    DOKUN.yut =
      e.pointerType === 'touch' &&
      (an - DOKUN.acT < 300 || kap < 0 || (kap < 300 && Math.hypot(e.clientX - DOKUN.kx, e.clientY - DOKUN.ky) < 40));
    DOKUN.bas = DOKUN.kat;
    DOKUN.x = e.clientX;
    DOKUN.y = e.clientY;
  },
  { capture: true, passive: true }
);
// basışı bildirmeyen eski tarayıcıda hiçbir tıklama yutulmaz: hangisinin sayılmayacağı bilinemez
const dokunSayilir = () => !window.PointerEvent || (!DOKUN.yut && DOKUN.bas === DOKUN.kat);
['mousedown', 'click'].forEach(o =>
  addEventListener(
    o,
    e => {
      if (!e.isTrusted || !e.detail || dokunSayilir()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true
  )
);

/* ---- Ekranın kenarı (v264) ----
   iPhone, ekranın kenarından başlayan kaydırmayı "geri" ya da "ileri" sayar, bütün ekranı parmakla birlikte kaydırır: harita ya da sağ kenarda duran
   ses düğmesi çekilince ekran oynuyor, açık harita kapanıyordu. Ana ekranda, haritada ve sürerken kenara değen parmak yalnız uygulamanındır;
   pencerelerde kenardan geri dönüş durur. Önlenen dokunuşun tıklaması gelmez: kıpırdamadan kalkan parmağınki buradan verilir.
   Kaydırılan alanı olan parçaya (ayrıntılar, pencere) verilmez: orada kaydırma başlayamaz */
function kenarTut(kap) {
  if (navigator.standalone == null) return; // yalnız iPhone ve iPad
  let d = null;
  kap.addEventListener(
    'touchstart',
    e => {
      const { clientX: x, clientY: y } = e.touches[0];
      d = null;
      if (!e.cancelable || e.touches.length > 1 || (x > 28 && x < innerWidth - 28)) return;
      e.preventDefault();
      d = { x, y, t: e.timeStamp, h: e.target.closest('button') || e.target };
    },
    { passive: false }
  );
  kap.addEventListener('touchend', e => {
    const { clientX, clientY } = e.changedTouches[0],
      s = d;
    d = null;
    if (!s || s.h.disabled || !dokunSayilir() || Math.hypot(clientX - s.x, clientY - s.y) >= 8) return;
    if (s.h.tagName !== 'BUTTON' && e.timeStamp - s.t > 500) return; // haritada basılı tutmak ayrı iştir
    s.h.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX, clientY }));
  });
}
['ustKap', 'mapw', 'hrtCubuk', 'altNav', 'fAsist', 'ytNav', 'ytSur', 'sarjE'].forEach(k => kenarTut($(k)));

// ---- Pencereler ----
const PENCERE = { yigin: [], kat: 0, sayac: 0 };
function pencereBul(x) {
  return typeof x === 'string' ? $(x) : x;
}
function pencereAd(ov) {
  return ov.id || ov._pid || (ov._pid = 'p' + ++PENCERE.sayac);
}
function pencereDurum(ov) {
  const acik = ov.classList.contains('open');
  if (acik === !!ov._acik) return;
  ov._acik = acik;
  const y = PENCERE.yigin,
    i = y.indexOf(ov),
    ad = 'p:' + pencereAd(ov);
  if (i >= 0) y.splice(i, 1);
  if (acik) {
    y.push(ov);
    ov.style.setProperty('--kat', String(++PENCERE.kat));
    ov.setAttribute('aria-hidden', 'false');
    // kalıcı pencere geri tuşunu yutar (uygulamadan çıkılmasın); diğerleri geri tuşuyla kapanır
    const kapat = () => (ov.hasAttribute('data-kalici') ? geriEkle(ad, kapat) : pencereKapat(ov));
    geriEkle(ad, kapat);
  } else {
    ov.setAttribute('aria-hidden', 'true');
    geriSil(ad);
    if (!y.length) PENCERE.kat = 0;
  }
  sinifYaz(document.documentElement, 'pencere-acik', y.length > 0);
  toastTasi(acik);
  ov.dispatchEvent(new CustomEvent(acik ? 'pencere:acildi' : 'pencere:kapandi', { bubbles: true }));
}
const pencereGozcu = new MutationObserver(kayitlar => {
  for (const k of kayitlar) pencereDurum(k.target);
});
function pencereIzle(ov) {
  if (!ov || ov._pz) return;
  ov._pz = 1;
  pencereGozcu.observe(ov, { attributes: true, attributeFilter: ['class'] });
  if (!ov.classList.contains('open')) ov.setAttribute('aria-hidden', 'true');
  pencereDurum(ov);
}
function pencereAc(x) {
  const ov = pencereBul(x);
  if (!ov) return null;
  pencereIzle(ov);
  ov.classList.add('open');
  pencereDurum(ov);
  return ov;
}
function pencereKapat(x) {
  const ov = pencereBul(x);
  if (!ov) return;
  ov.classList.remove('open');
  if (ov._pz) pencereDurum(ov);
}
function pencereAcikMi(x) {
  const ov = pencereBul(x);
  return !!(ov && ov.classList.contains('open'));
}
function pencereUst() {
  return PENCERE.yigin[PENCERE.yigin.length - 1] || null;
}
// Pencereyi yoksa kurar, varsa verilen bölümlerini günceller. baslik düz metindir; govde ve alt HTML'dir (içindeki veriler esc() ile kaçırılmalı).
// sec: { baslik, govde, alt, tur: 'alt' | 'tam' | 'orta', sinif, kalici }
function pencereKur(id, sec) {
  sec = sec || {};
  let ov = $(id);
  if (!ov) {
    ov = document.createElement('div');
    ov.id = id;
    ov.className = 'ov';
    ov.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true"><header class="p-bas"><h2 class="p-baslik"></h2><button type="button" class="p-kapat" data-kapat aria-label="Kapat">' +
      ik('kapat') +
      '</button></header><div class="p-govde"></div></div>';
    document.body.appendChild(ov);
  }
  pencereIzle(ov);
  const sh = ov.querySelector('.sheet');
  if (sec.tur) ov.dataset.tur = sec.tur;
  if (sec.sinif) for (const s of sec.sinif.split(/\s+/)) if (s) ov.classList.add(s);
  if (sec.kalici != null) ov.toggleAttribute('data-kalici', !!sec.kalici);
  if (sec.baslik != null) yaz(sh.querySelector('.p-baslik'), sec.baslik);
  if (sec.govde != null) sh.querySelector('.p-govde').innerHTML = sec.govde;
  if (sec.alt != null) {
    let a = sh.querySelector('.p-alt');
    if (!sec.alt) {
      if (a) a.remove();
    } else {
      if (!a) {
        a = document.createElement('footer');
        a.className = 'p-alt';
        sh.appendChild(a);
      }
      a.innerHTML = sec.alt;
    }
  }
  return ov;
}
// gövdedeki sabit pencereler ve sonradan gövdeye eklenenler izlenir
document.querySelectorAll('.ov').forEach(pencereIzle);
try {
  new MutationObserver(kayitlar => {
    for (const k of kayitlar) for (const n of k.addedNodes) if (n.nodeType === 1 && n.classList.contains('ov')) pencereIzle(n);
  }).observe(document.body, { childList: true });
} catch (_) {}
// [data-kapat] düğmesi ve perdeye dokunma
document.addEventListener('click', e => {
  const t = e.target;
  if (!t || !t.closest) return;
  const b = t.closest('[data-kapat]');
  if (b) {
    const ov = b.closest('.ov');
    if (ov) pencereKapat(ov);
    return;
  }
  if (t.classList.contains('ov') && t.classList.contains('open') && !t.hasAttribute('data-kalici')) pencereKapat(t);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const ov = pencereUst();
  if (ov && !ov.hasAttribute('data-kalici')) pencereKapat(ov);
});
// alttan açılan pencere, başlığından aşağı çekilince kapanır (parmağı izlemez, kaymaz)
(() => {
  let ov = null,
    y0 = 0;
  document.addEventListener(
    'touchstart',
    e => {
      const bas = e.target.closest && e.target.closest('.p-bas'),
        o = bas && !e.target.closest('button,input,select,textarea,a') && bas.closest('.ov.open');
      ov = o && !o.hasAttribute('data-kalici') && (o.dataset.tur || 'alt') === 'alt' ? o : null;
      y0 = e.touches[0].clientY;
    },
    { passive: true }
  );
  document.addEventListener('touchend', e => {
    if (ov && e.changedTouches[0].clientY - y0 > 90) pencereKapat(ov);
    ov = null;
  });
  document.addEventListener('touchcancel', () => (ov = null));
})();
// Yazı alanı mı: ekran klavyesi bunun için açılır
const yaziAlani = a =>
  !!a &&
  (a.tagName === 'TEXTAREA' ||
    (a.tagName === 'INPUT' && !/^(?:button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/.test(a.type)));
const yaziyorMu = () => yaziAlani(document.activeElement);
/* iPhone ana ekran uygulamasında kök 100vh'dir (00-temel.css): iOS görünen alanı buna büyütür ve alttaki boş şerit kalkar. Büyütmediyse
   (sayfa kaydırılabilir kaldı) kök eski boyuna döner; uygulama öne gelince, klavye kapanınca, telefon döndürülünce yeniden denenir (toparla).
   v264: klavye açıkken karar verilmez. innerHeight orada klavyeyle birlikte küçülebiliyor; "büyütmedi" sanılıyor, 2,5 saniyeden uzun yazınca kök
   kısalıyor ve öyle kalıyordu: alttaki her şey üst şerit kadar (59 px) yukarıda, altı boş, uygulama arkaya alınana dek. iOS'un kendisi de klavye
   kapanınca alanı kısa bırakabiliyor: kök kısaltılıp geri uzatılınca yeniden ölçer (parçalar köke göre dizilmez, ekranda bir şey oynamaz).
   EKRAN: ölçüler (px, 0 = tam ekran); yazi: son yazıştan sonra eksik kalan (hemen, 2 sn sonra) ve klavyenin ölçüleri (KLV) */
const EKRAN = { ilk: null, son: null, yazi: null };
(() => {
  const ios = navigator.standalone === true;
  if (!ios && !matchMedia('(display-mode: standalone)').matches) return;
  const kok = document.documentElement,
    eksik = () => (innerHeight > innerWidth ? Math.round(screen.height - innerHeight) : 0),
    kisa = v => kok.classList.toggle('kisa-ekran', v);
  let zBak = 0,
    zTop = 0,
    tur = 0,
    yazdi = false,
    ilk = 0;
  const bak = () => {
    clearTimeout(zBak);
    zBak = setTimeout(() => {
      if (yaziyorMu()) return;
      EKRAN.son = eksik();
      if (kok.scrollHeight <= innerHeight + 2) return;
      kisa(true);
      scrollTo(0, 0);
    }, 2500);
  };
  // üç bakış: 0,25 · 0,75 · 2 sn
  const toparla = (i = 0) => {
    if (!ios) return;
    clearTimeout(zTop);
    zTop = setTimeout(() => {
      zTop = 0;
      if (document.hidden || yaziyorMu()) return;
      const e = eksik();
      if (!i) ilk = e;
      if (e > 2 && e < 120) {
        kisa(true);
        setTimeout(() => {
          kisa(false);
          bak();
        }, 60);
      }
      if (i < 2) return toparla(i + 1);
      if (yazdi) store.set('it_yaziEkran', [ilk, e, KLV.kayma, KLV.kalan, KLV.kutu]);
      yazdi = false;
    }, [250, 500, 1200][i]);
  };
  EKRAN.ilk = eksik();
  EKRAN.yazi = store.get('it_yaziEkran');
  bak();
  addEventListener('resize', () => {
    bak();
    if (!zTop && tur++ < 3) toparla(); // düzelmeyen telefonda sürüp gitmesin
  });
  document.addEventListener('focusout', e => {
    if (!yaziAlani(e.target)) return;
    yazdi = true;
    tur = 0;
    toparla();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    tur = 0;
    toparla();
    if (!kok.classList.contains('kisa-ekran')) return;
    kisa(false);
    bak();
  });
})();
// Harita çubuğu ile (ana ekranda ayrıntı satırıyla) alttaki parçanın arası ve kökün altında kalan yer (px): ikisi de 0 olmalı (31
// .ana-ekran)
function yaprakAra() {
  const c = $('hrtCubuk').offsetParent ? $('hrtCubuk') : $('panel').offsetParent && $('panel'),
    n = $('altNav').getBoundingClientRect();
  return [
    n.height && c ? Math.max(0, Math.round(n.top - c.getBoundingClientRect().bottom)) : -1,
    Math.round(screen.height - $('app').getBoundingClientRect().bottom)
  ];
}
/* Ekran klavyesi: altta kapladığı yer kökte --klavye (px) olarak yazılır; pencereler o kadar kısalır, klavyenin üstünde biter (20-pencere.css).
   Yakınlaştırma klavye sayılmaz.
   v264: yer, uygulamanın kendi kutusundan ölçülür. Ana ekrana eklenen iPhone uygulamasında innerHeight klavyeyle birlikte küçülebiliyor: fark 0 çıkıyor,
   pencere klavyenin arkasında kalıyordu. Yazılan alan görünsün diye telefon bütün sayfayı yukarı iter, başlık ve ✕ ekrandan çıkar: sayfa yerine alınır,
   itildiği kadarı alanın içinde durduğu listeye geçer (yazılan yer ekranda aynı yerde kalır). Klavye kapanınca da sayfa yerine döner; parmakla
   çekilemez (00-temel.css), onu geri getiren yalnız burasıdır. Üç denemede dönmeyen telefonda bir daha denenmez.
   KLV ölçümü (px): kayma sayfanın itildiği, kalan yerine alındıktan sonra kalan, kutu uygulamanın altı, görünen alan ve innerHeight */
const KLV = { boy: 0, kayma: 0, kalan: 0, kutu: null };
(() => {
  const vv = window.visualViewport,
    kok = document.documentElement;
  if (!vv) return;
  let kare = 0,
    deneme = 0, // bu alanda kaç kez
    olmuyor = false,
    son = '',
    sonT = 0, // sayfa o yere ne zaman geldi
    geri = null; // itilme listeye aktarıldıysa onu geri alan iş
  const yaz = k => {
    if (k === KLV.boy) return false;
    KLV.boy = k;
    if (k) kok.style.setProperty('--klavye', k + 'px');
    else kok.style.removeProperty('--klavye');
    kok.classList.toggle('klavyede', k > 0);
    return k > 0;
  };
  const aktar = (a, px) => {
    let l = a.parentElement;
    while (l && !(l.scrollHeight > l.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(l).overflowY))) l = l.parentElement;
    const t = l && l.scrollTop;
    if (l) l.scrollTop += px;
    a.scrollIntoView({ block: 'nearest' });
    return () => l && (l.scrollTop = t);
  };
  const yerine = () => {
    scrollTo(0, 0);
    // Chrome görünen alanı scrollTo ile geri getirmez
    if (vv.offsetTop >= 1 && navigator.standalone == null) $('app').scrollIntoView({ block: 'start' });
  };
  const olc = () => {
    kare = 0;
    if (vv.scale > 1.01) return yaz(0);
    const a = document.activeElement,
      kay = Math.round(Math.max(vv.offsetTop, scrollY));
    if (!yaziAlani(a)) {
      geri = null;
      if (kay >= 1) yerine();
      // eski iPhone'da seçim çarkı klavyenin yerinde açılır; 48 px'ten küçük fark adres çubuğudur
      const k = a && a.tagName === 'SELECT' ? Math.round(innerHeight - vv.height - vv.offsetTop) : 0;
      return yaz(k < 48 ? 0 : k);
    }
    const alt = Math.round($('app').getBoundingClientRect().bottom),
      boy = Math.round(vv.height),
      ortulen = kayma => (alt - boy - kayma < 8 ? 0 : alt - boy - kayma),
      denendi = !!geri;
    if (kay >= 1 && ortulen(0) && deneme < 3) {
      // telefonun kendi kaydırması sürerken karışılmaz: 80 ms'dir aynı yerdeyse bitmiştir
      const an = performance.now();
      if (son !== kay + ' ' + boy) {
        son = kay + ' ' + boy;
        sonT = an;
      }
      if (an - sonT < 80) return void setTimeout(planla, 80);
      deneme++;
      if (!geri) {
        KLV.kayma = kay;
        yaz(ortulen(0));
        geri = aktar(a, kay);
      }
      const r = a.getBoundingClientRect();
      if (Math.min(r.bottom, boy) - Math.max(r.top, 0) >= Math.min(r.height, 40) - 1) {
        yerine();
        return void setTimeout(planla, 150);
      }
    }
    if (geri && kay >= 1) {
      geri();
      olmuyor = denendi;
    }
    geri = null;
    KLV.kalan = kay;
    KLV.kutu = [alt, boy, innerHeight];
    if (yaz(ortulen(Math.round(vv.offsetTop)))) a.scrollIntoView({ block: 'nearest' });
  };
  const planla = () => {
    if (!kare) kare = requestAnimationFrame(olc);
  };
  vv.addEventListener('resize', planla);
  vv.addEventListener('scroll', planla);
  addEventListener('scroll', planla);
  document.addEventListener('focusin', e => {
    if (!yaziAlani(e.target)) return;
    deneme = olmuyor ? 3 : 0;
    son = '';
    geri = null;
    setTimeout(planla, 400);
  });
  document.addEventListener('focusout', () => {
    planla();
    setTimeout(planla, 400);
  });
})();
