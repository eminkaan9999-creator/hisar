/* ===== Örnek sürüşün temeli (v278) =====
   Masa başında, araç yola çıkmadan uygulamayı yoldaymış gibi gösterir (gösterim, eğitim). Çalışan, uygulamanın kendisidir; bu açılışta yalnız
   dört şey değişir, öbür dosyalar bunu bilmez:
     kayıtlar  localStorage'ın yerine bellekte duran bir kopya gelir; mesaj, geçmiş ve bildirim depoları boş eşleridir. Gerçek kayıtlara
               yazılmaz: örnek biterken geri konacak bir şey yoktur, uygulama o sırada kapanırsa da kayıp olmaz.
     saat      Date ileri alınabilir (ORN.kay, "İlerlet"): geçiş saatleri, rapor ve not birbirini tutar.
     konum     navigator.geolocation güzergahta yürüyen örnek aracı verir (398), telefonun konumu hiç okunmaz.
     bağlantı  veri sunucusuna istek çıkmaz (sablon.html, 015); kurulum paylaşımsız gibi davranır (PAYSIZ, 010).
   sessionStorage'daki it_ornek ile açılır ({ t: en son çalıştığı an, h: adresin eki }); "Bitir"le, uygulama kapanınca ya da unutulunca biter
   (398 ornekUnutuldu). Örneğin içinde uygulama yeniden açılırsa (hızlı konvoy kurulunca açılır) kopya it_ornekDepo'dan sürer. Harita ve ses dosyaları gerçek depolarında durur. */
const ORN = { kay: 0, hizli: 0, ara: 0, son: null, W: new Map(), no: 0, bitti: 0, depo: null },
  ORN_DEPO = ['hisar-mesaj', 'hisar-gecmis', 'hisar-bildirim'];
// Örnek, yola çıkılmamış bir telefonda açılır: süren ya da biten intikalin izi kopyaya alınmaz (görünüm, ses, araç, hesap ve güzergah alınır)
const ORN_IZ =
  /^it_(s_|iz_|son_|etl_|kat_|tn2_|gecmis_|arsiv|takip|basT|sonFix|sonGM|aracAktif|aracBas|aracDonus|aracSon|izle|canli|yt$|ytSon|ycn|onIz|ucHayir|gizliHaber|gz|hz(Kuyruk|Acik|Bil|Gor)|gc|kapaliArac|surus|hizli|kd(Uy|Ol)|not|nb|dz|pl|bitenPlan|hatirlat|red|temizle|cagri|onerG|taslak|msj|bdQ|kb)/;
// Telefonda yüklü güzergah yoksa kullanılan yol (il ve ilçe merkezlerindeki herkese açık yerler)
const ORN_YOL = [
  ['YÇN', 'YBN', 'Bursa', '', 40.19559, 29.05996, ''],
  ['YKN-1', 'YKN-2', 'Karacabey', '', 40.21471, 28.36036, ''],
  ['YKN-2', 'YKN-1', 'Susurluk', '', 39.91367, 28.15785, ''],
  ['YBN', 'YÇN', 'Balıkesir', '', 39.64917, 27.88611, '']
];
// Gerçek kayıtların kopyası; kurulum ve güzergah örneğe hazırlanır
function ornekKopya(D, L) {
  for (let i = 0; i < L.length; i++) {
    const k = L.key(i);
    if (k && !(k.startsWith('it_') && ORN_IZ.test(k))) D[k] = L.getItem(k);
  }
  let c = null;
  try {
    c = JSON.parse(D.it_cfg || 'null');
  } catch (_) {}
  c = c || { u: '', n: {} };
  const sil = JSON.parse(L.getItem('it_gzSil') || 'null'),
    P = Array.isArray(c.p) ? c.p : [];
  // güzergah yok ya da silinmiş (155 gzSilAnah)
  if (P.length < 2 || sil === (+c.pv || 0) + ':' + P.length + ':' + (P[P.length - 1][2] || '')) {
    c.p = JSON.parse(JSON.stringify(ORN_YOL));
    c.po = undefined;
    c.pv = 1;
    D.it_yon = '"G"';
  }
  c.i = {};
  // notta araç yoksa örnek araç otobüstür (js/531; tipi bilinmeyen aracın hız sınıfı da budur): haritada, listelerde resmiyle görünsün
  if (!D.it_arac && !D.it_aracim && !((c.n && c.n.arac) || []).some(a => a && (a.plaka || a.tip || a.kom)))
    D.it_aracim = JSON.stringify({ i: -1, p: '', t: 'Otobüs', im: '', an: 1 });
  if (c.n) c.n.tG = c.n.tD = '';
  if (c.sb) c.sb.tG = c.sb.tD = '';
  D.it_cfg = JSON.stringify(c);
  // bir kez sorulan, söylenen şeyler örnekte sorulmaz
  Object.assign(D, { it_konumIzin: '1', it_konumOn: '1', it_ekranSoz: '3', it_aracimSor: '"*"', it_izle: '0', it_kucuk: '0' });
}
function ornekKur() {
  const gercek = window.localStorage,
    var_ = (o, k) => Object.prototype.hasOwnProperty.call(o, k),
    D = Object.create({
      getItem(k) {
        return var_(this, k) ? this[k] : null;
      },
      setItem(k, v) {
        this[k] = String(v);
      },
      removeItem(k) {
        delete this[k];
      },
      key(i) {
        return Object.keys(this)[i] || null;
      },
      clear() {
        Object.keys(this).forEach(k => delete this[k]);
      },
      get length() {
        return Object.keys(this).length;
      }
    });
  let surer = null;
  try {
    surer = JSON.parse(sessionStorage.getItem('it_ornekDepo') || 'null');
  } catch (_) {}
  if (surer) {
    Object.assign(D, surer.D);
    ORN.kay = surer.kay || 0;
    ORN.son = surer.son; // araç bıraktığı yerdedir
  } else ornekKopya(D, gercek);
  Object.defineProperty(window, 'localStorage', { value: D, configurable: true });
  if (window.localStorage !== D) throw new Error('kayıtlar ayrılamadı');
  ORN.depo = D;
  addEventListener('pagehide', () => {
    if (ORN.bitti) return;
    try {
      sessionStorage.setItem('it_ornekDepo', JSON.stringify({ kay: ORN.kay, son: ORN.son && { ...ORN.son, v: 0 }, D }));
    } catch (_) {}
  });

  // depolar
  if (window.IDBFactory) {
    const ac = IDBFactory.prototype.open;
    if (!surer) ORN_DEPO.forEach(a => indexedDB.deleteDatabase(a + '-ornek'));
    IDBFactory.prototype.open = function (ad, n) {
      return ac.call(this, ORN_DEPO.includes(ad) ? ad + '-ornek' : ad, n);
    };
  }

  // saat
  const G = window.Date,
    S = function (...a) {
      const t = G.now() + ORN.kay;
      return new.target ? Reflect.construct(G, a.length ? a : [t], new.target) : new G(t).toString();
    };
  S.prototype = G.prototype;
  S.now = () => G.now() + ORN.kay;
  S.parse = G.parse;
  S.UTC = G.UTC;
  window.Date = S;

  // konum
  const bekleyen = [],
    K = {
      watchPosition(iyi) {
        const no = ++ORN.no;
        ORN.W.set(no, iyi);
        setTimeout(() => ORN.son && ORN.W.get(no) === iyi && iyi(ornekKonum()), 0);
        return no;
      },
      clearWatch(no) {
        ORN.W.delete(no);
      },
      getCurrentPosition(iyi) {
        if (ORN.son) setTimeout(() => iyi(ornekKonum()), 0);
        else bekleyen.push(iyi);
      }
    };
  ORN.bekleyen = bekleyen;
  Object.defineProperty(navigator, 'geolocation', { value: K, configurable: true });
  if (navigator.geolocation !== K) throw new Error('konum ayrılamadı');
  const P = navigator.permissions,
    sor = P && P.query && P.query.bind(P);
  if (sor) P.query = o => (o && o.name === 'geolocation' ? Promise.resolve({ state: 'granted', onchange: null }) : sor(o));
}
// Gerçek kayıtlara dokunan iş (silme, çıkış, kapalı intikal) örnek sürüşte yapılmaz
function ornekteyse() {
  if (ORNEK) toast('Önce örnek sürüşü bitirin');
  return !!ORNEK;
}
// Örnek aracın şimdiki yeri, telefonun verdiği biçimde
function ornekKonum() {
  const s = ORN.son;
  return {
    coords: {
      latitude: s.ll[0],
      longitude: s.ll[1],
      accuracy: 6,
      altitude: null,
      altitudeAccuracy: null,
      heading: s.v > 0.5 ? s.yon : null,
      speed: s.v
    },
    timestamp: Date.now()
  };
}
// Araç yürüdü (398): konumu bekleyen ve izleyen herkese verilir
function ornekVer(ll, v, yon) {
  ORN.son = { ll, v, yon };
  const p = ornekKonum();
  ORN.bekleyen.splice(0).forEach(f => f(p));
  [...ORN.W.values()].forEach(f => f(p));
}
if (ORNEK)
  try {
    ornekKur();
  } catch (e) {
    /* telefon kayıtları ya da konumu ayırmaya izin vermiyor: gerçek kayıtlarla örnek gösterilmez, uygulama olağan hâliyle yeniden açılır */
    sessionStorage.removeItem('it_ornek');
    sessionStorage.setItem('it_ornekYok', '1');
    location.reload();
    throw e;
  }
else
  try {
    // biten örneğin boş depoları silinir
    ORN.bitti = +sessionStorage.getItem('it_ornekBitti') || 0;
    if (ORN.bitti) {
      sessionStorage.removeItem('it_ornekBitti');
      ORN_DEPO.forEach(a => indexedDB.deleteDatabase(a + '-ornek'));
    }
  } catch (_) {}
