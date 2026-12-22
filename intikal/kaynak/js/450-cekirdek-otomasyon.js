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
// Noktanın geçişi için konum güven puanı yeterli mi (doğruluk, sapma, gidiş yönü; puan art arda konumlarla birikir)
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
/* 2) Otomatik mola: güzergaha yakın, 15 dk+ aynı yerde → mola başlar; hareketle kendiliğinden biter. Hareket yazılmadan
   (çıkış noktasında bekleyiş) ve varıştan sonra mola algılanmaz (R2-06, R2-05). Kendiliğinden algılanan duruş nötr
   "duraklama" diye yazılır (R2-26) */
const AM = { l: null, t: 0, hz: 0, cikT: 0, sonT: 0 };
// Her konumda otomatik mola başlangıç/bitiş denetimi
function akilliMola(ll, p) {
  const ym = yolMola();
  // molada kapanıp açılan uygulama: ilk eşleşme (ILK) mola bitince yapılır; önce onu bekleseydi mola hiç bitmez, ilerleme donardı (v254)
  if ((ILK && !ym) || !R.length || !gecilen.has(0) || varisVar()) return;
  const now = p.timestamp || Date.now(),
    acc = p.coords.accuracy || 50,
    sp = speed == null ? 0 : speed,
    tot = CUM[CUM.length - 1];
  if (ym) {
    const ref = ym.ll || AM.l;
    if (!ref || syIzBekle()) return;
    const uz = hav(ref, ll);
    /* bitiş saati: mola yerinden 150 m'den fazla uzaklaşılan an (R2-26). Uzun aradan sonraki ilk konumda (telefon kilitliydi, uygulama
       kapalıydı) izden okunur (393); iz yoksa aradaki yol ÷ hızla geriye doğru tahmin edilir */
    if (uz > Math.max(150, acc)) {
      if (!AM.cikT) {
        const son = AM.sonT || ym.ts;
        AM.cikT = now - son > 60000 ? syKalkti(ref, son) || Math.max(son, now - ((uz - 150) / Math.max(8, sp)) * 1000) : now;
      }
    } else AM.cikT = 0;
    AM.sonT = now;
    if (uz > Math.max(500, acc * 2) && sp > 4) {
      AM.hz++;
      if (AM.hz >= 2) {
        ym.bit = Math.max(ym.ts, Math.round(AM.cikT || now));
        IT.push({ id: 'me' + ym.ts, ts: ym.bit, key: '', txt: molaBitCumle(ym) });
        AM.l = null;
        AM.hz = 0;
        AM.cikT = 0;
        saveProg();
        setTimeout(() => yayinla(true), 300);
        bildirimGonder(
          ym.oto
            ? 'Duraklama saat ' + saatEk(ym.bit) + ' sona erdi, konvoy hareket etti.'
            : 'Mola saat ' + saatEk(ym.bit) + ' tamamlandı, konvoy hareket etti.',
          4
        );
        notHazirGoster();
        render(false);
        try {
          noktaDugme();
        } catch (_) {}
      }
    } else AM.hz = 0;
    return;
  }
  if (tot - prog < yakinM() || offRoute) return;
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
  AM.cikT = 0;
  AM.sonT = now;
  IT.push({ id: 'mb' + e.ts, ts: e.ts, key: '', txt: molaBasCumle(e) });
  saveProg();
  setTimeout(() => yayinla(true), 300);
  try {
    ilceBul(e);
  } catch (_) {}
  bildirimGonder('Konvoy saat ' + saatEk(e.ts) + ' ' + yolMolaCumle(e) + ' duraklama yapmıştır.', 4);
  notHazirGoster();
  render(false);
  try {
    noktaDugme();
  } catch (_) {}
}
/* 3) Öğrenen tahmini varış: bu intikalde tahminlerin ne kadar şaştığını ölçer, düzeltir ve güven aralığı verir */
const ETL = { y: null, p: {}, h: [] };
// Bu yönün öğrenilmiş varış sapmalarını yükler
function etlYukle() {
  if (ETL.y === yon) return;
  ETL.y = yon;
  const o = store.get('it_etl_' + yon) || {};
  ETL.p = o.p || {};
  ETL.h = o.h || [];
}
// Öğrenilmiş varış sapmalarını kaydeder (son 10)
function etlKaydet() {
  store.set('it_etl_' + yon, { p: ETL.p, h: ETL.h.slice(-10) });
}
// Son tahminlerin ortanca sapması (-%20 … +%25)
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
// Ham varış tahminini öğrenilmiş sapmayla düzeltir
function etaDuzelt(ham) {
  etlYukle();
  const now = Date.now(),
    kal = ham - now;
  if (!(kal > 0)) return ham;
  const b = etlSapma();
  return b ? now + kal * (1 + b * 0.7) : ham;
}
// Varış tahmininin güven aralığı (dakika, 5'in katı)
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
// Sıradaki nokta için 15 dk'dan uzak tahmini kaydeder (geçişte sapma ölçülsün)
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
// Nokta geçilince tahminin sapmasını öğrenir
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
    if (!document.hidden) etlIzle();
  } catch (_) {}
}, 30000);
/* 4) Bilgi notu işareti: geçiş/mola olunca maddeler kendiliğinden güncellenir; takip sürerken "Bilgi notu" sekmesine yeni
   işareti konur. Eski yüzen "Bilgi notu hazır" hapı kaldırıldı (aynı olay için bant da çıkıyordu). ust: eski çağıranlar için */
function notHazirGoster(ust) {
  try {
    maddeTazele();
    notOtoDoldur(false);
  } catch (_) {}
  if (watchId != null) sinifYaz($('bNot'), 'yeni', true);
}
/* 5) "Şimdi ne yapmalıyım?" — açılışta bağlama göre tek satırlık öneri */
/* açılışta üstte beliren "şimdi ne yapmalı" şeridi v217'de kaldırıldı: aynı bilgi panelde zaten yazıyor */
