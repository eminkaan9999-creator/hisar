// ===== Akıllı otomasyon (ağ gerekmez): güvenli geçiş, otomatik mola, öğrenen varış, bilgi notu rozeti, "şimdi" kartı =====
/* 1) Geçiş güven puanı: canlı GPS'te nokta ancak güvenilir konumla (ya da art arda iki ortalama konumla) geçildi sayılır */
function rotaYonu(d) {
  try {
    const a = pointAt(Math.max(0, d - 250)),
      b = pointAt(d + 250),
      y = ((b[0] - a[0]) * Math.PI) / 180,
      x = (((b[1] - a[1]) * Math.PI) / 180) * Math.cos((a[0] * Math.PI) / 180);
    return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  } catch (_) {
    return null;
  }
}
function gecGuvenli(k) {
  const F = CS.canliFix;
  if (!F || watchId == null) return true;
  CS.gecSay = CS.gecSay || {};
  let puan = F.acc <= 60 ? 3 : F.acc <= 150 ? 2 : F.acc <= 400 ? 1 : 0;
  if (F.off != null && F.off > 1500) puan = Math.min(puan, 1);
  if (F.hd != null && !isNaN(F.hd) && F.sp != null && F.sp > 3) {
    const ry = rotaYonu(prog);
    if (ry != null) {
      let df = Math.abs(F.hd - ry) % 360;
      if (df > 180) df = 360 - df;
      if (df > 120) puan = 0;
      else if (df < 45) puan += 1;
    }
  }
  CS.gecSay[k] = (CS.gecSay[k] || 0) + puan;
  return CS.gecSay[k] >= 3;
}
/* 2) Otomatik mola: güzergaha yakın, 15 dk+ aynı yerde → mola başlar; hareketle kendiliğinden biter */
const AM = { l: null, t: 0, hz: 0 };
function akilliMola(ll, p) {
  if (ILK || !R.length || (!gecilen.size && prog <= 0)) return;
  const now = p.timestamp || Date.now(),
    acc = p.coords.accuracy || 50,
    sp = speed == null ? 0 : speed,
    ym = yolMola(),
    tot = CUM[CUM.length - 1];
  if (ym) {
    const ref = ym.ll || AM.l;
    if (!ref) return;
    const uz = hav(ref, ll);
    if (uz > Math.max(500, acc * 2) && sp > 4) {
      AM.hz++;
      if (AM.hz >= 2) {
        ym.bit = AM.hzT || now;
        IT.push({ id: 'me' + ym.ts, ts: ym.bit, key: '', txt: molaBitCumle(ym) });
        AM.l = null;
        AM.hz = 0;
        AM.hzT = 0;
        saveProg();
        setTimeout(() => yayinla(true), 300);
        bildirimGonder('Mola saat ' + saatEk(ym.bit) + ' tamamlandı, konvoy hareket etti.', 4);
        notHazirGoster('☕ Mola bitti · ' + Math.max(1, Math.round((ym.bit - ym.ts) / 60000)) + ' dk');
        render(false);
        try {
          noktaDugme();
        } catch (_) {}
      } else AM.hzT = AM.hzT || now;
    } else {
      AM.hz = 0;
      AM.hzT = 0;
    }
    return;
  }
  if (tot - prog < YAKIN || offRoute) return;
  const yar = Math.max(150, Math.min(400, acc * 1.5));
  if (!AM.l || hav(AM.l, ll) > yar || sp > 2.5) {
    AM.l = ll.slice();
    AM.t = now;
    return;
  }
  if (now - AM.t < 15 * 60000) return; /* 15 dk+ aynı yerde duran araç mola vermiş sayılır */
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  if (n < 0) return;
  if (EV.some(e => e.t === 'mx' && e.bit && now - e.bit < 3 * 60000)) return;
  const e = { k: n, t: 'mx', ts: AM.t, ll: AM.l.slice(), oto: 1 };
  {
    let yk = -1,
      yd = 1e12;
    ORD.forEach((pi, k) => {
      const d = Math.abs(WPD[k] - prog);
      if (d < yd) {
        yd = d;
        yk = k;
      }
    });
    if (yd < 3000 && yk >= 0) e.yer = kod(yk) + ' (' + ad(yk) + (bir(yk) ? ' – ' + bir(yk) : '') + ')';
  }
  EV.push(e);
  CS.sonMola = e;
  IT.push({ id: 'mb' + e.ts, ts: e.ts, key: '', txt: molaBasCumle(e) });
  saveProg();
  setTimeout(() => yayinla(true), 300);
  try {
    ilceBul(e);
  } catch (_) {}
  bildirimGonder('Konvoy saat ' + saatEk(e.ts) + ' ' + yolMolaCumle(e) + ' mola vermiştir.', 4);
  notHazirGoster('☕ Otomatik mola başladı · 15 dk duruş');
  render(false);
  try {
    noktaDugme();
  } catch (_) {}
}
/* 3) Öğrenen tahmini varış: bu intikalde tahminlerin ne kadar şaştığını ölçer, düzeltir ve güven aralığı verir */
const ETL = { y: null, p: {}, h: [] };
function etlYukle() {
  if (ETL.y === yon) return;
  ETL.y = yon;
  const o = store.get('it_etl_' + yon) || {};
  ETL.p = o.p || {};
  ETL.h = o.h || [];
}
function etlKaydet() {
  store.set('it_etl_' + yon, { p: ETL.p, h: ETL.h.slice(-10) });
}
function etlSapma() {
  const H = ETL.h.slice(-6);
  if (H.length < 2) return 0;
  const S = H.slice().sort((a, b) => a - b),
    med =
      S.length % 2
        ? S[(S.length - 1) / 2]
        : (S[S.length / 2 - 1] + S[S.length / 2]) / 2; /* ortanca: tek bir uzun mola/aksilik tahmini bozmasın */
  return Math.max(-0.2, Math.min(0.25, med));
}
function etaDuzelt(ham) {
  etlYukle();
  const now = Date.now(),
    kal = ham - now;
  if (!(kal > 0)) return ham;
  const b = etlSapma();
  return b ? now + kal * (1 + b * 0.7) : ham;
}
function etaPay(k) {
  etlYukle();
  const kal = eta(k) - Date.now();
  if (!(kal > 0)) return 0;
  const H = ETL.h.slice(-6).map(x => Math.max(-0.4, Math.min(0.6, x)));
  let s = 0.1;
  if (H.length >= 2) {
    const m = H.reduce((a, x) => a + x, 0) / H.length;
    s = Math.sqrt(H.reduce((a, x) => a + (x - m) * (x - m), 0) / H.length) * 0.6 + 0.03;
  }
  return Math.min(45, Math.max(5, Math.round((kal * Math.min(0.2, s)) / 60000 / 5) * 5));
}
function etlIzle() {
  if (watchId == null || !R.length) return;
  etlYukle();
  let n = -1;
  for (let k = 1; k < ORD.length; k++)
    if (!gecilen.has(k)) {
      n = k;
      break;
    }
  if (n < 0) return;
  if (!ETL.p[n]) {
    const e = etaHam(n);
    if (e && isFinite(e) && e - Date.now() > 15 * 60000) {
      ETL.p[n] = { at: Date.now(), eta: e };
      etlKaydet();
    }
  }
}
function etlGecis(k, ts) {
  etlYukle();
  const p = ETL.p[k];
  if (!p) return;
  delete ETL.p[k];
  const ufuk = p.eta - p.at;
  if (ufuk < 15 * 60000) {
    etlKaydet();
    return;
  }
  ETL.h.push(Math.max(-0.5, Math.min(1.5, (ts - p.eta) / ufuk)));
  ETL.h = ETL.h.slice(-10);
  etlKaydet();
}
setInterval(() => {
  try {
    etlIzle();
  } catch (_) {}
}, 30000);
/* 4) Bilgi notu hazır rozeti: geçiş/mola olunca kendiliğinden güncellenen notu tek dokunuşla paylaş */
function notHazirGoster(ust) {
  try {
    maddeTazele();
    notOtoDoldur(false);
  } catch (_) {}
  if (watchId == null) return;
  let el = $('notHazir');
  if (!el) {
    el = document.createElement('button');
    el.id = 'notHazir';
    document.body.append(el);
    el.onclick = async () => {
      el.classList.remove('on');
      let t = '';
      try {
        maddeTazele();
        notOtoDoldur(false);
        t = $('nyOtoMetin').value;
      } catch (_) {}
      if (!t)
        try {
          t = notMetni();
        } catch (_) {}
      try {
        if (navigator.share) {
          await navigator.share({ text: t });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
      try {
        await navigator.clipboard.writeText(t);
        toast('Bilgi notu kopyalandı');
      } catch (_) {
        $('bNot').click();
      }
    };
  }
  el.innerHTML = '<small>' + esc(ust || 'Bilgi notu güncellendi') + '</small><b>📄 Bilgi notu hazır · Paylaş</b>';
  const yer = () => {
    try {
      const bn = $('banner'),
        h = $('hat');
      let y = h && h.offsetParent !== null ? h.getBoundingClientRect().bottom + 8 : 120;
      if (bn && getComputedStyle(bn).display !== 'none') {
        const r = bn.getBoundingClientRect();
        if (r.height) y = Math.max(y, r.bottom + 8);
      }
      el.style.top = Math.round(y) + 'px';
    } catch (_) {}
  };
  yer();
  clearInterval(el._y);
  el._y = setInterval(() => {
    if (!el.classList.contains('on')) clearInterval(el._y);
    else yer();
  }, 700);
  el.classList.add('on');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('on'), 25000);
}
/* 5) "Şimdi ne yapmalıyım?" — açılışta bağlama göre tek satırlık öneri */
/* açılışta üstte beliren "şimdi ne yapmalı" şeridi v217'de kaldırıldı: aynı bilgi panelde zaten yazıyor */
