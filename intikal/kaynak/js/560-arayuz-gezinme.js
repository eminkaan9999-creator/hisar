// ===== Hisar 360 tarzı gezinme: sol çekmece + alt sekme çubuğu =====
const CEK_AD = {
  bCanli: 'Canlı konumumu paylaş (yaya/araç)',
  bHizli: 'Hızlı konvoy (izinsiz)',
  bSesSec: 'Ses seçimi (yol tarifi sesi)',
  bGorev: 'İzinli intikal oluştur',
  bForm: 'Emniyet formları (Form 110, Ek-4)',
  bKural: 'Emniyet ve hız kuralları',
  bYonT: 'Sesli yön tarifi',
  bFit: 'Tüm güzergahı göster',
  bFollow: 'Aracı takip et',
  bGG: 'Gece görüşü',
  bPoi: 'Haritadaki yerler',
  bIndir: 'Çevrimdışı harita',
  bDuzenle: 'Güzergah ve planlar',
  bYt: 'Yol tarifi',
  bRapor: 'İntikal raporu (PDF)',
  bSonInt: 'Son intikal özeti',
  bWSifirla: 'Gösterge yerlerini sıfırla',
  bKart: 'İntikal kartı (paylaşım görseli)',
  bAyar: 'Bilgi notu',
  bSes: 'Sesli uyarılar',
  bProfil: 'Profilim',
  bIzl: 'Hesaplar ve izleyenler',
  bAracDavet: 'Araç davet et',
  bAracKatil: 'Araca katıl',
  bIzci: 'Arka plan konumu',
  bYon: 'Yönetim',
  bBildM: 'Bildirimler',
  bHz: 'Hız ihlalleri'
};
const CEK_GRUP = [
  ['🚛 İntikal', ['bGorev', 'bHizli', 'bDuzenle', 'bSonInt']],
  ['🪖 Konvoy', ['bKd', 'bHm', 'bHz', 'bCanli']],
  ['📋 Rapor', ['bRapor', 'bAyar']],
  ['⚙️ Ayarlar', ['bProfil', 'bIzl', 'bBildM', 'bYon']],
  [
    '🧰 Diğer araçlar',
    [
      '#Konvoy ve araç',
      'bAracDavet',
      'bAracKatil',
      'bTk',
      'bKart',
      '#Harita',
      'bYt',
      'bYonT',
      'bOlc',
      'bFit',
      'bFollow',
      'bGG',
      'bPoi',
      'bIndir',
      'bRadarYenile',
      'bSurukle',
      '#Ses ve görünüm',
      'bSes',
      'bSesSec',
      'bWSifirla',
      'bIzci'
    ]
  ]
];
Object.assign(CEK_AD, {
  bKd: 'Konvoy durumu',
  bHm: 'Harekât Merkezi',
  bTk: 'İntikali tekrar oynat',
  bOlc: 'Mesafe ölç',
  bRadarYenile: 'Radar ve ışıkları yenile',
  bSurukle: 'Durak sürükle',
  bHizli: 'Hızlı konvoy',
  bDuzenle: 'Güzergah ve planlar',
  bAracDavet: 'Araç ekle (davet linki)',
  bAracKatil: 'Bu telefon bir araçta',
  bGorev: 'İzinli intikal oluştur'
});
const IK = {
  bCanli: 'M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  bHizli: 'M13 2L4 14h7l-1 8 9-12h-7z',
  bFit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  bFollow: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v4M12 18v4M2 12h4M18 12h4',
  bGG: 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z',
  bIndir: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  bRadarYenile: 'M3 7h14v10H3zM17 10l4-2v8l-4-2',
  bPoi: 'M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12zM9 10h6',
  bDuzenle: 'M4 20h4L19 9l-4-4L4 16z',
  bYt: 'M12 2l8 18-8-4-8 4z',
  bRapor: 'M6 2h9l5 5v15H6zM9 17v-3M12 17v-6M15 17v-4',
  bKart: 'M6 3h12v18H6zM9 15l2-3 2 2 2-4M9 7h6',
  bAyar: 'M6 2h9l5 5v15H6zM9 12h8M9 16h8',
  bSes: 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6',
  bSesSec: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v4',
  bAracDavet: 'M3 5h18v11H3zM19 1v5M16.5 3.5h5',
  bAracKatil: 'M3 5h18v11H3zM7 19h.01M17 19h.01',
  bIzci: 'M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12zM9 10l2 2 4-4',
  bGorev: 'M3 17h13V7H3zM16 10h3l2 3v4h-5M7 20a2 2 0 1 0 0-4M18 20a2 2 0 1 0 0-4M8 12h4M10 10v4',
  bForm: 'M9 4h6v3H9zM6 6h3M15 6h3v15H6V6M9 12l2 2 4-4M9 17h6',
  bKural: 'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM12 8v5M12 16h.01',
  bYonT: 'M3 12l18-9-9 18-2-7z',
  bProfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  bIzl: 'M9 8a3.5 3.5 0 1 0 0-.01M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.8a3.3 3.3 0 0 1 0 6.4',
  bYon: 'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM9 12l2 2 4-4',
  bGuncel: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  bBildM: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0',
  bHz: 'M4 18a8 8 0 1 1 16 0M12 18l5-6'
};
const svgY = d =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  d +
  '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function cekmeceKur() {
  if ($('cekmece')) return;
  Object.assign(IK, {
    bKd: 'M4 5h16v14H4zM8 9h8M8 13h8M8 17h5',
    bHm: 'M3 4h18v12H3zM8 20h8M12 16v4M7 12l3-3 2 2 4-4',
    bTk: 'M8 5v14l11-7z',
    bOlc: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
    bSurukle: 'M12 2v20M2 12h20M5 9l-3 3 3 3M19 9l3 3-3 3M9 5l3-3 3 3M9 19l3 3 3-3',
    bWSifirla: 'M4 4h7v7H4zM13 13h7v7h-7zM13 4h7v7h-7zM4 13h7v7H4z',
    bSonInt: 'M12 2l3 6 6 .9-4.5 4.3 1 6.3L12 16.6 6.5 19.5l1-6.3L3 8.9 9 8z'
  });
  const c = document.createElement('nav');
  c.id = 'cekmece';
  c.setAttribute('aria-label', 'Menü');
  c.innerHTML =
    '<div class="ckBas"><div><div class="ckMarka">HİSAR</div><div class="ckAlt">Yapay Zekâ Destekli İntikal Takip Sistemi</div></div><button class="ckX" id="ckKapat" aria-label="Kapat">✕</button></div><div class="ckHes" id="ckHes"></div>' +
    '<div class="ckAra"><input id="ckAra" placeholder="Menüde ara…" autocomplete="off"></div><div class="ckIcerik" id="ckIcerik"></div><div class="ckSurum" id="ckSurum"></div>';
  const p = document.createElement('div');
  p.id = 'cekPerde';
  document.body.append(p, c);
  let gr = store.get('it_ckGrup') || 'Harita';
  if (!CEK_GRUP.some(g => g[0] === gr)) gr = 'Harita';
  $('ckIcerik').innerHTML = CEK_GRUP.map(([ad, ids]) => {
    const dg = /Diğer/.test(ad);
    return (
      '<div class="ckGrup' +
      (dg ? ' ckDiger' : ' acik') +
      '" data-g="' +
      esc(ad) +
      '"><div class="ckG"' +
      (dg ? ' role="button" tabindex="0"' : '') +
      '>' +
      esc(ad) +
      (dg ? '<span>›</span>' : '') +
      '</div><div class="ckIc">' +
      ids
        .map(id =>
          id[0] === '#'
            ? '<div class="ckAlt2">' + esc(id.slice(1)) + '</div>'
            : '<button class="ckO" data-id="' + id + '">' + svgY(IK[id] || 'M5 12h14') + '<span></span></button>'
        )
        .join('') +
      '</div></div>'
    );
  }).join('');
  $('ckIcerik')
    .querySelectorAll('.ckDiger .ckG')
    .forEach(g => (g.onclick = () => g.parentNode.classList.toggle('acik')));
  // gruplar sabit açık
  $('ckIcerik')
    .querySelectorAll('.ckO')
    .forEach(
      b =>
        (b.onclick = () => {
          const t = $(b.dataset.id);
          cekmeceKapat();
          if (t) setTimeout(() => t.click(), 180);
        })
    );
  p.onclick = cekmeceKapat;
  $('ckKapat').onclick = cekmeceKapat;
  $('ckAra').oninput = () => {
    const q = $('ckAra').value.trim().toLocaleLowerCase('tr');
    $('ckIcerik')
      .querySelectorAll('.ckGrup')
      .forEach(g => {
        let var_ = false;
        g.querySelectorAll('.ckO').forEach(o => {
          const t = $(o.dataset.id);
          const gor = !(t && t.hidden) && (!q || o.textContent.toLocaleLowerCase('tr').includes(q));
          o.hidden = !gor;
          if (gor) var_ = true;
        });
        g.hidden = !var_;
        if (g.classList.contains('ckDiger')) g.classList.toggle('acik', !!q);
        g.querySelectorAll('.ckAlt2').forEach(a => (a.hidden = !!q));
      });
  };
  // kaydırarak kapatma
  let x0 = null;
  c.addEventListener(
    'touchstart',
    e => {
      x0 = e.touches[0].clientX;
    },
    { passive: true }
  );
  c.addEventListener(
    'touchmove',
    e => {
      if (x0 != null && x0 - e.touches[0].clientX > 70) {
        x0 = null;
        cekmeceKapat();
      }
    },
    { passive: true }
  );
}
function cekmeceAc() {
  cekmeceKur();
  document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
  $('ckIcerik')
    .querySelectorAll('.ckO')
    .forEach(o => {
      const t = $(o.dataset.id);
      o.hidden =
        !t ||
        t.hidden ||
        (o.dataset.id === 'bAracKatil' && watchId != null) ||
        (o.dataset.id === 'bSonInt' && !document.body.classList.contains('arsiv'));
      const s_ = t && t.querySelector('span'),
        tx = s_ ? s_.textContent.trim() : '',
        dm = /:\s*([^:]{1,14})$/.exec(tx);
      o.querySelector('span').innerHTML =
        esc(CEK_AD[o.dataset.id] || tx) +
        (dm ? '<em class="ckDm' + (/açık|aktif|otomatik/i.test(dm[1]) ? ' on' : '') + '">' + esc(dm[1]) + '</em>' : '');
      if (o.dataset.id === 'bHz') {
        try {
          hzRozet();
          o.hidden = !t || t.hidden;
          const r = t && t.querySelector('.hzRoz');
          if (r && r.textContent)
            o.querySelector('span').innerHTML =
              esc(CEK_AD.bHz) + '<em class="ckDm" style="background:#e5484d;color:#fff">' + esc(r.textContent) + ' yeni</em>';
        } catch (_) {}
      }
    });
  $('ckIcerik')
    .querySelectorAll('.ckGrup')
    .forEach(g => {
      g.hidden = ![...g.querySelectorAll('.ckO')].some(o => !o.hidden);
      g.querySelectorAll('.ckAlt2').forEach(a => (a.hidden = false));
      if (g.classList.contains('ckDiger')) g.classList.remove('acik');
    });
  $('ckAra').value = '';
  const h = store.get('it_hesap');
  $('ckHes').innerHTML =
    h && h.ad
      ? '<b>' +
        esc(h.ad) +
        '</b>' +
        (h.kurucu ? '<span class="ckRol k">Kurucu</span>' : h.yetkili ? '<span class="ckRol y">Onay yetkilisi</span>' : '')
      : '';
  try {
    $('ckSurum').innerHTML =
      esc(($('surumYazi') && $('surumYazi').textContent) || 'Sürüm ' + SURUM) + ' · <button id="ckGuncel">↻ Güncelle</button>';
    $('ckGuncel').onclick = () => {
      cekmeceKapat();
      $('bGuncel').click();
    };
  } catch (_) {}
  $('cekmece').classList.add('acik');
  $('cekPerde').classList.add('acik');
  altNavIsaret('menu');
}
function cekmeceKapat() {
  const c = $('cekmece');
  if (!c) return;
  c.classList.remove('acik');
  $('cekPerde').classList.remove('acik');
  altNavIsaret('');
}
// alt sekme çubuğu
function altNavKur() {
  if ($('altNav')) return;
  const n = document.createElement('nav');
  n.id = 'altNav';
  n.setAttribute('aria-label', 'Alt gezinme');
  const T = [
    ['harita', 'Harita', 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15'],
    ['ara', 'Ara', 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3'],
    ['not', 'Bilgi Notu', 'M6 2h9l5 5v15H6zM9 12h8M9 16h8M9 8h4'],
    ['msj', 'Mesajlar', 'M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 3v-3a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8 9h8M8 13h5'],
    ['menu', 'Menü', 'M4 6h16M4 12h16M4 18h16']
  ];
  n.innerHTML = T.map(
    ([k, ad, d]) =>
      '<button class="anB" data-k="' +
      k +
      '">' +
      svgY(d) +
      '<span>' +
      ad +
      '</span>' +
      (k === 'msj' ? '<b id="anMsjR"></b>' : '') +
      '</button>'
  ).join('');
  document.body.append(n);
  document.body.classList.add('altNavVar');
  n.querySelectorAll('.anB').forEach(
    b =>
      (b.onclick = () => {
        const k = b.dataset.k;
        if (k !== 'menu') cekmeceKapat();
        if (k === 'harita') {
          document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
          altNavIsaret('harita');
          try {
            if (lastFix) map.setView(lastFix, Math.max(map.getZoom(), 11));
            else $('bFit').click();
          } catch (_) {}
        } else if (k === 'ara') {
          document.querySelectorAll('.ov.open').forEach(x => x.classList.remove('open'));
          $('ovAra').classList.add('open');
          altNavIsaret('ara');
          try {
            $('mKat').scrollLeft = 0;
          } catch (_) {}
          setTimeout(() => {
            try {
              $('mAra').focus();
            } catch (_) {}
          }, 250);
        } else if (k === 'not') {
          altNavIsaret('not');
          $('bNot').click();
        } else if (k === 'msj') {
          altNavIsaret('msj');
          msjAc();
        } else if (k === 'menu') {
          $('cekmece') && $('cekmece').classList.contains('acik') ? cekmeceKapat() : cekmeceAc();
        }
      })
  );
}
function altNavIsaret(k) {
  const n = $('altNav');
  if (!n) return;
  n.querySelectorAll('.anB').forEach(b => b.classList.toggle('on', b.dataset.k === k));
}
function gezinmeKur() {
  if (gezinmeKur.tamam) return;
  gezinmeKur.tamam = 1;
  try {
    altNavKur();
    cekmeceKur();
    // arama ve kategoriler kendi sekmesinde
    const a = $('ovAra'),
      ic = $('araIc');
    if (a && ic && $('mAra')) {
      ic.append($('mAra').parentElement, $('mKat'));
      if ($('mAraSon')) ic.append($('mAraSon'));
    }
    $('bMenu').onclick = cekmeceAc;
    // sekme işaretini pencereler kapanınca temizle
    const isaret = () => {
      if (!document.querySelector('.ov.open') && !($('cekmece') && $('cekmece').classList.contains('acik'))) altNavIsaret('harita');
    };
    isaret();
    setInterval(isaret, 1500);
  } catch (e) {}
}

setTimeout(gezinmeKur, 0);
