// ===== Arka plan takibi (Traccar Client uygulaması ile) =====
const IZCI_URL = SB + '/functions/v1/izci';
async function izciKimlik() {
  const k = await pushKimlik();
  if (!k) return null;
  const id = 'hisar-' + k.jeton.slice(0, 24) + (typeof DENEME !== 'undefined' && DENEME ? '-dn' : '');
  return { id, anahtar: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))) };
}
const IZ = { son: 0, t: 0 };
function havaSunucu(hv) {
  try {
    if (!hv || !hv.om || !R.length) return;
    if (HAVA && HAVA.t >= hv.t) return;
    if (Date.now() - hv.t > 20 * 60000) return;
    const l0 = Object.assign({ ad: HAVA && HAVA.l[0] ? HAVA.l[0].ad : 'Bulunulan yer' }, hv.om);
    HAVA = { t: hv.t, ll: [hv.lat, hv.lon], l: [l0].concat(HAVA ? HAVA.l.slice(1) : []) };
    if (hv.met) {
      MET.m = hv.met;
      MET.t = hv.met_t;
      MET.ll = hv.met_ll || [hv.lat, hv.lon];
    }
    havaCiz();
    metarEkle([hv.lat, hv.lon]).catch(() => {});
  } catch (e) {}
}
async function izciBagla() {
  if (IZ.bg || (typeof DENEME !== 'undefined' && DENEME)) return;
  IZ.bg = 1;
  try {
    const k = await pushKimlik();
    if (!k) {
      IZ.bg = 0;
      return;
    }
    const r = await fetch(IZCI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bagla: 1, kanal: k.kanal, jeton: k.jeton })
    });
    const o = await r.json();
    if (!o.bagli) IZ.bg = 0;
  } catch (e) {
    IZ.bg = 0;
  }
}
async function izciOku() {
  try {
    const z = await izciKimlik();
    if (!z) return;
    const r = await fetch(IZCI_URL + '?oku=' + z.anahtar + '&son=' + (IZ.son || Date.now() - 6 * 3600e3), { cache: 'no-store' });
    const j = await r.json();
    if (j.lat != null) izciBagla();
    if (j.hava) havaSunucu(j.hava);
    if (Array.isArray(j.iz) && j.iz.length) {
      const yeni = j.iz.filter(p => p[2] > IZ.son);
      if (yeni.length) {
        izBirlestir(yeni);
        IZ.son = Math.max(...yeni.map(p => p[2]));
      }
    }
    if (j.lat == null) return;
    const t = new Date(j.t).getTime();
    IZ.t = t;
    $('izciDur') &&
      ($('izciDur').textContent =
        'Arka plan konumu: saat ' + hm(t) + ' (' + Math.max(0, Math.round((Date.now() - t) / 60000)) + ' dk önce)');
    const izHiz = hizSeyrek(IZH, [j.lat, j.lon], t, j.dogruluk, j.hiz); /* izleyicinin bildirdiği hız, ancak konum da yol aldıysa geçerli */
    const kendiGeride = !lastFixT || t - lastFixT > 30000;
    if (!kendiGeride) return;
    if (watchId != null) {
      if (izHiz > 0 && HZT) HZT.gitT = t;
      onFix({ coords: { latitude: j.lat, longitude: j.lon, speed: izHiz, accuracy: j.dogruluk || 30 }, timestamp: t });
      izdenGecis();
    } else if (CS.izle && (!CS.uzakT || t - CS.uzakT > 30000)) {
      lastFix = [j.lat, j.lon];
      lastFixT = t;
      speed = izHiz;
      const r_ = project(lastFix);
      if (r_.off < 40000 && r_.d > prog) prog = r_.d;
      CS.taban = { p: prog, t, sp: izHiz };
      RC.cizgi = '';
      render(false);
      kmtYaz();
      const el = $('kmtSon');
      if (el) {
        el.textContent = 'Son konum (arka plan): saat ' + hm(t) + ' (' + Math.max(0, Math.round((Date.now() - t) / 60000)) + ' dk önce)';
      }
    }
  } catch (e) {}
}
setInterval(() => {
  if (!document.hidden && (watchId != null || CS.izle)) izciOku();
}, 15000);
setInterval(() => {
  if (!document.hidden && watchId != null) sbKonumOku();
}, 20000);
setTimeout(izciOku, 6000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') setTimeout(izciOku, 800);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (watchId != null || CS.izle))
    setTimeout(() => havaGetir(Date.now() - havaT > 2 * 60000), 3000);
});
async function izciAc() {
  const z = await izciKimlik();
  if (!z) {
    toast('Kurulum bilgisi yok');
    return;
  }
  $('izId').textContent = z.id;
  $('izUrl').textContent = IZCI_URL;
  $('izOto').href =
    'org.traccar.client://config?url=' +
    encodeURIComponent(IZCI_URL) +
    '&id=' +
    encodeURIComponent(z.id) +
    '&interval=10&distance=50&accuracy=high&buffer=true';
  $('ovIzci').classList.add('open');
  $('ovMenu').classList.remove('open');
  izciOku();
}
async function kopya(t) {
  try {
    await navigator.clipboard.writeText(t);
    toast('Kopyalandı');
  } catch (e) {
    toast('Basılı tutup kopyalayın');
  }
}
$('bIzci').onclick = izciAc;
$('bIzl').onclick = izlAc;
$('izlKapat').onclick = () => $('ovIzl').classList.remove('open');
$('kimDegis').onclick = hesapCikis;
$('hsGiris').onclick = () => hesapIslem('giris');
$('hsKayit').onclick = () => hesapIslem('kayit');
$('hsGoster').onclick = () => {
  const g = $('hsSifre').type === 'password';
  $('hsSifre').type = $('hsSifre2').type = g ? 'text' : 'password';
  $('hsGoster').textContent = g ? '🙈 Gizle' : '👁 Göster';
};
$('hsKapat').onclick = () => {
  if (hesapVar()) $('ovHesap').classList.remove('open');
};
$('hsSifre').onkeydown = e => {
  if (e.key === 'Enter') hesapIslem(HS_MOD === 'kayit' ? 'kayit' : 'giris');
};
function hesapIlk() {
  if (!(CFG && CFG.c) || $('kur').classList.contains('open')) return;
  const h = store.get('it_hesap');
  if (!h || !h.c) {
    if (!$('ovHesap').classList.contains('open')) hesapAc();
    return;
  }
  if (document.querySelector('.ov.open')) return;
  if (!store.get('it_oturum') && !CS.oturumSoruldu) {
    CS.oturumSoruldu = 1;
    $('hsAd').value = h.ad;
    hesapAc();
    $('hsDur').textContent = 'Güvenlik güncellemesi: şifrenizi bir kez girip Giriş yap’a basın.';
  }
}
setTimeout(hesapIlk, 1500);
setInterval(hesapIlk, 4000);
$('izKapat').onclick = () => $('ovIzci').classList.remove('open');
$('izIdK').onclick = () => kopya($('izId').textContent);
$('izUrlK').onclick = () => kopya($('izUrl').textContent);

function izlemeDurdur() {
  clearInterval(CS.sbPoll);
  document.body.classList.remove('komutan');
  $('kmt').hidden = true;
  $('bMenu').before($('bIzle'));
  if (CS.es) {
    CS.es.close();
    CS.es = null;
  }
  CS.izle = false;
  store.set('it_izle', 0);
  $('bIzle').querySelector('span').textContent = 'Uzaktan İzle';
  $('bIzle').classList.remove('on');
  if (watchId == null) $('gps').className = 'dot';
}
