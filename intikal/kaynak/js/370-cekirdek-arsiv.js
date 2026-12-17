// ===== Biten intikal arşive alınır: ana ekran temizlenir, GPS modu sürer =====
function arsivAnah() {
  try {
    return yon + ':' + ((CFG && CFG.pv) || 0) + ':' + PTS.length + ':' + (PTS[PTS.length - 1] || [])[2];
  } catch (_) {
    return '';
  }
}
function arsivMi() {
  return !!store.get('it_arsiv') && store.get('it_arsiv') === arsivAnah() && watchId == null;
}
function akGoster(a) {
  document.body.classList.toggle('akGoster', a);
  window.__akAc = a ? 1 : 0;
  try {
    arsivUygula();
  } catch (_) {}
  setTimeout(() => dispatchEvent(new Event('resize')), 50);
}
function arsivUygula() {
  const a = arsivMi();
  document.body.classList.toggle('arsiv', a);
  if (a) {
    try {
      const z = intikalOzet(),
        el = $('akOz'),
        kk = $('arsivKart'),
        eski = Date.now() - z.bit > 12 * 3600e3 && !window.__akAc;
      if (kk) {
        kk.classList.toggle('akKucuk', eski);
        $('akBas').textContent = eski ? '✅ Yeni intikale hazır' : '🎖️ İntikal tamamlandı';
        const b = $('akOzetAc');
        b.hidden = !eski;
        b.textContent =
          'Son intikal: ' +
          (PTS[0][2] || '') +
          ' → ' +
          (PTS[PTS.length - 1][2] || '') +
          (z.gid > 1000 ? ' · ' + Math.round(z.gid / 1000) + ' km' : '') +
          '  ›';
        b.onclick = () => {
          window.__akAc = 1;
          arsivUygula();
        };
      }
      if (el && z.sure > 0) {
        const ks = ms => {
          const d = Math.round(ms / 60000);
          return d >= 1440
            ? Math.floor(d / 1440) + ' g ' + Math.floor((d % 1440) / 60) + ' sa'
            : d >= 60
              ? Math.floor(d / 60) + ' sa ' + (d % 60) + ' dk'
              : d + ' dk';
        };
        el.innerHTML =
          (z.surus ? '<div><b>' + ks(z.surus) + '</b>Sürüş süresi</div>' : '<div><b>' + ks(z.sure) + '</b>Toplam süre</div>') +
          '<div><b>' +
          (z.gid > 1000 ? Math.round(z.gid / 1000) + ' km' : '–') +
          '</b>Gidilen yol</div><div><b>' +
          z.mlN +
          ' mola</b>' +
          (z.mt > 60000 ? ks(z.mt) : 'Mola') +
          '</div><div><b>' +
          (z.oh ? z.oh + ' km/sa' : '–') +
          '</b>Ort. hız</div>';
        el.hidden = false;
      } else if (el) el.hidden = true;
    } catch (_) {}
    try {
      $('arsivAlt').textContent =
        (PTS[0][2] || '') +
        ' → ' +
        (PTS[PTS.length - 1][2] || '') +
        " intikali tamamlandı ve Planlar'a kaydedildi. Ana ekran anlık konumunuzu gösteriyor.";
    } catch (_) {}
  }
}
function arsivKaldir() {
  store.del('it_arsiv');
  arsivUygula();
  try {
    render(true);
  } catch (_) {}
}
setInterval(() => {
  try {
    if (arsivMi() || watchId != null || !R.length) return arsivUygula();
    const tot = CUM[CUM.length - 1];
    if (prog > 0 && tot - prog < YAKIN && !(typeof konvoyCanli === 'function' && konvoyCanli() && CS.yayinSp > 2)) {
      store.set('it_arsiv', arsivAnah());
      arsivUygula();
      toast('İntikal tamamlandı, ana ekran temizlendi');
    }
  } catch (_) {}
}, 15000);
setTimeout(arsivUygula, 1200);
$('akYeni').onclick = () => {
  try {
    gorevAc();
  } catch (_) {
    toast('İntikal oluştur açılamadı');
  }
};
$('akPlan').onclick = () => plAc();
$('akDonus').onclick = () => {
  arsivKaldir();
  setYon('D');
  toast('Dönüş rotası açıldı');
};
$('akRapor').onclick = () => {
  const b = $('bRapor');
  if (b) b.click();
};
$('akEski').onclick = () => {
  document.body.classList.remove('arsiv');
  setTimeout(() => {
    try {
      render('hepsi');
    } catch (_) {}
  }, 100);
  toast('Son rota gösteriliyor; 1 dakika sonra ekran yine temizlenir');
  setTimeout(arsivUygula, 60000);
};
// ===== Navigasyon teması: panel yüksekliklerini izle, hız/varış göstergelerini güncelle =====
// ===== Biten intikalin rotası Planlar'a kendiliğinden kaydedilir: her intikal için bir kez, sessizce, yalnız güzergah (kişi ve araç bilgisi taşınmaz) =====
async function bitenRotaKaydet() {
  try {
    if (!arsivMi() || !hesapVar() || !PTS || PTS.length < 2 || navigator.onLine === false) return;
    const anah = arsivAnah();
    if (!anah || store.get('it_bitenPlan') === anah || bitenRotaKaydet.yuk) return;
    bitenRotaKaydet.yuk = 1;
    try {
      await plOku();
      const p = plBugunden();
      p.a = [];
      const bit = nbSonOlay(EV) || Date.now();
      p.ad = (PTS[0][2] || '') + ' → ' + (PTS[PTS.length - 1][2] || '') + ' (' + new Date(bit).toLocaleDateString('tr-TR') + ')';
      const ayni = x =>
        x.ad === p.ad ||
        (x.n &&
          x.n.length === p.n.length &&
          x.n[x.n.length - 1] &&
          x.n[0] &&
          hav(x.n[x.n.length - 1].ll, p.n[p.n.length - 1].ll) < 200 &&
          hav(x.n[0].ll, p.n[0].ll) < 200);
      if ((PL.L || []).some(ayni) || (await plKaydet(p))) store.set('it_bitenPlan', anah);
    } finally {
      bitenRotaKaydet.yuk = 0;
    }
  } catch (_) {}
}
setTimeout(bitenRotaKaydet, 20000);
setInterval(() => {
  if (!document.hidden) bitenRotaKaydet();
}, 5 * 60000);
let hudYaz = () => {},
  navOlc = () => {};
function haritaBoyut() {
  try {
    map.invalidateSize({ pan: false, animate: false });
  } catch (_) {}
}
try {
  let hbT = 0;
  new ResizeObserver(() => {
    clearTimeout(hbT);
    hbT = setTimeout(haritaBoyut, 80);
  }).observe($('map'));
} catch (_) {}
(() => {
  if (store.get('it_klasik') === 1) return;
  document.body.classList.add('nav');
  haritaBoyut();
  const ol = () => {
    try {
      const h = $('hat'),
        p = $('panel');
      if (h) document.body.style.setProperty('--hh', h.getBoundingClientRect().bottom + 'px');
      if (p) {
        const gor = p.offsetParent !== null && getComputedStyle(p).display !== 'none',
          an = $('altNav');
        document.body.style.setProperty(
          '--ph',
          (gor ? innerHeight - p.getBoundingClientRect().top : an ? innerHeight - an.getBoundingClientRect().top : 0) + 'px'
        );
      }
    } catch (_) {}
  };
  navOlc = ol;
  try {
    const ro = new ResizeObserver(ol);
    ro.observe($('panel'));
    ro.observe($('hat'));
    ro.observe(document.querySelector('header'));
  } catch (_) {}
  addEventListener('resize', ol);
  setTimeout(ol, 300);
  setInterval(ol, 3000);
  hudYaz = () => {
    try {
      const akt = watchId != null || (CS.izle && typeof konvoyCanli === 'function' && konvoyCanli());
      document.body.classList.toggle('hareket', !!(akt && R.length));
      if (!akt) return;
      const v = Math.max(0, Math.round((speed || 0) * 3.6));
      $('nhV').textContent = isFinite(v) ? (v < 3 ? 0 : v) : 0;
      try {
        $('navHiz').querySelector('small').textContent = watchId != null ? 'KM/SA' : 'KONVOY';
      } catch (_) {}
      $('navHiz').classList.toggle('hizli', v > 90);
      const tot = CUM[CUM.length - 1],
        kal = kalanYol(tot);
      $('neKm').textContent = kal >= 10000 ? Math.round(kal / 1000) + ' km' : (kal / 1000).toFixed(1) + ' km';
      const e = eta(last());
      if (e && isFinite(e)) {
        const d = new Date(e);
        $('neVar').textContent = String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
        try {
          const pm = watchId != null ? etaPay(last()) : 0,
            sm = $('neVar').nextElementSibling;
          if (sm) sm.textContent = pm ? 'VARIŞ ±' + pm : 'VARIŞ';
        } catch (_) {}
        const dk = Math.max(0, Math.round((e - Date.now()) / 60000));
        $('neSure').textContent = dk >= 60 ? Math.floor(dk / 60) + ' sa ' + (dk % 60) + ' dk' : dk + ' dk';
      }
    } catch (_) {}
  };
  setInterval(hudYaz, 1000);
})();
