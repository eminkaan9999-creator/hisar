/* HİSAR UÇAN GÖZ — pilot karnesi: uçuş defteri, beceri puanları, uçuş sonu değerlendirmesi, paylaşılan belge
   store.defter     son 200 uçuş, her biri bir dizi (sıra: ALAN); store.defterTop: bütün uçuşların toplamı [uçuş, sn, yol m, iniş, çarpma]
   UG.karne         {ac(), oku() → uçuşlar, beceri(uçuşlar) → beş puan (0–100 ya da null), belge(ad, uçuşlar) → tuval}
   Ders ilerlemesi UG.okul.ilerleme() → {biten, toplam} varsa gösterilir; öğretmenin uçtuğu dersler deftere yazılmaz. */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util, $ = (id) => document.getElementById(id);
  const EN_COK = 200;
  // hiz: dm/sn, irt: dm, son: SONUC sırası, p0..p4: BECERI puanları (-1: ölçülmedi)
  const ALAN = ['dk', 'id', 'ad', 'arac', 'hava', 'sn', 'yol', 'hiz', 'irt', 'carp', 'inis', 'son', 'p0', 'p1', 'p2', 'p3', 'p4'];
  const METIN = { id: 1, ad: 1, arac: 1, hava: 1 };
  const SONUC = [['', 'Yarım kaldı'], ['tamam', 'Tamam'], ['bronz', 'Bronz'], ['gumus', 'Gümüş'], ['altin', 'Altın'], ['', 'Olmadı'], ['', 'Serbest']];
  const BECERI = [
    { ad: 'Yumuşaklık', bos: 'Biraz uçunca ölçülür', iyi: 'Çubukları yumuşak kullandın', zayif: 'çubukları küçük küçük oynat' },
    { ad: 'İrtifa tutma', bos: 'Biraz uçunca ölçülür', iyi: 'İrtifanı iyi korudun', zayif: 'irtifanı daha sabit tut' },
    { ad: 'İsabet', bos: 'Kapılı bir parkur uç', iyi: 'Kapıların ortasından geçtin', zayif: 'kapının tam ortasını hedefle' },
    { ad: 'İniş', bos: 'Bir iniş yap', iyi: 'Yumuşak ve yerine indin', zayif: 'inerken daha yavaş alçal' },
    { ad: 'Güvenlik', bos: 'Biraz uçunca ölçülür', iyi: 'Hiç çarpmadın', zayif: 'yavaşla, önüne bak' },
  ];
  const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  let game = null, P = null;

  /* ---------------- defter ---------------- */
  // yalnız sağlam satırlar (bozuk ya da elle değiştirilmiş kayıt karneyi bozmaz)
  function oku() {
    const L = U.store.load().defter, R = [];
    if (!Array.isArray(L)) return R;
    for (const s of L) {
      if (!Array.isArray(s) || s.length !== ALAN.length) continue;
      const e = {};
      let ok = true;
      ALAN.forEach((k, i) => { const v = s[i]; e[k] = v; if (METIN[k] ? typeof v !== 'string' : typeof v !== 'number' || !isFinite(v) || v < -1 || v > 1e9) ok = false; });
      if (!ok || e.dk <= 0 || !SONUC[e.son]) continue;
      e.p = [e.p0, e.p1, e.p2, e.p3, e.p4].map((v) => Math.min(100, v));
      R.push(e);
    }
    return R.slice(-EN_COK);
  }
  function toplam(L) {
    const t = U.store.load().defterTop, d = [L.length, 0, 0, 0, 0];
    for (const e of L) { d[1] += e.sn; d[2] += e.yol; d[3] += e.inis; d[4] += e.carp; }
    return Array.isArray(t) && t.length === 5 && t.every((v, i) => typeof v === 'number' && isFinite(v) && v >= d[i] - 0.5) ? t.slice() : d;
  }
  // son uçuşlar daha ağır basar: her ölçülen uçuşta ağırlık 0,86 katına iner, kısa uçuş az sayılır
  const beceri = (L) => BECERI.map((_, k) => {
    let s = 0, w = 0, a = 1;
    for (let i = L.length - 1; i >= 0 && a > 0.01; i--) { const v = L[i].p[k]; if (v < 0) continue; const b = a * Math.min(1, L[i].sn / 40); s += v * b; w += b; a *= 0.86; }
    return w ? Math.round(s / w) : null;
  });
  const puan = (p) => { const v = p.filter((x) => x >= 0); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0; };

  /* ---------------- uçuşun ölçümleri (fizik adımında; bellek ayırmaz) ---------------- */
  const F = { on: false }, L4 = [0, 0, 0, 0];
  function basla(m) {
    Object.assign(F, { on: true, m, sn: 0, yol: 0, hiz: 0, irt: 0, carp: 0, inis: 0, inisP: 0, yer: true, ucus: 0, dus: 0, cur: 0, bek: 3, yo: 0, titS: 0, titN: 0, oy: 0, ov: 0, altS: 0, altN: 0, isS: 0, isN: 0, carpT: -9, eski: null });
    L4.fill(0);
  }
  function gecti() {                                              // geçilen kapının ortasına uzaklık (1: kenarı) ve inişler
    const g = game, d = g.drone, p = d.pos;
    while (F.cur < g.cur) {
      const o = g.seq[F.cur++];
      const e = o.t === 'gate' ? Math.hypot(((p.x - o.c.x) * o.r.x + (p.z - o.c.z) * o.r.z) / o.hw, (p.y - o.c.y) / (o.hh || o.hw)) : o.t === 'hover' ? p.distanceTo(o.c) / o.r : -1;
      if (e >= 0) { F.isN++; F.isS += Math.min(1.2, e); }
    }
    if (d.landed && !F.yer) { F.yer = true; if (F.ucus > 3) indi(); }
  }
  function olc(h, inp) {
    const g = game, d = g.drone, v = d.vel, p = d.pos, hiz = v.length();
    gecti();
    if (d.landed) return;
    if (F.yer) { F.yer = false; F.ucus = 0; F.bek = 3; }
    F.sn += h; F.ucus += h; F.yol += hiz * h;
    if (hiz > F.hiz) F.hiz = hiz;
    if (g.env.agl - d.rest > F.irt) F.irt = g.env.agl - d.rest;
    F.dus = Math.max(-v.y, F.dus - 3 * h);                         // yere değmeden hemen önceki alçalma hızı
    if (g.rth || g.safeT > 0) { F.bek = 2; F.yo = p.y; return; }
    // çubuk titreşimi: çubuğun kendi yavaş ortalamasından sapması
    const a = h / 0.2, t = inp.thr - L4[0], y = inp.yaw - L4[1], i = inp.pitch - L4[2], r = inp.roll - L4[3];
    L4[0] += t * a; L4[1] += y * a; L4[2] += i * a; L4[3] += r * a;
    F.titS += ((t * t + y * y + i * i + r * r) / 4) * h; F.titN += h;
    // irtifa sapması: üç saniyelik gidişe göre dalgalanma (düzgün tırmanış ve alçalış sapma sayılmaz)
    if (Math.abs(p.y - F.yo) > 1 || g.env.agl < 1.5) F.bek = Math.max(F.bek, 1.5);
    F.yo = p.y;
    if (F.bek > 0) { F.bek -= h; F.ov = v.y; F.oy = p.y - 3 * v.y; return; }
    F.oy += (p.y - F.oy) * (h / 3); F.ov += (v.y - F.ov) * (h / 3);
    const s = p.y - F.oy - 3 * F.ov;
    F.altS += s * s * h; F.altN += h;
  }
  function indi() {
    const d = game.drone, w = game.world.pads || {};
    let u = -1;
    for (const k in w) { const o = w[k], m = Math.hypot(d.pos.x - o.x, d.pos.z - o.z); if (m < o.r * 1.6 && Math.abs(d.pos.y - o.y) < 2) u = u < 0 ? m / o.r : Math.min(u, m / o.r); }
    F.inis++;
    F.inisP += 100 - U.clamp((F.dus - 0.7) / 2.6, 0, 1) * 65 - (u < 0 ? 12 : U.clamp(u - 0.1, 0, 1) * 35);
  }
  const yuzde = (v) => Math.round(U.clamp(v, 0, 1) * 100);
  function puanla() {
    return [
      F.titN > 4 ? yuzde(1 - (Math.sqrt(F.titS / F.titN) - 0.05) / 0.3) : -1,
      F.altN > 4 ? yuzde(1 - (Math.sqrt(F.altS / F.altN) - 0.12) / 1.9) : -1,
      F.isN ? yuzde(1 - (F.isS / F.isN - 0.12) / 0.95) : -1,
      F.inis ? yuzde(F.inisP / F.inis / 100) : -1,
      yuzde(Math.exp((-0.9 * F.carp) / Math.max(1, F.sn / 60))),
    ];
  }

  // uçuşu deftere yaz; aynı uçuş ikinci kez yazılırsa (sayfa kapanırken yazılmış, sonra sürmüşse) satırı yenilenir
  function yaz(son) {
    if (!F.on || F.sn < 5) return;
    const st = U.store.load(), L = oku(), T = toplam(L), m = F.m, hazir = !m.gecici && UG.MISSIONS.some((x) => x.id === m.id), d = game.drone, p = puanla();
    const hava = UG.havaAd && UG.ATMO[m.atmo] ? UG.havaAd(m) : (UG.ATMO[m.atmo] || UG.ATMO.gunduz).ad;
    const e = [Math.floor(Date.now() / 60000), String(m.id).slice(0, 24), hazir ? '' : String(m.ad || 'Uçuş').slice(0, 40), (d.arac && d.arac.id) || d.aracKimlik || 'kesif', hava.slice(0, 24),
      Math.round(F.sn), Math.round(F.yol), Math.round(F.hiz * 10), Math.round(F.irt * 10), F.carp, F.inis, son].concat(p);
    const f = [1, Math.round(F.sn), Math.round(F.yol), F.inis, F.carp], D = L.map((x) => ALAN.map((k) => x[k]));
    if (F.eski) { D.pop(); F.eski.forEach((v, i) => { T[i] -= v; }); }
    D.push(e); f.forEach((v, i) => { T[i] += v; });
    F.eski = f;
    st.defter = D.slice(-EN_COK); st.defterTop = T;
    U.store.save();
  }
  const yarim = () => yaz(F.m && F.m.free ? 6 : 0);

  /* ---------------- yazılar ---------------- */
  const vir = (v, b) => v.toFixed(b).replace('.', ',');
  const sureYaz = (sn) => (sn < 3600 ? Math.round(sn / 60) + ' dk' : vir(sn / 3600, 1) + ' sa');
  const yolYaz = (m) => (m < 1000 ? Math.round(m) + ' m' : m < 1e5 ? vir(m / 1000, 1) + ' km' : Math.round(m / 1000) + ' km');
  const gun = (dk) => { const t = new Date(dk * 60000); return t.getDate() + ' ' + AY[t.getMonth()]; };
  const saat = (dk) => { const t = new Date(dk * 60000); return ('0' + t.getHours()).slice(-2) + '.' + ('0' + t.getMinutes()).slice(-2); };
  const gorevAd = (e) => { const m = !e.ad && UG.MISSIONS.find((x) => x.id === e.id); return m ? m.ad : e.ad || 'Uçuş'; };
  const aracAd = (e) => ((UG.ARACLAR || {})[e.arac] || { ad: 'Drone' }).ad;
  const kac = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // uçuşun en iyi yanı ve en çok çalışılacak yanı, tek cümle
  function degerlendir(p) {
    let i = -1, z = -1;
    p.forEach((v, k) => { if (v < 0) return; if (v >= 75 && (i < 0 || v > p[i] || (k < 4 && v === p[i]))) i = k; if (v < 65 && (z < 0 || v < p[z])) z = k; });
    if (i === 4 && F.carp) i = -1;
    if (i < 0 && z < 0) return 'Fena değil. Uçtukça elin alışır.';
    if (z < 0) return BECERI[i].iyi + '. Böyle devam et.';
    const s = BECERI[z].zayif;
    return i < 0 ? 'Bir dahaki uçuşta ' + s + '.' : BECERI[i].iyi + '. Sırada: ' + s + '.';
  }

  function dersler() { const o = UG.okul && UG.okul.ilerleme(); return o && o.toplam ? o : null; }
  function madalyalar() {
    const b = U.store.load().best || {}, r = { altin: 0, gumus: 0, bronz: 0, biten: 0, toplam: 0 };
    for (const m of UG.MISSIONS) {
      if (m.gecici || m.free || !UG.MEDALS[m.id]) continue;
      r.toplam++;
      const k = b[m.id];
      if (k && typeof k.t === 'number') { r.biten++; if (r[k.medal] != null && k.medal !== 'tamam') r[k.medal]++; }
    }
    return r;
  }

  /* ---------------- grafikler ---------------- */
  // son uçuşların puanı: tek çizgi, dokununca o uçuşun bilgisi
  function grafik(yer, L) {
    const S = L.slice(-20), w = Math.max(220, yer.clientWidth), h = 148, sol = 26, sag = 34, ust = 10, alt = 20, n = S.length;
    const X = (i) => (n < 2 ? (sol + w - sag) / 2 : sol + ((w - sol - sag) * i) / (n - 1)), Y = (v) => ust + (h - ust - alt) * (1 - v / 100), V = S.map((e) => puan(e.p));
    let s = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Son uçuşların puanları">';
    for (const v of [0, 50, 100]) s += '<path class="iz-cizgi" d="M' + sol + ' ' + Y(v) + 'H' + (w - sag) + '"/><text x="' + (sol - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>';
    s += '<path class="puan" d="' + V.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('') + '"/>';
    s += '<text x="' + X(0) + '" y="' + (h - 3) + '" text-anchor="' + (n < 2 ? 'middle' : 'start') + '">' + gun(S[0].dk) + '</text>' + (n > 1 && gun(S[0].dk) !== gun(S[n - 1].dk) ? '<text x="' + X(n - 1) + '" y="' + (h - 3) + '" text-anchor="end">' + gun(S[n - 1].dk) + '</text>' : '');
    s += '<circle class="nokta" r="4.5" cx="' + X(n - 1) + '" cy="' + Y(V[n - 1]) + '"/><text class="son" x="' + (X(n - 1) + 9) + '" y="' + (Y(V[n - 1]) + 5) + '">' + V[n - 1] + '</text>';
    s += '<path class="imlec" d="M0 ' + ust + 'V' + (h - alt) + '" hidden/><circle class="nokta im" r="4.5" hidden/></svg><div class="kr-ip" hidden></div>';
    yer.innerHTML = s;
    const im = yer.querySelector('.imlec'), no = yer.querySelector('.im'), ip = yer.querySelector('.kr-ip');
    const goster = (ev) => {
      const r = yer.getBoundingClientRect(), x = ev.clientX - r.left, i = U.clamp(Math.round(n < 2 ? 0 : ((x - sol) / (w - sol - sag)) * (n - 1)), 0, n - 1), e = S[i];
      for (const o of [im, no]) o.removeAttribute('hidden');
      ip.hidden = false;
      im.setAttribute('transform', 'translate(' + X(i) + ' 0)'); no.setAttribute('cx', X(i)); no.setAttribute('cy', Y(V[i]));
      ip.innerHTML = '<b>' + V[i] + '</b> ' + kac(gorevAd(e)) + '<small>' + gun(e.dk) + ' ' + saat(e.dk) + '</small>';
      ip.style.left = U.clamp(X(i) - ip.offsetWidth / 2, 0, w - ip.offsetWidth) + 'px';
      ip.style.top = (Y(V[i]) > 62 ? Y(V[i]) - 52 : Y(V[i]) + 12) + 'px';
    };
    const gizle = () => { for (const o of [im, no]) o.setAttribute('hidden', ''); ip.hidden = true; };
    yer.onpointermove = yer.onpointerdown = goster; yer.onpointerleave = gizle;
  }
  // uçuşun kısa grafiği: irtifa ya da hız; kırmızı noktalar çarpmalar
  function kisa(A, bol, sinif, ad, birim) {
    const iz = UG.iz, a = iz.ilk, z = iz.son, n = Math.min(110, z - a + 1), V = [];
    let en = 0;
    for (let i = 0; i < n; i++) V.push(A[Math.round(a + ((z - a) * i) / (n - 1)) % iz.N] / bol);
    for (let i = a; i <= z; i++) en = Math.max(en, A[i % iz.N] / bol);
    const Y = (v) => (29 - (en ? v / en : 0) * 26).toFixed(1), yol = V.map((v, i) => (i ? 'L' : 'M') + ((i / (n - 1)) * 200).toFixed(1) + ' ' + Y(v)).join('');
    const c = iz.olay.filter((o) => o.tur === 'carpma' && o.i >= a).map((o) => '<i style="left:' + (((o.i - a) / Math.max(1, z - a)) * 100).toFixed(1) + '%"></i>').join('');
    return '<div class="kr-kisa ' + sinif + '"><span>' + ad + ' <b>en çok ' + (en < 9.95 ? vir(en, 1) : Math.round(en)) + ' ' + birim + '</b></span><div><svg viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><path class="dolgu" d="' + yol + 'L200 30L0 30Z"/><path d="' + yol + '"/></svg>' + c + '</div></div>';
  }

  /* ---------------- pencere ---------------- */
  function ciz() {
    const L = oku(), T = toplam(L), G = P.govde, st = U.store.load();
    if (!L.length) {
      G.innerHTML = '<div class="kr-bos"><p>Uçuş defterin boş. Bir uçuş yap; süresi, yolu ve puanların burada birikir.</p><button class="btn go">Uçmaya başla</button></div>';
      G.querySelector('button').addEventListener('click', () => { P.kapat(); if (game.state === 'menu') UG.ui.startFlight(); });
      return;
    }
    const b = beceri(L), md = madalyalar(), dr = dersler();
    const kutu = (d, a) => '<div><b>' + d + '</b><span>' + a + '</span></div>';
    const cubuk = (a, v, not) => '<div class="kr-b"><span>' + a + '</span>' + (v == null ? '<em>' + not + '</em><b>–</b>' : '<i><u style="width:' + v + '%"></u></i><b>' + v + '</b>') + '</div>';
    const nokta = (k, a) => '<span><i class="dot ' + k + '"></i><b>' + md[k] + '</b> ' + a + '</span>';
    G.innerHTML = '<div class="kr-top">' + kutu(sureYaz(T[1]), 'havada') + kutu(Math.round(T[0]), 'uçuş') + kutu(yolYaz(T[2]), 'yol') + kutu(Math.round(T[3]), 'iniş') + '</div>' +
      '<div class="kr-iki"><section><h3>Beceriler</h3>' + BECERI.map((x, i) => cubuk(x.ad, b[i], x.bos)).join('') + '</section><section><h3>Son uçuşların puanı</h3><div class="kr-gr"></div></section></div>' +
      '<div class="kr-iki"><section><h3>Madalyalar</h3><div class="stats">' + nokta('altin', 'altın') + nokta('gumus', 'gümüş') + nokta('bronz', 'bronz') + '</div>' + cubuk('Görevler', Math.round((md.biten / md.toplam) * 100), '').replace(/<b>\d+<\/b>/, '<b>' + md.biten + '/' + md.toplam + '</b>') +
      (dr ? cubuk('Dersler', Math.round((dr.biten / dr.toplam) * 100), '').replace(/<b>\d+<\/b>/, '<b>' + dr.biten + '/' + dr.toplam + '</b>') : '') + '</section>' +
      '<section><h3>Karneyi paylaş</h3><div class="kr-pay"><input type="text" maxlength="32" placeholder="Pilot adı (istersen)" aria-label="Pilot adı" autocomplete="off" spellcheck="false"><button class="btn go">Hazırla</button></div><small class="keys">Adın yalnız bu cihazda kalır.</small></section></div>' +
      '<section><h3>Son uçuşlar</h3><div class="kr-liste"></div><button class="linkbtn">Hepsini göster</button></section>';
    const ls = G.querySelector('.kr-liste'), tum = G.querySelector('.linkbtn');
    const doldur = (n) => {
      ls.innerHTML = L.slice(-n).reverse().map((e) => '<div><span>' + gun(e.dk) + '<small>' + saat(e.dk) + '</small></span><span>' + kac(gorevAd(e)) + '<small>' + kac(aracAd(e)) + ' · ' + kac(e.hava) + '</small></span><span>' + U.fmtTime(e.sn).replace(/\..*/, '') + '<small>' + yolYaz(e.yol) + ' · ' + Math.round(e.hiz * 0.36) + ' km/sa</small></span><span>' + (SONUC[e.son][0] ? '<i class="dot ' + SONUC[e.son][0] + '"></i>' : '') + SONUC[e.son][1] + '<small>' + puan(e.p) + ' puan</small></span></div>').join('');
      tum.hidden = L.length <= n;
    };
    doldur(8);
    tum.addEventListener('click', () => doldur(EN_COK));
    grafik(G.querySelector('.kr-gr'), L);
    const ad = G.querySelector('input');
    ad.value = typeof st.pilot === 'string' ? st.pilot : '';
    ad.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') ad.blur(); });
    ad.addEventListener('change', () => { st.pilot = ad.value.trim().slice(0, 32); U.store.save(); });
    G.querySelector('.kr-pay .btn').addEventListener('click', () => paylas(ad.value.trim(), L));
  }

  /* ---------------- paylaşılan belge: A4 oranında, açık renk ---------------- */
  // ornek: gerçek kayıtlar yerine gösterilecek {T, md, dr} (tanıtım turu)
  function belge(ad, L, ornek) {
    const W = 1240, H = 1754, cv = document.createElement('canvas'), g = cv.getContext('2d'), K = 96, SAG = W - K;
    const R = { yazi: '#10242a', soluk: '#5a6c71', cizgi: '#d5dfe0', dolgu: '#0b8f86', altin: '#d9a014', gumus: '#8e9ca1', bronz: '#a9673a', tamam: '#4d8a4a' };
    cv.width = W; cv.height = H;
    const { T, md, dr } = ornek || { T: toplam(L), md: madalyalar(), dr: dersler() }, b = beceri(L), S = L.slice(-20), t = new Date();
    const yz = (m, x, y, f, r, h) => { g.font = f; g.fillStyle = r || R.yazi; g.textAlign = h || 'left'; g.textBaseline = 'alphabetic'; g.fillText(m, x, y); };
    const BAS = (p) => '800 ' + p + 'px "Big Shoulders Display", "Arial Narrow", sans-serif', MET = (p, k) => (k || 500) + ' ' + p + 'px Barlow, "Helvetica Neue", Arial, sans-serif';
    const cizgi = (y) => { g.fillStyle = R.cizgi; g.fillRect(K, y, SAG - K, 2); };
    const sigdir = (m, en) => { if (g.measureText(m).width <= en) return m; while (m.length > 1 && g.measureText(m + '…').width > en) m = m.slice(0, -1); return m + '…'; };
    const cub = (x, y, en, v, r) => { const h = 14; for (const [e, c] of [[en, R.cizgi], [Math.max(h, (en * v) / 100), v > 0 ? r : R.cizgi]]) { g.fillStyle = c; g.beginPath(); g.arc(x + h / 2, y, h / 2, Math.PI / 2, Math.PI * 1.5); g.arc(x + e - h / 2, y, h / 2, -Math.PI / 2, Math.PI / 2); g.fill(); } };
    const nok = (x, y, r) => { g.fillStyle = r; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); };
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    yz('HİSAR UÇAN GÖZ', K, 128, MET(26, 600), R.dolgu);
    yz(t.getDate() + ' ' + ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][t.getMonth()] + ' ' + t.getFullYear(), SAG, 128, MET(26), R.soluk, 'right');
    yz('Pilot karnesi', K - 3, 236, BAS(104));
    let y = 236;
    if (ad) { y += 66; yz(ad, K, y, MET(42, 600)); }
    // toplamlar
    y += 44; cizgi(y); y += 88;
    [[sureYaz(T[1]), 'havada'], [String(Math.round(T[0])), 'uçuş'], [yolYaz(T[2]), 'yol'], [String(Math.round(T[3])), 'iniş']].forEach((k, i) => { const x = K + ((SAG - K) / 4) * i; yz(k[0], x, y, BAS(68)); yz(k[1], x, y + 38, MET(25), R.soluk); });
    y += 78; cizgi(y); y += 62;
    // beceriler ve puan grafiği
    const o2 = K + 560, en = SAG - o2;
    yz('Beceriler', K, y, BAS(38)); yz('Son uçuşların puanı', o2, y, BAS(38));
    BECERI.forEach((x, i) => {
      const yy = y + 56 + i * 54;
      yz(x.ad, K, yy + 8, MET(25)); cub(K + 176, yy, 230, b[i] || 0, R.dolgu); yz(b[i] == null ? '–' : String(b[i]), K + 468, yy + 9, MET(27, 700), R.yazi, 'right');
    });
    const gu = y + 34, gh = 238, X = (i) => (S.length < 2 ? o2 + 48 + (en - 110) / 2 : o2 + 48 + ((en - 110) * i) / (S.length - 1)), Y = (v) => gu + gh * (1 - v / 100);
    for (const v of [0, 50, 100]) { g.fillStyle = R.cizgi; g.fillRect(o2 + 48, Y(v), en - 110, 2); yz(String(v), o2 + 36, Y(v) + 8, MET(21), R.soluk, 'right'); }
    if (S.length) {
      g.strokeStyle = R.dolgu; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath();
      S.forEach((e, i) => g.lineTo(X(i), Y(puan(e.p)))); g.stroke();
      const s = S[S.length - 1], v = puan(s.p), x = X(S.length - 1);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, Y(v), 11, 0, 7); g.fill(); nok(x, Y(v), R.dolgu);
      yz(String(v), x + 20, Y(v) + 9, MET(27, 700)); yz(gun(S[0].dk), X(0), gu + gh + 34, MET(21), R.soluk, S.length < 2 ? 'center' : 'left');
      if (S.length > 1) yz(gun(s.dk), x, gu + gh + 34, MET(21), R.soluk, 'right');
    }
    y += 332; cizgi(y); y += 62;
    // madalya ve dersler
    yz('Madalyalar', K, y, BAS(38));
    let x = K;
    for (const [k, a] of [['altin', 'altın'], ['gumus', 'gümüş'], ['bronz', 'bronz']]) { nok(x + 9, y + 47, R[k]); yz(md[k] + ' ' + a, x + 28, y + 56, MET(25)); x += 60 + g.measureText(md[k] + ' ' + a).width; }
    yz('Tamamlananlar', o2, y, BAS(38));
    const sat = [['Görevler', md.biten, md.toplam]].concat(dr ? [['Dersler', dr.biten, dr.toplam]] : []);
    sat.forEach((k, i) => { const yy = y + 48 + i * 46; yz(k[0], o2, yy + 8, MET(25)); cub(o2 + 128, yy, en - 240, (k[1] / k[2]) * 100, R.dolgu); yz(k[1] + ' / ' + k[2], SAG, yy + 9, MET(25, 600), R.yazi, 'right'); });
    y += 136; cizgi(y); y += 62;
    // son uçuşlar
    yz('Son uçuşlar', K, y, BAS(38));
    const son = L.slice(-Math.min(8, Math.floor((H - 150 - y) / 58))).reverse(), KX = [K, K + 120, K + 480, K + 690, K + 800];
    son.forEach((e, i) => {
      const yy = y + 58 + i * 58;
      yz(gun(e.dk), KX[0], yy, MET(25), R.soluk);
      g.font = MET(25, 600); yz(sigdir(gorevAd(e), 340), KX[1], yy, MET(25, 600));
      g.font = MET(25); yz(sigdir(aracAd(e), 195), KX[2], yy, MET(25), R.soluk);
      yz(U.fmtTime(e.sn).replace(/\..*/, ''), KX[3], yy, MET(25)); yz(yolYaz(e.yol), KX[4], yy, MET(25));
      const s = SONUC[e.son]; g.font = MET(25); yz(s[1], SAG, yy, MET(25), R.yazi, 'right'); if (s[0]) nok(SAG - g.measureText(s[1]).width - 20, yy - 9, R[s[0]]);
      if (i < son.length - 1) { g.fillStyle = '#e8eeee'; g.fillRect(K, yy + 20, SAG - K, 1.5); }
    });
    yz(ornek ? 'Örnek karne' : 'Bilgisayarda yapılan benzetim uçuşlarının özetidir.', K, H - 78, MET(22), R.soluk);
    return cv;
  }
  async function paylas(ad, L) {
    const st = U.store.load();
    st.pilot = ad.slice(0, 32); U.store.save();
    try { await Promise.all([document.fonts.load('800 40px "Big Shoulders Display"'), document.fonts.load('500 20px Barlow'), document.fonts.load('700 20px Barlow')]); } catch (e) { /* yazı tipi yoksa yedeği kullanılır */ }
    const cv = belge(ad.slice(0, 32), L);
    cv.toBlob((b) => {
      cv.width = cv.height = 1;
      if (b) UG.kayit.goster({ dosya: new File([b], UG.kayit.dosyaAdi('karne', 'png'), { type: 'image/png' }), baslik: 'Karnen hazır', not: 'A4 kâğıda basılabilir', uzun: true });
    }, 'image/png');
  }

  // tanıtım turunda gösterilen karne: yeterince uçuş varsa kendisininki (adsız), yoksa örnek
  function tanitim() {
    const L = oku();
    if (L.length >= 8) return belge('', L);
    const G = ['e1', 'e2', 'e3', 'p1', 'p1', 'p2', 'k1', 'p3', 'p2', 'k3', 'p5', 'p4'], bugun = Math.floor(Date.now() / 60000), O = [];
    for (let i = 0; i < 20; i++) {
      const u = i / 19, d = [0, 7, -4, 5, -6, 3, -2][i % 7], p = [48 + 38 * u + d, 42 + 40 * u - d, 38 + 45 * u + d, 55 + 30 * u - d, 60 + 36 * u + d].map(Math.round);
      O.push({ dk: bugun - (20 - i) * 1900, id: G[i % 12], ad: '', arac: ['kesif', 'kesif', 'cember', 'yaris', 'akro'][i % 5], hava: 'Gündüz', sn: 70 + ((i * 37) % 90), yol: 620 + ((i * 211) % 1400), hiz: 150 + i * 6, irt: 300, carp: 0, inis: 1, son: [1, 1, 2, 3, 2, 4, 3][i % 7], p });
    }
    return belge('', O, { T: [64, 5.2 * 3600, 71400, 41, 9], md: { altin: 5, gumus: 4, bronz: 2, biten: 11, toplam: madalyalar().toplam }, dr: dersler() && { biten: Math.ceil(dersler().toplam * 0.6), toplam: dersler().toplam } });
  }
  UG.karne = { oku, beceri, belge, tanitim, ac() { P.ac(); } };
  UG.ekler.unshift({ ad: 'karne-carpma', carpma() { if (F.on && F.sn - F.carpT > 0.6) { F.carpT = F.sn; F.carp++; } } });   // hasar bölümü olayı üstlense de sayılır
  UG.ekle({
    ad: 'karne',
    kur(g) {
      game = g;
      UG.css([
        // menünün altında artık ikiden çok düğme var: simge üstte, yazı altta; sığmazsa ikinci sıraya geçer
        '#mFoot { display: grid; grid-template-columns: repeat(auto-fit, minmax(47px, 1fr)); gap: 6px; } #mFoot .ghost { flex-direction: column; justify-content: center; gap: 2px; height: 48px; padding: 0 1px; font-size: 12px; min-width: 0; }',
        '.kr-top { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; } .kr-top b { display: block; font-family: var(--display); font-weight: 800; font-size: 30px; line-height: 1; white-space: nowrap; } .kr-top span { font-size: 13px; color: var(--muted); }',
        '.kr-iki { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 28px; } #karne section { min-width: 0; } #karne h3 { margin: 0 0 8px; font-family: var(--label); font-weight: 600; font-size: 15px; }',
        '.kr-b { display: grid; grid-template-columns: 88px 1fr 40px; align-items: center; gap: 10px; min-height: 29px; font-size: 14px; } .kr-b i { height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; } .kr-b u { display: block; height: 100%; border-radius: 4px; background: var(--turq); } .kr-b b { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; } .kr-b em { font-style: normal; font-size: 12.5px; color: var(--muted); }',
        '.kr-gr { position: relative; touch-action: pan-y; } .kr-gr svg { display: block; } .kr-gr text { font-family: var(--body, Barlow, sans-serif); font-size: 11.5px; fill: var(--muted); } .kr-gr text.son { font-size: 14px; font-weight: 600; fill: var(--ink); } .kr-gr .iz-cizgi { stroke: var(--line); } .kr-gr .puan { fill: none; stroke: var(--turq); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; } .kr-gr .nokta { fill: var(--turq); stroke: var(--panel); stroke-width: 2; } .kr-gr .imlec { stroke: var(--muted); }',
        '.kr-ip { position: absolute; pointer-events: none; padding: 5px 9px 6px; border-radius: 9px; background: var(--panel-2); border: 1px solid var(--line); font-size: 13px; line-height: 1.25; white-space: nowrap; } .kr-ip small { display: block; color: var(--muted); font-size: 12px; } .kr-ip[hidden] { display: none; }',
        '.kr-pay { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 6px; } .kr-pay input { min-width: 0; height: 46px; padding: 0 12px; border-radius: 12px; border: 1px solid var(--line); background: var(--night); color: var(--ink); font: 500 16px Barlow, sans-serif; -webkit-user-select: text; user-select: text; } .kr-pay input::placeholder { color: var(--muted); }',
        '.kr-liste > div { display: grid; grid-template-columns: 56px 1fr 128px 92px; gap: 10px; padding: 7px 0; border-top: 1px solid var(--line); font-size: 14px; font-variant-numeric: tabular-nums; } .kr-liste > div:first-child { border-top: 0; padding-top: 0; } .kr-liste span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .kr-liste small { display: block; font-size: 12.5px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; } .kr-liste .dot { margin-right: 6px; vertical-align: -1px; }',
        '.kr-bos { display: grid; gap: 14px; justify-items: start; } .kr-bos p { margin: 0; max-width: 46ch; color: var(--ink); } .kr-bos .btn { padding: 0 22px; }',
        '.kr-soz { margin: 0; font-size: 15px; text-wrap: pretty; } #rBilgi .kr-son { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; } #rBilgi .kr-soz { grid-column: 1 / -1; }',
        '.kr-kisa > span { font-size: 12.5px; color: var(--muted); } .kr-kisa b { color: var(--ink); font-weight: 600; } .kr-kisa > div { position: relative; margin-top: 4px; } .kr-kisa svg { display: block; width: 100%; height: 34px; } .kr-kisa path { fill: none; stroke: var(--turq); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linejoin: round; } .kr-kisa.hiz path { stroke: var(--amber); } .kr-kisa .dolgu { stroke: none; fill: var(--turq); opacity: 0.14; } .kr-kisa.hiz .dolgu { stroke: none; fill: var(--amber); } .kr-kisa i { position: absolute; top: 0; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--red); }',
        '@media (max-width: 640px) { .kr-iki { grid-template-columns: 1fr; } .kr-top b { font-size: 25px; } .kr-liste > div { grid-template-columns: 46px 1fr auto; } .kr-liste span:nth-child(3) { display: none; } }',
        '@media (max-height: 420px) and (orientation: landscape) { #result .box { gap: 9px; padding: 12px 18px 14px; } #rBilgi .kr-son { grid-template-columns: 1.25fr 1fr 1fr; align-items: end; } #rBilgi .kr-soz { grid-column: auto; align-self: center; font-size: 14px; line-height: 1.3; } .kr-kisa svg { height: 26px; } }',
      ].join('\n'));
      P = UG.ui.pencere({ id: 'karne', baslik: 'Karne', genis: true, acilinca: ciz });
      UG.ui.altDugme({ id: 'btnKarne', ad: 'Karne', simge: '<path d="M6 3h9l4 4v14H6zM15 3v4h4"/><path d="M9.5 16.5l2.5-3 2 1.5 2.5-4"/>', tikla: () => P.ac() });
      window.addEventListener('resize', () => { const y = P.acik && P.govde.querySelector('.kr-gr'); if (y) grafik(y, oku()); });
      window.addEventListener('pagehide', yarim);
    },
    baslat(m) { yarim(); basla(m); F.on = !(UG.tur && UG.tur.acik); },
    bitti(r) { if (F.on) { gecti(); yaz(r.ok ? { tamam: 1, bronz: 2, gumus: 3, altin: 4 }[r.medal] || 1 : 5); F.on = false; } },
    menu() { yarim(); F.on = false; },
    fizik(h, inp) { const g = game; if (F.on && g.running && g.state === 'fly' && !g.ogretmen) olc(h, inp); },
    sonuc(r, el) {
      if (!F.m || F.sn < 5) return;
      const d = document.createElement('div'), iz = UG.iz;
      d.className = 'kr-son';
      d.innerHTML = '<p class="kr-soz">' + degerlendir(puanla()) + '</p>' + (iz && iz.n > 60 ? kisa(iz.irt, 100, 'irt', 'İrtifa', 'm') + kisa(iz.hiz, 100 / 3.6, 'hiz', 'Hız', 'km/sa') : '');
      el.appendChild(d);
    },
  });
})();
