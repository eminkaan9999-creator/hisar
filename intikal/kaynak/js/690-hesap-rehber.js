/* ===== Rehber: yüzlerce personel için gruplu, aranabilir kişi listesi ===== */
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
function rutbeSira(ad) {
  const t = String(ad || '');
  for (let i = 0; i < RUT_SIRA.length; i++) {
    if (new RegExp('(^|[.\\s])' + RUT_SIRA[i].replace('.', '\\.') + '\\.', 'i').test(t)) return i;
  }
  return 99;
}
function rehberFav() {
  return new Set(store.get('it_fav') || []);
}
function rehberFavDegis(c) {
  const f = rehberFav();
  f.has(c) ? f.delete(c) : f.add(c);
  store.set('it_fav', [...f]);
  return f.has(c);
}
async function yeniSohbet() {
  const benC = kimBilgi().c,
    pf = (store.get('it_hesap') || {}).profil || {},
    benBl = String(pf.bl || '').trim();
  let o = $('ovYeniS');
  if (!o) {
    o = document.createElement('div');
    o.className = 'ov';
    o.id = 'ovYeniS';
    document.body.append(o);
  }
  o.innerHTML =
    '<div class="sheet menu rhSheet"><div class="mbas"><h2>Rehber <small id="rhSay"></small></h2><button class="mx" onclick="this.closest(\'.ov\').classList.remove(\'open\')">✕</button></div>' +
    '<input class="msjAra" id="ysAra" type="search" placeholder="İsim, rütbe veya birlik ara…" autocomplete="off">' +
    '<div class="rhMod" role="group" aria-label="Rehberde göster"><span>Rehberde göster:</span><button data-m="birlik">Benim birliğim</button><button data-m="tum">Tüm personel</button></div><div id="ysL"><p class="hmBos">Kişiler yükleniyor…</p></div></div>';
  o.classList.add('open');
  /* kişileri topla: kayıtlı hesaplar + araçlar + mesajlaştıklarım */
  const H = new Map();
  const ekle = x => {
    if (!x || !x.c || x.c === benC) return;
    const v = H.get(x.c) || {};
    H.set(x.c, Object.assign(v, x));
  };
  Object.values(MS.kisi || {}).forEach(ekle);
  (AR.L || []).forEach(a => {
    if (a.c && a.pub) ekle({ c: a.c, pub: a.pub, ad: a.ad });
  });
  const kur = L0 => {
    (L0 || []).forEach(ekle);
    MS.rhHam = MS.rhHam || {};
    H.forEach((v, c) => (MS.rhHam[c] = v));
    const L_ = [...H.values()]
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
    MS.rehber = {};
    L_.forEach(k => (MS.rehber[k.c] = k));
    return L_;
  };
  let L_ = kur([]);
  const acik = new Set(store.get('it_rhAcik') || [benBl || 'Diğer']);
  const satir = k => {
    const fav = rehberFav().has(k.c);
    return (
      '<div class="rhS"><button class="hmS rhK" data-c="' +
      esc(k.c) +
      '"><span class="shAv' +
      (k.arac ? ' a' : '') +
      (k.sub ? ' k' : '') +
      '">' +
      (k.arac ? '🚛' : esc(basHarf(k.ad))) +
      (k.cev ? '<i></i>' : '') +
      '</span><span class="hmG"><b>' +
      esc(k.ad) +
      '</b><span class="hmO">' +
      esc([k.bl && k.bl !== benBl ? k.bl : '', k.tk, k.gr || (k.sub ? 'Komutan' : 'Personel')].filter(Boolean).join(' · ')) +
      (k.cev ? ' · <em class="rhCev">çevrimiçi</em>' : '') +
      '</span></span></button><button class="rhYil' +
      (fav ? ' on' : '') +
      '" data-f="' +
      esc(k.c) +
      '" aria-label="Favori">' +
      (fav ? '★' : '☆') +
      '</button></div>'
    );
  };
  const sirala = (a, b) => a.rs - b.rs || a.ad.localeCompare(b.ad, 'tr');
  const ciz = () => {
    const kq = x => katla(String(x || '').replace(/['’`]/g, '')),
      q = kq($('ysAra').value.trim()),
      mod = store.get('it_rhMod') || 'birlik',
      el = $('ysL');
    o.querySelectorAll('.rhMod [data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === mod)));
    $('rhSay').textContent = L_.length ? L_.length + ' kişi' : '';
    let h =
      '<button class="hmS rhK" data-c=""><span class="shAv g">👥</span><span class="hmG"><b>Konvoy – herkes</b><span class="hmO">Kuruluma bağlı tüm hesaplar</span></span></button>';
    if (q) {
      const qs = q.split(/\s+/).filter(Boolean),
        R_ = L_.filter(k => {
          const t = kq(k.ad + ' ' + k.bl + ' ' + k.tk + ' ' + k.gr);
          return qs.every(w => t.includes(w));
        }).sort(sirala);
      h +=
        '<p class="araBas">Sonuçlar · ' +
        R_.length +
        '</p>' +
        (R_.slice(0, 80).map(satir).join('') || '<div class="araYok"><b>🔍</b>Kimse bulunamadı.</div>') +
        (R_.length > 80 ? '<p class="hmBos">İlk 80 sonuç gösteriliyor, aramayı daraltın.</p>' : '');
      el.innerHTML = h;
      bagla();
      return;
    }
    const fav = rehberFav(),
      kullan = new Set();
    /* son konuşulanlar */
    const son = [];
    MS.L.slice()
      .reverse()
      .forEach(m => {
        if (!(m.ozel || m.to)) return;
        const c = msjBenim(m, benC) ? m.to && m.to.c : m.kim && m.kim.c;
        if (c && MS.rehber[c] && !son.includes(c)) son.push(c);
      });
    const bol = (bas, K, ek) => {
      if (!K.length) return '';
      K.forEach(k => kullan.add(k.c));
      return '<p class="araBas rhBas">' + bas + (ek || '') + '</p>' + K.map(satir).join('');
    };
    h += bol(
      '🕘 Son konuşulanlar',
      son.slice(0, 5).map(c => MS.rehber[c])
    );
    h += bol('★ Favoriler', L_.filter(k => fav.has(k.c)).sort(sirala));
    const komuta = L_.filter(k => k.sub && (mod === 'tum' || !benBl || k.bl === benBl || k.rs <= 6)).sort(sirala);
    const kAc = MS.rhKomutaAc;
    h += bol('🎖️ Komuta zinciri', komuta.slice(0, kAc ? 60 : 6));
    if (komuta.length > 6 && !kAc) h += '<button class="rhDaha">+' + (komuta.length - 6) + ' komutan daha</button>';
    /* birlik grupları (katlanır, içerik açılınca çizilir) */
    const G = new Map();
    L_.forEach(k => {
      const g = k.bl || 'Diğer';
      if (!G.has(g)) G.set(g, []);
      G.get(g).push(k);
    });
    let gruplar = [...G.keys()].sort(
      (a, b) => (b === benBl) - (a === benBl) || (a === 'Diğer') - (b === 'Diğer') || a.localeCompare(b, 'tr')
    );
    const gizli = mod === 'birlik' && benBl ? gruplar.filter(g => g !== benBl) : [];
    if (gizli.length) gruplar = gruplar.filter(g => g === benBl);
    h += gruplar
      .map(g => {
        const K = G.get(g).sort(sirala),
          ac = acik.has(g);
        return (
          '<div class="rhGrup' +
          (ac ? ' acik' : '') +
          '" data-g="' +
          esc(g) +
          '"><button class="rhGB"><span>' +
          (g === benBl ? '🏠 ' : '') +
          esc(g) +
          '</span><em>' +
          K.length +
          '</em><i>›</i></button><div class="rhGI">' +
          (ac ? K.map(satir).join('') : '') +
          '</div></div>'
        );
      })
      .join('');
    if (gizli.length) {
      const n = gizli.reduce((t, g) => t + G.get(g).length, 0);
      h +=
        '<button class="rhTum" data-m="tum">Diğer birlikler · ' + gizli.length + ' birlik, ' + n + ' kişi — Tüm personeli göster</button>';
    }
    if (!benBl && L_.length)
      h += '<p class="hmBos">İpucu: Menü → Ayarlar → Profilim\'de birliğinizi seçerseniz rehber önce kendi birliğinizi gösterir.</p>';
    if (!L_.length)
      h +=
        '<p class="hmBos">Özel mesaj gönderilebilecek kişi henüz yok. Kişiler uygulamayı açtığında burada görünür; o zamana kadar Konvoy – herkes sohbetini kullanın.</p>';
    el.innerHTML = h;
    bagla();
  };
  const bagla = () => {
    const el = $('ysL');
    el.querySelectorAll('.rhK').forEach(
      b =>
        (b.onclick = () => {
          const c = b.dataset.c;
          o.classList.remove('open');
          if (c) {
            (MS.rehberSec = MS.rehberSec || new Set()).add(c);
            const k = MS.rehber[c];
            if (k) {
              MS.kisi = MS.kisi || {};
              MS.kisi[c] = MS.kisi[c] || { c, ad: k.ad, pub: k.pub, rol: k.rol || '' };
            }
          }
          msjAc(c);
        })
    );
    el.querySelectorAll('.rhYil').forEach(
      b =>
        (b.onclick = e => {
          e.stopPropagation();
          const on = rehberFavDegis(b.dataset.f);
          b.classList.toggle('on', on);
          b.textContent = on ? '★' : '☆';
          toast(on ? '★ Favorilere eklendi' : 'Favorilerden çıkarıldı');
        })
    );
    el.querySelectorAll('.rhGB').forEach(
      b =>
        (b.onclick = () => {
          const g = b.parentNode,
            ad = g.dataset.g,
            ac = !g.classList.contains('acik');
          g.classList.toggle('acik', ac);
          ac ? acik.add(ad) : acik.delete(ad);
          store.set('it_rhAcik', [...acik]);
          if (ac && !g.querySelector('.rhS')) {
            const K = L_.filter(k => (k.bl || 'Diğer') === ad).sort(sirala);
            g.querySelector('.rhGI').innerHTML = K.map(satir).join('');
            bagla();
          }
        })
    );
    el.querySelectorAll('.rhTum').forEach(
      b =>
        (b.onclick = () => {
          store.set('it_rhMod', 'tum');
          ciz();
        })
    );
    el.querySelectorAll('.rhDaha').forEach(
      b =>
        (b.onclick = () => {
          MS.rhKomutaAc = 1;
          ciz();
        })
    );
  };
  o.querySelectorAll('.rhMod [data-m]').forEach(
    b =>
      (b.onclick = () => {
        store.set('it_rhMod', b.dataset.m);
        ciz();
      })
  );
  let zt = null;
  $('ysAra').oninput = () => {
    clearTimeout(zt);
    zt = setTimeout(ciz, 120);
  };
  ciz();
  try {
    L_ = kur(await izleyenler());
    ciz();
  } catch (_) {}
}

setTimeout(() => {
  try {
    document.querySelectorAll('#msjSuz [data-s]').forEach(
      b =>
        (b.onclick = () => {
          MS.suz = b.dataset.s;
          sohbetCiz();
        })
    );
    $('msjYeniB').onclick = yeniSohbet;
  } catch (_) {}
}, 0);
