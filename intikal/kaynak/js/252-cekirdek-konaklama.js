// ===== Konaklamalı mola (v259): geceyi yolda geçiren konvoy =====
/* Konaklama, olağan mola kaydıdır (EV 'mx'; 250, 380, 450); üstüne iki alan gelir: `kon: 1` ve kullanıcının girdiği planlanan kalkış `kalk`
   (ms). Eski sürümler onu uzun bir mola olarak okur.
   - Başlar: "Mola ver" → Konaklama (molaSor), süren molada "Konakla", asistan ("burada konaklayacağız"), güzergahta "burada konaklanacak"
     işaretli nokta (150: p[6] = 2). Hiçbirine basılmasa da gece saatlerinde 4 saati geçen duruş konaklamadır (konakOto); telefon
     kilitliydiyse izden yazılır (konakIzden).
   - Varış saatleri kalkıştan sayılır (yolaDevam); bekleme, kalan sürüş süresine girmez.
   - Biter: araç gerçekten yola çıkınca (molaAyrildi). Akşam yemeğe ya da yakıta gidip dönmek konaklamayı bitirmez.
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
/* Kalkış girilmemişse varsayılan: 3 saatten sonraki ilk sabah, en son kullanılan saatte (ilk seferinde 08.00); sabah başlayan konaklamada
   (gece yürüyüşü) akşam 20.00 */
function konakOneri(t) {
  const d = new Date(t),
    s = d.getHours(),
    v = /^(\d\d)\.(\d\d)$/.exec((s >= 5 && s < 13 ? '20.00' : store.get('it_konSaat')) || '08.00') || ['', '08', '00'];
  d.setHours(+v[1], +v[2], 0, 0);
  while (d.getTime() < t + 3 * 3600e3) d.setDate(d.getDate() + 1);
  return d.getTime();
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
    if (!konakNoktasi(i) || gecilen.has(i) || konaklandi(i)) continue;
    const s = sure(i);
    t = konakOneri(t + s - g);
    g = s;
  }
  return t + sure(k) - g;
}
// Varışa kalan sürüş (ms): konaklama ve kalkışı bekleyiş girmez
function kalanSurus() {
  const gece = ORD.some((_, i) => konakNoktasi(i) && !gecilen.has(i) && !konaklandi(i));
  return gece ? etaKalan(last()) : eta(last()) - yolaDevam();
}
// i noktasının 5 km çevresinde konaklama kaydı var mı
function konaklandi(i) {
  return EV.some(e => e.t === 'mx' && e.kon && e.ll && hav(e.ll, noktaYeri(i)) < 5000);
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
    if (AM.cikT > ts) ts = AM.cikT;
    molaKapat(m, AM.cikT || ts);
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
   güzergahta ileri gidilmesi ya da iyice uzaklaşılması beklenir; planlanan kalkışa çok varken sınır daha geniştir. Hareket saati yine de 150 m
   çevresinden son çıkılan andır, uzaklaşırken geçilen yol da ize eklenir (molaIzTut) */
function molaAyrildi(e, uz, acc, sp, ll, t) {
  if (!e.kon) return uz > Math.max(500, acc * 2) && (sp > 4 || (acc <= 100 && uz > 1000));
  if (!(sp > 4)) return false;
  const erken = konakKalkis(e) - t > 90 * 60000,
    r = projeSurekli(ll, prog),
    ileri = r.off < 1000 ? r.d - prog : 0;
  return uz > (erken ? 25000 : 8000) || (uz > (erken ? 10000 : 2000) && ileri > (erken ? 8000 : 1500));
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
/* Geceyi aynı yerde geçirdiği hâlde yalnız "mola" yazılmış ya da kendiliğinden algılanmış duruş konaklamadır. Kalkış saati uydurulmaz:
   kullanıcı girmediyse ekranda ve notta yazmaz, varış tahmini varsayılan saatten hesaplanır */
function konakOto() {
  try {
    const m = yolMola();
    if (!m || m.kon || watchId == null || varisVar() || !geceyiGecirdi(m.ts, Date.now())) return;
    konakYaz(m, 0);
  } catch (_) {}
}
setInterval(konakOto, 60000);
/* Mola hiç yazılmamış ama geceyi bir yerde geçirmiş (varınca telefon cebe konmuş, uygulama kapanmış): konaklama izden yazılır. Yoksa gece
   sürüş sayılıyor; ortalama hız, sürüş süresi ve sonraki saatler yanlış çıkıyordu. Uzun aradan sonra arka plan izi okununca bakılır (393
   syIzGeldi). İki konumun arası 5 km'den uzaksa nerede kalındığı bilinmez, bir şey yazılmaz */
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
    const p = I[i],
      q = I[j + 1],
      cik = kalkti(j);
    const e = EV.find(x => x.t === 'mx' && x.ts < cik && (x.bit || an) > p[2]);
    if (e) {
      if (!e.kon && geceyiGecirdi(e.ts, e.bit || an)) {
        e.kon = 1;
        d = 1;
      }
      continue;
    }
    const y = { k: 0, t: 'mx', ts: p[2], ll: [p[0], p[1]], oto: 1, kon: 1, ilce: molaAdi(p) };
    molaYeriYaz(y, projeSurekli(p, prog).d);
    if (q) y.bit = cik;
    else {
      CS.sonMola = y;
      molaIziSil(an);
    }
    EV.push(y);
    ilceBul(y);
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
  if (kalk) store.set('it_konSaat', hm(kalk));
  if (!m) return yolMolaBaslat(kalk ? { kon: 1, kalk } : null);
  if (!kon) return;
  const yeni = !m.kon;
  if (!yeni && m.kalk === kalk) return;
  konakYaz(m, kalk, 1);
  toast(yeni ? 'Konaklama bilgi notuna yazıldı' : 'Kalkış saati değişti: ' + saatGun(kalk));
}
