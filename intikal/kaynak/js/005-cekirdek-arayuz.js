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
function htmlYaz(el, html) {
  if (!el) return false;
  html = html == null ? '' : String(html);
  if (el._hy === html) return false;
  el._hy = html;
  el.innerHTML = html;
  return true;
}
function gizle(el, gizli) {
  if (el && el.hidden !== !!gizli) el.hidden = !!gizli;
}
function sinifYaz(el, ad, var_) {
  if (el && el.classList.contains(ad) !== !!var_) el.classList.toggle(ad, !!var_);
}
// Menü satırının (ya da herhangi bir düğmenin) durum etiketi: menuDurum('bSes', true) → "Açık" (yeşil), false → "Kapalı",
// menuDurum('bIzci', '3 kişi') → serbest kısa metin, menuDurum('bX', 'Zayıf', 'uyari') → tonlu metin, null/'' → etiket gizlenir.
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
  yaz(d, metin);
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
// Açılan her katman (pencere, çekmece…) geriEkle ile kaydolur; kapanınca geriSil. Tarayıcı geçmişi bu yığınla eşit tutulur.
const GERI = { yigin: [], derinlik: 0, yoksay: 0, bekleyen: 0 };
function geriEsitle() {
  GERI.bekleyen = 0;
  const hedef = GERI.yigin.length;
  try {
    while (GERI.derinlik < hedef) {
      history.pushState({ hk: GERI.derinlik + 1 }, '');
      GERI.derinlik++;
    }
    if (GERI.derinlik > hedef) {
      const n = GERI.derinlik - hedef;
      GERI.derinlik = hedef;
      GERI.yoksay++;
      history.go(-n);
    }
  } catch (_) {}
}
function geriPlanla() {
  if (!GERI.bekleyen) GERI.bekleyen = setTimeout(geriEsitle, 0);
}
function geriEkle(ad, kapat) {
  const i = GERI.yigin.findIndex(g => g.ad === ad);
  if (i >= 0) GERI.yigin.splice(i, 1);
  GERI.yigin.push({ ad, kapat });
  geriPlanla();
}
function geriSil(ad) {
  const i = GERI.yigin.findIndex(g => g.ad === ad);
  if (i < 0) return;
  GERI.yigin.splice(i, 1);
  geriPlanla();
}
try {
  // sayfa, bir katman açıkken yenilendiyse geçmişte bizim kaydımız kalmıştır: derinliği oradan al, eşitleme geri sarar
  GERI.derinlik = (history.state && history.state.hk) || 0;
  if (GERI.derinlik) geriPlanla();
} catch (_) {}
window.addEventListener('popstate', () => {
  if (GERI.yoksay > 0) {
    GERI.yoksay--;
    return;
  }
  let simdi = 0;
  try {
    simdi = (history.state && history.state.hk) || 0;
  } catch (_) {}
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
// alttan açılan pencereyi başlığından aşağı çekerek kapatma
(() => {
  let sh = null,
    ov = null,
    y0 = 0,
    dy = 0;
  document.addEventListener(
    'touchstart',
    e => {
      const t = e.target;
      if (!t || !t.closest) return;
      const bas = t.closest('.p-bas');
      if (!bas || t.closest('button,input,select,textarea,a')) return;
      const o = bas.closest('.ov');
      if (!o || !o.classList.contains('open') || o.hasAttribute('data-kalici') || (o.dataset.tur && o.dataset.tur !== 'alt')) return;
      ov = o;
      sh = bas.closest('.sheet');
      y0 = e.touches[0].clientY;
      dy = 0;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchmove',
    e => {
      if (!sh) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      if (dy > 6) {
        sh.style.transition = 'none';
        sh.style.transform = 'translateY(' + dy + 'px)';
      }
    },
    { passive: true }
  );
  const bitir = () => {
    if (!sh) return;
    const s = sh,
      o = ov;
    sh = ov = null;
    s.style.transition = '';
    if (dy > 110) {
      s.style.transform = 'translateY(100%)';
      setTimeout(() => {
        pencereKapat(o);
        s.style.transform = '';
      }, 180);
    } else s.style.transform = '';
  };
  document.addEventListener('touchend', bitir);
  document.addEventListener('touchcancel', bitir);
})();
