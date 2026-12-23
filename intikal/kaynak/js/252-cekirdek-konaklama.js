// ===== Konaklamalı mola (v259): geceyi yolda geçiren konvoy =====
/* Konaklama, olağan mola kaydıdır (EV 'mx'; 250, 380, 450); üstüne iki alan gelir: `kon: 1` ve kullanıcının girdiği planlanan kalkış `kalk`
   (ms). Eski sürümler onu uzun bir mola olarak okur.
   - Başlar: "Mola ver" → Konaklama (molaSor), süren molada "Konakla", asistan ("burada konaklayacağız"), güzergahta "burada konaklanacak"
     işaretli nokta (150: p[6] = 2). Hiçbirine basılmasa da gece saatlerinde 4 saati geçen duruş konaklamadır (konakOto); telefon
     kilitliydiyse izden yazılır (konakIzden).
   - Varış saatleri kalkıştan sayılır (yolaDevam); bekleme, kalan sürüş süresine girmez.
   - Biter: araç gerçekten yola çıkınca (molaAyrildi). Akşam yemeğe ya da yakıta gidip dönmek konaklamayı bitirmez; araç yazılan yerin biraz
     ilerisine park etmişse kalkış, orada durmayı bıraktığı andır (molaCikis).
   - Sürerken konum gelmemesi beklenen şeydir (telefonlar uyur): izleyende "Konum yok" denmez (100 yayinKesik), ekran açık tutulmaz (390). */
const GECE_MS = 4 * 3600e3; // bu kadar süren ve 2 saati 22.00–06.00 arasına düşen duruş konaklamadır

// Süren konaklama; yoksa null
function konaklama() {
  const m = yolMola();
  return m && m.kon ? m : null;
}
// [a, b] aralığının gece (22.00–06.00) payı (ms)
function geceSuresi(a, b) {
  let t = 0;
  const d = new Date(a);
  d.setHours(22, 0, 0, 0);
  d.setDate(d.getDate() - 1);
  for (let i = 0; i < 40 && d.getTime() < b; i++, d.setDate(d.getDate() + 1)) {
    const s = new Date(d);
    s.setDate(s.getDate() + 1);
    s.setHours(6, 0, 0, 0);
    t += Math.max(0, Math.min(b, s.getTime()) - Math.max(a, d.getTime()));
  }
  return t;
}
const geceyiGecirdi = (a, b) => b - a >= GECE_MS && geceSuresi(a, b) >= 2 * 3600e3;
/* t'de başlayan konaklamanın girilmemiş kalkışı: ertesi sabah, en son kullanılan sabah saatinde (ilk seferinde 08.00). Gece yarısından sonra
   varılmış ve o saate 3 saat kalmamışsa aynı sabah 08.00. Geceyi yürüyüp sabah duran konvoyda akşam 20.00 */
function konakOneri(t) {
  const d = new Date(t),
    s = d.getHours(),
    v = /^(0[4-9]|1[0-2])\.(\d\d)$/.exec(store.get('it_konSaat') || '') || ['', 8, 0];
  if (s >= 5 && s < 13 && geceSuresi(yuruyusBasi(t), t) >= 2 * 3600e3) d.setHours(20, 0, 0, 0);
  else {
    d.setHours(+v[1], +v[2], 0, 0);
    if (s >= 5) d.setDate(d.getDate() + 1);
    else if (d.getTime() < t + 3 * 3600e3) d.setHours(8, 0, 0, 0);
  }
  return d.getTime();
}
// t'de biten yürüyüşün başladığı an: hareket ya da son konaklamanın bitişi; hareket edilmediyse şimdi
function yuruyusBasi(t) {
  const B = EV.map(e => (e.t === 'mx' ? (e.kon && e.bit) || 0 : e.k === 0 && e.t === 'gec' ? e.ts : 0)).filter(x => x && x < t);
  return B.length ? Math.max(...B) : Math.min(t, Date.now());
}
// Kalkış saati sonraki konaklamada önerilir; akşam kalkışı (gece yürüyüşü) sonraki gecenin önerisi olmaz
function konakSaatSakla(kalk) {
  const s = new Date(kalk).getHours();
  if (s >= 4 && s < 13) store.set('it_konSaat', hm(kalk));
}
// Konaklamadan kalkış anı: girilen, yoksa varsayılan
function konakKalkis(m) {
  return +m.kalk || konakOneri(m.ts);
}
// Kalan yolun başlayacağı an: konaklamada planlanan kalkış, öbür zamanlarda şimdi. Varış saatleri buradan sayılır
function yolaDevam() {
  const m = konaklama();
  return m ? Math.max(Date.now(), konakKalkis(m)) : Date.now();
}
// Süren konaklama ya da en çok ms önce biteni (planlanan kalkışı geçmiş ama bitmemişte kalkıştan sayılır); yoksa null
function konakSon(ms) {
  const an = Date.now();
  let s = null;
  EV.forEach(e => {
    if (e.t === 'mx' && e.kon && an < (e.bit || konakKalkis(e)) + ms) s = e;
  });
  return s;
}
// Konaklayan konvoyun telefonları uyur: planlanan kalkıştan yarım saat sonrasına dek konum gelmemesi beklenen şeydir
function konakUykusu() {
  const m = konaklama();
  return !!m && Date.now() < konakKalkis(m) + 30 * 60000;
}
/* Konaklayan konvoyun aracı mı (480 satırı): son konumu konaklama yerinin 30 km çevresinde. Gece boyunca konum gelmemesi "sinyal yok",
   otelin güzergahtan birkaç km içeride olması "rota dışında" sayılmaz */
function aracKonakta(o) {
  const m = konakUykusu() && konaklama();
  return !!m && o.tur !== 'kisi' && o.tur !== 'bagimsiz' && (!m.ll || !o.ll || hav(m.ll, o.ll) < 30000);
}
/* k noktasına varış anı. sure(i): i noktasına kalan sürüş (ms). Güzergahta işaretli konaklama noktasında (konakNoktasi) gece eklenir: oraya
   varılınca kalkış konakOneri'dir. Konaklanmış ya da geçilmiş noktanın gecesi yeniden sayılmaz */
function konakliVaris(k, sure) {
  let t = yolaDevam(),
    g = 0;
  for (let i = 1; i < k; i++) {
    if (!konakNoktasi(i) || gecilen.has(i)) continue;
    const s = sure(i);
    if (konaklandi(i, t + s - g)) continue;
    t = konakOneri(t + s - g);
    g = s;
  }
  return t + sure(k) - g;
}
// Varışa kalan sürüş (ms): konaklama ve kalkışı bekleyiş girmez
function kalanSurus() {
  const gece = ORD.some((_, i) => konakNoktasi(i) && !gecilen.has(i) && !konaklandi(i, yolaDevam() + etaKalan(i)));
  return gece ? etaKalan(last()) : eta(last()) - yolaDevam();
}
/* i noktasında planlanan gece geçirildi mi (t: i'ye varış anı; yoksa şimdi): 30 km çevresinde konaklanmış ya da konvoy i'ye varmadan
   işaretsiz bir yerde yatmış ve i'ye kalkıştan sonraki 6 saat içinde varıyor. Önceden 6 km beride yatan konvoyun varışına bir gece daha
   ekleniyordu */
function konaklandi(i, t) {
  const K = ORD.map((_, k) => k).filter(k => konakNoktasi(k));
  return EV.some(e => {
    if (e.t !== 'mx' || !e.kon) return false;
    const yakin = k => !!e.ll && hav(e.ll, noktaYeri(k)) < 30000;
    if (yakin(i)) return true;
    if (K.some(yakin) || (t || Date.now()) - (e.bit || konakKalkis(e)) > 6 * 3600e3) return false;
    return i === K.find(k => !EV.some(g => g.k === k && g.t === 'gec' && g.ts < e.ts));
  });
}
// Konaklamanın kısa yazısı (bant, düğme, konvoy durumu): "Kalkış yarın 08.00"; geciktiyse "Kalkış 08.00 · 35 dk geçti"
function konakYazi(m) {
  if (!m.kalk) return 'Başlangıç ' + saatGun(m.ts);
  const g = Date.now() - m.kalk;
  return 'Kalkış ' + saatGun(m.kalk) + (g > 15 * 60000 ? ' · ' + sureYaz(g) + ' geçti' : '');
}
// [a, b] aralığına düşen konaklama süresi (ms): araç izninin 36 saatine sayılmaz (670)
function konakPayi(a, b) {
  return EV.reduce((t, e) => (e.t === 'mx' && e.kon ? t + Math.max(0, Math.min(b, e.bit || Date.now()) - Math.max(a, e.ts)) : t), 0);
}
// Güzergahta "burada konaklanacak" diye işaretlenmiş nokta mı
const konakNoktasi = k => k > 0 && k < last() && +(PTS[ORD[k]] || [])[6] === 2;

// ---- Kayıt ----
/* Mola yerinin adı: 1,5 km içindeki güzergah noktasınınki, yoksa ilçe. v258'de hep ilçe yazılıyordu: "YKN-2 Ilıca"da durulurken not başka
   bir yerin adını veriyordu */
function molaNoktaAdi(ll) {
  let a = '',
    ed = 1500;
  WPD.forEach((_, k) => {
    const d = hav(ll, noktaYeri(k));
    if (d < ed) {
      ed = d;
      a = ad(k);
    }
  });
  return a;
}
const molaAdi = ll => molaNoktaAdi(ll) || ilceAdi(ll, 25000);
// Mola kaydına sırasını (sonraki nokta) ve 3 km içindeki güzergah noktasının adını yazar; d: mola yerinin güzergahtaki metresi
function molaYeriYaz(e, d, sonraki) {
  let yk = -1,
    yd = 3000;
  e.k = sonraki || last();
  if (!sonraki) for (let k = last(); k > 0; k--) if (WPD[k] > d) e.k = k;
  WPD.forEach((x, k) => {
    const u = Math.abs(x - d);
    if (u < yd) {
      yd = u;
      yk = k;
    }
  });
  if (yk < 0) return -1;
  e.yer = kod(yk) + ' (' + ad(yk) + (bir(yk) ? ' – ' + bir(yk) : '') + ')';
  return yk;
}
/* Süren molayı konaklamaya çevirir ya da kalkış saatini değiştirir. kalk: planlanan kalkış (0: bilinmiyor); haber: konvoya bildirilir */
function konakYaz(e, kalk, haber) {
  const yeni = !e.kon;
  e.kon = 1;
  if (kalk) e.kalk = kalk;
  maddeTazele(); // notun maddesi de değişir (380 molaBasCumle)
  saveProg();
  yayinla(true);
  if (haber)
    bildirimGonder(
      (yeni ? 'Konvoy ' + molaYerde(e) + ' konaklıyor.' : 'Konaklamadan kalkış saati değişti.') +
        (e.kalk ? ' Kalkış ' + gunluSaat(e.kalk) + '.' : ''),
      3
    );
  ekranAcikTut();
  render(false);
  noktaDugme();
}
// Süren molanın kaydını kapatır (ts: hareket saati): olay, izin uzaklaşırken geçen bölümü, not maddesi
function molaKapat(e, ts) {
  e.bit = Math.max(e.ts, Math.round(ts));
  if (geceyiGecirdi(e.ts, e.bit)) e.kon = 1; // konakOto, araç uzaklaştıktan sonra açılan uygulamada çevirmez
  AM.l = null;
  AM.hz = 0;
  AM.cikT = 0;
  AM.gir = 0;
  molaIzKat();
  maddeTazele(); // 060 molaMaddeleri
}
/* Varışı yazar. Açık mola varsa önce o kapanır: bitişe az kala verilen moladan sonra araç 500 m gitmeden varıyor, mola hiç bitmiyor,
   süresi günlerce uzuyordu (v259). v: { ts, yk } */
function varisYaz(v) {
  const m = yolMola();
  let ts = v.ts;
  if (m) {
    const cik = AM.cikT && molaCikis(m);
    if (cik > ts) ts = cik;
    molaKapat(m, cik || ts);
  }
  logEv(last(), 'var', ts, v.yk);
  // bitişe varmadan yazıldı (5 dk duruş ya da son 1,5 km'de "Durdur"): sonra bitişe gidilirse saati düzelir (390 varisDuzelt, varisGeriAl)
  const e = EV.find(x => x.t === 'var' && x.k === last());
  if (!e || watchId == null || ROUTE.src !== 'yol' || bitisteMi()) return;
  e.uz = 1;
  saveProg();
}
/* Süren molayı bitirir: kayıt, yayın, konvoya haber. ts: hareket saati */
function molaBitir(e, ts) {
  molaKapat(e, ts);
  saveProg();
  setTimeout(() => yayinla(true), 300);
  bildirimGonder(
    (e.kon ? 'Konaklama saat ' : e.oto ? 'Duraklama saat ' : 'Mola saat ') +
      saatEk(e.bit) +
      (e.kon || e.oto ? ' sona erdi' : ' tamamlandı') +
      ', konvoy hareket etti.',
    4
  );
  ekranAcikTut();
}
/* Araç mola yerinden ayrıldı mı (iki konum üst üste sorulur). Molada 500 m yeter; ağır giden araçta (kuyruk, kar, yol çalışması) 1 km: hız
   15 km/sa'i bulmadıkça mola bitmiyor, ilerleme donuyordu (v259). Konaklamada yemeğe, yakıta gidip dönmek ayrılış değildir:
   güzergahta ileri gidilmesi ya da iyice uzaklaşılması beklenir; planlanan kalkışa çok varken sınır daha geniştir. Bitişe az kala konaklanmışsa
   gidilecek o kadar yol yoktur: bitişe varılması (sabah olduysa 1,5 km yaklaşılması) yeter, araç orada duruyor da olabilir. Hareket saati
   molaCikis'tedir, uzaklaşırken geçilen yol da ize eklenir (molaIzTut) */
function molaAyrildi(e, uz, acc, sp, ll, t) {
  if (!e.kon) return uz > Math.max(500, acc * 2) && (sp > 4 || (acc <= 100 && uz > 1000));
  const erken = konakKalkis(e) - t > 90 * 60000,
    bitis = R[R.length - 1],
    kal = hav(ll, bitis),
    yak = hav(e.ll || AM.l || ll, bitis) - kal;
  if (uz > acc * 2 && yak > 300 && (kal < 300 || (kal < 1500 && yak > 500 && (!erken || geceyiGecirdi(e.ts, t))))) return true;
  if (!(sp > 4)) return false;
  const r = projeSurekli(ll, prog),
    ileri = r.off < 1000 ? r.d - prog : 0;
  return uz > (erken ? 25000 : 8000) || (uz > (erken ? 10000 : 2000) && ileri > (erken ? 8000 : 1500));
}
/* Biten molanın hareket saati. Mola yerinin 150 m çevresinden son çıkış (AM.cikT) yetmez: "Konaklama"ya otelin önünde basılıp araç 900 m
   ilerideki otoparka çekilince ya da takibi orada duran telefon devralınca konaklama akşamdan bitmiş, bütün gece sürüş sayılıyordu. Ayrılana
   dek izde görülen son uzun duruşun (konaklamada yarım saat, molada 3 dakika) bittiği andır; hâlâ orada duruluyorsa şimdi */
function molaCikis(e) {
  const an = Date.now(),
    P = TR.l
      .filter(p => p[2] > AM.cikT)
      .concat(AM.yol)
      .sort((a, b) => a[2] - b[2]);
  let cik = AM.cikT;
  for (let i = 0, j; i < P.length; i = j + 1) {
    if (molaAyrildi(e, hav(e.ll || AM.l || P[i], P[i]), 50, 5, P[i], P[i][2])) break;
    j = i;
    while (j + 1 < P.length && hav(P[i], P[j + 1]) < 300) j++;
    // kümenin en uzun süre kalınan noktası durulan yerdir; oradan son çıkış
    const sonra = n => (P[n + 1] ? P[n + 1][2] : an);
    let n = i;
    for (let m = i; m <= j; m++) if (sonra(m) - P[m][2] > sonra(n) - P[n][2]) n = m;
    for (let m = j; m > n; m--)
      if (hav(P[m], P[n]) < 150) {
        n = m;
        break;
      }
    const q = P[n + 1],
      ts = q ? Math.max(P[n][2], Math.round(q[2] - (hav(P[n], q) / syHiz(q, P[n + 2])) * 1000)) : an;
    if (ts - P[i][2] <= (e.kon ? 30 : 3) * 60000) continue;
    cik = ts;
    AM.yol = AM.yol.filter(p => p[2] <= P[i][2] || p[2] >= ts); // dururken oynayan konumlar yol değildir
  }
  return cik;
}
/* Mola yerinden uzaklaşırken geçilen yol: molada ize yazılmaz (100 izYaz), ama uzaklaşma ayrılış çıkarsa bu bölüm izde eksik kalmasın.
   Geri dönülürse atılır */
function molaIzTut(ll, t) {
  const L_ = AM.yol,
    s = L_[L_.length - 1];
  if (!s || (t > s[2] && hav(s, ll) > 100)) L_.push([ll[0], ll[1], t]);
}
function molaIzKat() {
  const L_ = AM.yol,
    son = L_[L_.length - 1],
    r = son && TR.d != null ? projeSurekli(son, prog) : null;
  AM.yol = [];
  // güzergahın üstünde, 3 km'den az gidildiyse aradaki yol zaten güzergahtan çizilir (100 izYaz); arada nokta varsa geçiş saati bu konumlardandır
  if (!son || (r && r.off < 120 && r.d > TR.d && r.d - TR.d < 2500 && !WPD.some(d => d > TR.d && d <= r.d))) return;
  L_.forEach(p => izEkle(p, p[2], 0));
  TR.d = null;
  RC.cizgi = '';
}
/* Geceyi aynı yerde geçirdiği hâlde yalnız "mola" yazılmış ya da kendiliğinden algılanmış duruş konaklamadır. Aracın hâlâ orada olduğu taze
   konumdan bilinmelidir: akşam verilen yarım saatlik mola, uygulama gece yarısı yolda açılınca konaklama oluyordu. Kalkış saati uydurulmaz:
   kullanıcı girmediyse ekranda ve notta yazmaz, varış tahmini varsayılan saatten hesaplanır */
function konakOto() {
  try {
    const m = yolMola(),
      an = Date.now(),
      yer = m && (m.ll || AM.l);
    if (!m || m.kon || watchId == null || varisVar() || !geceyiGecirdi(m.ts, an)) return;
    if (!yer || !lastFix || an - lastFixT > 15 * 60000 || hav(yer, lastFix) > 500) return;
    konakYaz(m, 0);
  } catch (_) {}
}
setInterval(konakOto, 60000);
/* Mola hiç yazılmamış ama geceyi bir yerde geçirmiş (varınca telefon cebe konmuş, uygulama kapanmış): konaklama izden yazılır. Yoksa gece
   sürüş sayılıyor; ortalama hız, sürüş süresi ve sonraki saatler yanlış çıkıyordu. Uzun aradan sonra arka plan izi okununca bakılır (393
   syIzGeldi). İki konumun arası 5 km'den uzaksa nerede kalındığı bilinmez, bir şey yazılmaz. O geceye denk gelen kısa duruş kaydı (akşam
   yazılan mola) aynı yerdeyse geceye uzar; başka yerdeyse (lokanta) konaklama ondan dönünce başlar */
function konakIzden() {
  if (watchId == null || !R.length || !gecilen.has(0) || varisVar()) return;
  const I = syIz(),
    an = Date.now(),
    bitis = R[R.length - 1];
  if (I.length < 2 || I[I.length - 1][2] - I[0][2] < GECE_MS) return;
  let d = 0;
  // j. noktadan kalkış anı: sonraki konum 5 km'den uzaktaysa bilinmez
  const kalkti = j => {
    const q = I[j + 1],
      u = q ? hav(I[j], q) : 0;
    return !q ? an : u > 5000 ? I[j][2] : Math.max(I[j][2], Math.round(q[2] - ((u - 150) / syHiz(q, I[j + 2])) * 1000));
  };
  for (let i = 0, j; i < I.length - 1; i = j + 1) {
    j = i;
    while (j + 1 < I.length && hav(I[i], I[j + 1]) < 500) j++;
    if (!geceyiGecirdi(I[i][2], kalkti(j)) || hav(I[i], bitis) < 3000) continue;
    // akşam ya da sabah bir yere gidip aynı yere dönüldüyse (en çok 3 saat) konaklama bölünmez
    const yer = I[i];
    for (let n = i - 1, y = i; n >= 0 && I[y][2] - I[n][2] < 3 * 3600e3; n--) if (hav(yer, I[n]) < 500) i = y = n;
    for (let n = j + 1; n < I.length && I[n][2] - I[j][2] < 3 * 3600e3; n++) if (hav(yer, I[n]) < 500) j = n;
    const q = I[j + 1],
      cik = kalkti(j),
      B = EV.filter(x => x.t === 'mx' && x.ts < cik && (x.bit || an) > I[i][2]),
      uzun = B.find(x => x.kon || !x.bit || geceyiGecirdi(x.ts, x.bit));
    if (uzun) {
      if (!uzun.kon && geceyiGecirdi(uzun.ts, uzun.bit || an)) d = uzun.kon = 1;
      continue;
    }
    const don = Math.max(0, ...B.filter(x => !x.ll || hav(x.ll, yer) > 500).map(x => x.bit)),
      p = I.slice(i, j + 1).find(x => x[2] >= don && hav(x, yer) < 500);
    if (!p || !geceyiGecirdi(p[2], cik)) continue;
    let y = B.find(x => x.ts >= don && geceyiGecirdi(x.ts, cik));
    // geceye uzayan ya da onun içinde kalan (sabah yazılmış) kısa kayıtlar ve notun onlardan yazılmış maddeleri kalkar
    B.filter(x => x.ts >= don).forEach(x => {
      if (x !== y) EV.splice(EV.indexOf(x), 1);
      IT = IT.filter(m => m.el || (m.id !== 'me' + x.ts && (x === y || m.id !== 'mb' + x.ts)));
    });
    if (y) y.kon = 1;
    else {
      y = { k: 0, t: 'mx', ts: p[2], ll: [p[0], p[1]], oto: 1, kon: 1, ilce: molaAdi(p) };
      molaYeriYaz(y, projeSurekli(p, prog).d);
      EV.push(y);
      ilceBul(y);
    }
    if (q) y.bit = cik;
    else {
      delete y.bit;
      CS.sonMola = y;
      molaIziSil(an);
    }
    d = 1;
  }
  if (!d) return;
  maddeTazele();
  notHazirGoster();
  saveProg();
  yayinla(true);
  render(false);
  noktaDugme();
}

// ---- "Mola ver" penceresi: Mola ya da Konaklama (kalkış günü ve saatiyle) ----
/* kip: 'yeni' (mola başlar), 'cevir' (süren mola konaklama olur), 'kalkis' (konaklamanın kalkış saati) */
const MOLA = { kip: '', tur: 'mola' };
function molaSor() {
  if (watchId == null) return;
  const m = yolMola(),
    // güzergahta "burada konaklanacak" işaretli noktanın yanında pencere Konaklama seçili açılır
    plan = lastFix && ORD.some((_, k) => konakNoktasi(k) && !konaklandi(k) && hav(lastFix, noktaYeri(k)) < 5000);
  MOLA.kip = !m ? 'yeni' : m.kon ? 'kalkis' : 'cevir';
  MOLA.tur = m || plan ? 'kon' : 'mola';
  const ov = pencereKur('ovMola', {
    tur: 'alt',
    sinif: 'mola-pen',
    baslik: { yeni: 'Mola ver', cevir: 'Konaklama', kalkis: 'Kalkış saati' }[MOLA.kip]
  });
  if (!$('molaIc')) {
    const sec = (tur, simge, ad_, alt) =>
      '<button type="button" class="mola-sec" role="radio" data-tur="' +
      tur +
      '"><span class="satir-ik">' +
      ik(simge) +
      '</span><b>' +
      ad_ +
      '</b><small>' +
      alt +
      '</small></button>';
    ov.querySelector('.p-govde').innerHTML =
      '<div id="molaIc"><div class="mola-turler" id="molaTur" role="radiogroup" aria-label="Mola türü">' +
      sec('mola', 'kahve', 'Mola', 'Yemek ve ihtiyaç') +
      sec('kon', 'otel', 'Konaklama', 'Gece burada kalınacak') +
      '</div><div class="mola-kalkis" id="molaKalkis"><div class="alan"><label class="alan-ad" for="molaGun">Kalkış günü</label>' +
      '<select class="girdi" id="molaGun"></select></div><div class="alan"><label class="alan-ad" for="molaSaat">Kalkış saati</label>' +
      '<input type="time" class="girdi" id="molaSaat"></div></div></div>';
    pencereKur('ovMola', { alt: '<button type="button" class="dugme ana buyuk tam" id="molaBasla"></button>' });
    $('molaTur').addEventListener('click', e => {
      const b = e.target.closest('[data-tur]');
      if (!b) return;
      MOLA.tur = b.dataset.tur;
      molaCiz();
    });
    $('molaBasla').onclick = molaBasla;
  }
  const t = new Date(m ? konakKalkis(m) : konakOneri(Date.now())),
    gun = x => x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(),
    G = [];
  for (let i = 0; i < 8; i++) {
    const x = new Date();
    x.setDate(x.getDate() + i);
    G.push(
      '<option value="' +
        gun(x) +
        '">' +
        (['Bugün', 'Yarın'][i] || x.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })) +
        '</option>'
    );
  }
  $('molaGun').innerHTML = G.join('');
  $('molaGun').value = gun(t);
  if (!$('molaGun').value) $('molaGun').selectedIndex = 0;
  $('molaSaat').value = saatInput(t.getTime());
  molaCiz();
  pencereAc(ov);
}
function molaCiz() {
  const kon = MOLA.tur === 'kon';
  gizle($('molaTur'), MOLA.kip !== 'yeni');
  $('molaTur')
    .querySelectorAll('[data-tur]')
    .forEach(b => b.setAttribute('aria-checked', String(b.dataset.tur === MOLA.tur)));
  gizle($('molaKalkis'), !kon);
  yaz(
    $('molaBasla'),
    MOLA.kip === 'kalkis' ? 'Kaydet' : MOLA.kip === 'cevir' ? 'Konaklamayı başlat' : (kon ? 'Konaklamayı' : 'Molayı') + ' başlat'
  );
}
// Penceredeki kalkış (ms); geçmiş bir an seçildiyse ertesi gün
function molaKalkisOku() {
  const g = String($('molaGun').value || '').split('-'),
    s = String($('molaSaat').value || '08:00').split(':'),
    d = new Date(+g[0], +g[1] - 1, +g[2], +s[0], +s[1]);
  if (!isFinite(d.getTime())) return konakOneri(Date.now());
  while (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
  return d.getTime();
}
async function molaBasla() {
  const kon = MOLA.tur === 'kon',
    kalk = kon ? molaKalkisOku() : 0,
    m = yolMola();
  pencereKapat('ovMola');
  if (kalk) konakSaatSakla(kalk);
  if (!m) return yolMolaBaslat(kalk ? { kon: 1, kalk } : null);
  if (!kon) return;
  const yeni = !m.kon;
  if (!yeni && m.kalk === kalk) return;
  konakYaz(m, kalk, 1);
  toast(yeni ? 'Konaklama bilgi notuna yazıldı' : 'Kalkış saati değişti: ' + saatGun(kalk));
}
