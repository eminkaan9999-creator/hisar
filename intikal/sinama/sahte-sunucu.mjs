// HİSAR İntikal – Playwright sınamaları için BELLEK İÇİ SAHTE SUNUCU
//
// Kendi sunucumuzun (depo.hisar2024.com, hisar-uygulamalar deposunda karo.php) davranışını ağ olmadan taklit eder.
// Bağımlılık yok: yalnız Node yerleşikleri. Playwright'a `bagla()` ile bağlanır; `isle()` ise
// taşıyıcıdan bağımsızdır (tarayıcı olmadan da çağrılabilir: `await sunucu.isle({ yontem, url, govde })`).
//
// Taklit edilenler (depo.hisar2024.com/intikal/api/<iş>; "hesap" ve "kur" dışında her istek "X-Hisar" oturumu ister)
//   konum   GET: satır okuma (kanal=eq.…|like.…, select, t=gt.…, order, limit) · POST: yaz · sil (yazanın silme anahtarıyla) ·
//           kurucu silmesi (tek satır / hepsi)
//   hesap   durum · birlik · profil · ayarKaydet · liste · karar · kayit · giris · sarKaydet
//   kur     birlik · kayit · giris   (kurulum kodu olmadan başvuru / giriş)
//   bildir  abone · bildirim gönderme (bellekte biriktirilir: sunucu.bildirimler)
//   havatr  Türkiye'nin hava tablosu (istek konum taşımaz)
// Eski sunucu (*.supabase.co) 1 Ocak 2027'de telefonlara kapandı: burada da her isteği 503 ile geri çevrilir ve kayda "eski" diye geçer;
// uygulama oraya istek gönderirse koşu düşer (dunya.mjs).
// Ayrıca üçüncü taraf servisler (karo, OSRM, Open-Meteo, Nominatim, Photon, Overpass, ntfy) için küçük sahteler;
// isteğe bağlı ağ kitaplıkları (doğal ses, PDF) bilerek kesilir, tanınmayan her dış istek engellenir ve kayda geçer.
//
// Bu dosya gerçek sunucu kodunun kopyası DEĞİLDİR; yanıt biçimleri (alan adları, durum kodları, hata metinleri)
// gerçek kaynakla karşılaştırılarak yeniden yazılmıştır. Bilinen farklar README.md'de.

import { createDecipheriv, createECDH, createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { deflateSync } from 'node:zlib';

// ─────────────────────────────────────────── yardımcılar ───────────────────────────────────────────

export const sha256hex = t => createHash('sha256').update(String(t), 'utf8').digest('hex');
const ABC36 = '0123456789abcdefghijklmnopqrstuvwxyz';
const rastgele = n => Array.from(randomBytes(n), b => ABC36[b % 36]).join('');
const zamanYaz = ms => new Date(ms).toISOString().replace('Z', '+00:00'); // satırların zaman yazımı
const duzYazi = (v, n = 150) => String(v || '').trim().replace(/\s+/g, ' ').slice(0, n);
const kopya = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
const ON_DAKIKA = 10 * 60000;

const CORS_TEMEL = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-hisar'
};
const CORS_POST = { ...CORS_TEMEL, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
/** veri sunucusunun adı ve kapanan eskisi */
const SUNUCU_AD = 'depo.hisar2024.com';
const ESKI_AD = /\.supabase\.co$/i;
/** JSON yanıt */
const J = (o, durum = 200, cors = CORS_POST) => ({ durum, basliklar: { ...cors, 'Content-Type': 'application/json' }, govde: JSON.stringify(o), json: o });
/** düz metin yanıt (gerçek işlevlerin "eksik" / "yetkisiz" / "ok" / "hata" yanıtları) */
const M = (metin, durum = 200, cors = CORS_POST) => ({ durum, basliklar: { ...cors, 'Content-Type': 'text/plain;charset=UTF-8' }, govde: metin });

// ─────────────────────────────────── birlik yapısı, görev seviyeleri, ad kuralları ───────────────────────────────────

export const VARSAYILAN_BIRLIK = {
  tabur: 'Tabur',
  bolukler: [
    { ad: 'Tabur Karargâhı', takimlar: ['Karargâh'] },
    ...['Karargâh ve Destek Bölüğü', "1'inci Bölük", "2'nci Bölük", "3'üncü Bölük"].map(ad => ({
      ad,
      takimlar: ['Bölük Karargâhı', "1'inci Takım", "2'nci Takım", "3'üncü Takım"]
    }))
  ]
};
/** yönetici görevleri ve seviyeleri (5: tüm tabur, 4-3: kendi bölüğü, 2: kendi takımı) */
export const GOREV_SEVIYE = { 'Tabur Komutanı': 5, 'Bölük Komutanı': 4, 'Bölük Astsubayı': 3, 'Takım Komutanı': 2 };
const SUBAY_KALIBI = /(^|[.\s])(Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Astsb[^ ]*)\./i;
const HARF2 = /[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/;
const C_KODU = /^[0-9a-z]{6}$/;

/** subay ya da astsubay mı: profili varsa sınıf+rütbeden, yoksa görünen addan anlaşılır */
export function subayMi(x) {
  const metin = x && x.profil ? (x.profil.sinif || '') + x.profil.rutbe + ' x' : (x && x.ad) || '';
  return SUBAY_KALIBI.test(String(metin));
}
const yoneticiGorevi = x => (subayMi(x) ? GOREV_SEVIYE[x && x.profil && x.profil.gorev] || 0 : 0);
const seviye = x => (x && x.kurucu ? 9 : yoneticiGorevi(x) || (x && x.yetkili ? 4 : 1));
/** `yonetici`, `hedef` personeli görebilir/yönetebilir mi (profilsiz eski yetkililer tüm birliği görür) */
function kapsamda(yonetici, hedef) {
  if (yonetici.kurucu) return true;
  const s = subayMi(yonetici) ? GOREV_SEVIYE[yonetici.profil && yonetici.profil.gorev] : 0;
  if (!s || s >= 5) return true;
  const hp = hedef.profil || {};
  const ayniBoluk = !!yonetici.profil.bl && hp.bl === yonetici.profil.bl;
  return s >= 3 ? ayniBoluk : ayniBoluk && hp.tk === yonetici.profil.tk;
}
/** bildirimlerde komuta zinciri: yönetici `y`, verilen birimdeki personelin üstü mü */
function zincirde(y, birim) {
  if (y.kurucu) return true;
  if (!y.yetkili || !subayMi(y)) return false;
  const s = GOREV_SEVIYE[y.profil && y.profil.gorev] || 0;
  if (!s || s >= 5) return true;
  if (!birim || !birim.bl) return false;
  return s >= 3 ? y.profil.bl === birim.bl : y.profil.bl === birim.bl && y.profil.tk === birim.tk;
}
function profilTemizle(p) {
  const t = (v, n = 80) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
  p = p || {};
  return { rutbe: t(p.rutbe, 30), sinif: t(p.sinif, 20), adi: t(p.adi, 60), soyadi: t(p.soyadi, 60), bl: t(p.bl), tk: t(p.tk), gorev: t(p.gorev, 60) };
}

// ─────────────────────────────────────────── SahteSunucu ───────────────────────────────────────────

/** [[boylam, enlem], …] → Google "polyline" (5 ondalık) */
function cizgiKodla(L) {
  let o = '', a = 0, b = 0;
  const y = n => {
    for (n = n < 0 ? ~(n << 1) : n << 1; n >= 32; n >>= 5) o += String.fromCharCode((32 | (n & 31)) + 63);
    o += String.fromCharCode(n + 63);
  };
  for (const [bo, en] of L) {
    const e = Math.round(en * 1e5), l = Math.round(bo * 1e5);
    y(e - a); y(l - b);
    a = e; b = l;
  }
  return o;
}

export class SahteSunucu {
  /**
   * @param {object} [secenekler]
   * @param {string}  [secenekler.anaKanal]        "kur" işlevinin sabit kanalı (gerçekte birliğin kanalı). `anaKanalAyarla()` ile de verilir.
   * @param {boolean} [secenekler.ilkHesapKurucu]  true: bir kanalda açılan İLK hesap kendiliğinden kurucu + onaylı olur (gerçekte kurucu elle atanır).
   * @param {number}  [secenekler.pbkdf2Tur]       sunucu tarafı PBKDF2 tur sayısı (gerçek: 100000).
   * @param {boolean} [secenekler.otoAbone]        true: açılan her hesaba kendiliğinden bir bildirim abonesi bağlanır (başsız tarayıcıda Web Push
   *                                               aboneliği kurulamadığı için; `sunucu.bildirimler[].alicilar` böylece kimin bildirim alacağını gösterir).
   * @param {number}  [secenekler.gecikme]         her yanıta eklenen yapay gecikme (ms).
   * @param {object}  [secenekler.dis]             üçüncü taraf sahtelerinin ayarları (bkz. DisDunya)
   */
  constructor(secenekler = {}) {
    this.secenekler = { anaKanal: null, ilkHesapKurucu: false, otoAbone: false, pbkdf2Tur: 100000, gecikme: 0, ...secenekler };
    /** ad denetiminde reddedilen yer tutucu sözcükler (gerçek sunucu bunlara ek olarak küfür/hakaret sözcüklerini de reddeder) */
    this.yasakAdlar = new Set(['test', 'deneme', 'admin', 'asd', 'asdf', 'asdasd', 'qwe', 'qwerty', 'xxx', 'abc', 'yok', 'bilinmiyor', 'misafir', 'anonim', 'kullanici', 'kullanıcı', 'isimsiz', 'adsiz', 'adsız', 'lol']);
    this.dis = new DisDunya(secenekler.dis);
    this.dis.saat = () => this._an(); // ntfy iletisi de sunucunun saatiyle damgalanır
    this._dinleyiciler = new Set();
    this._baglantiNo = 0;
    this.sifirla();
  }

  /** Bütün tabloları, istek kaydını, bildirimleri, arızaları ve üçüncü taraf durumunu ilk hâline döndürür. */
  sifirla() {
    this.tablo = {
      konum: new Map(), // anahtar: kanal+ek → { kanal, veri, t, sil_h }
      hesap: [], // { id, kanal, ad, ad_k, c, salt, hash, pub, gizli, hata, hata_t, olusturma, son_giris, kurucu, oturum[], onay, onay_t, onaylayan, yetkili, profil }
      push_abone: [], // { id, kanal, endpoint, p256dh, auth, olusturma, c }
      ayar: new Map() // kanal → { kanal, veri, t }
    };
    /** gelen her isteğin özeti (bkz. istekBul) */
    this.istekler = [];
    /** "gönderilen" bildirimler: { zaman, kaynak, kanal, baslik, metin, hedef, haric, alicilar[], gonderildi } */
    this.bildirimler = [];
    /** sahte sunucunun fark ettiği tuhaflıklar (taklit edilmeyen yol, ayarlanmamış ana kanal …) */
    this.uyarilar = [];
    /** kısa kurulum linkleri: 8 haneli kimlik → şifreli kurulum metni (uygulamanın `k/<kimlik>.txt` isteğine verilir) */
    this.kisaLinkler = new Map();
    this.anaKanal = this.secenekler.anaKanal || null;
    /** true: birliğin kurulumu dışındaki kanallar geri çevrilir (gerçeği hep böyledir; ikinci bir kurulumla koşan akışlar için kapalı) */
    this.kanalSiki = false;
    /** kanal → grup anahtarı: şifreli gelen bildirim metni sınamada okunabilsin (dunya.mjs kurulumTanit) */
    this.bildirimAnahtari = new Map();
    this.gecikme = this.secenekler.gecikme || 0;
    /** hava tablosundaki (havatr) yakın meydanlar: [enlem, boylam]; bkz. meydanKoy */
    this.meydanlar = [];
    this._sayac = { hesap: 0, abone: 0, istek: 0 };
    this._sonAn = 0;
    this._arizalar = [];
    this.dis.sifirla();
    this._haberVer();
    return this;
  }

  // ───────────── saat ─────────────
  /** satır zaman damgaları için kesin artan milisaniye (aynı milisaniyede iki yazma sıralamayı bozmasın) */
  _an() {
    const s = Math.max(Date.now(), this._sonAn + 1);
    this._sonAn = s;
    return s;
  }

  // ───────────── sınama tarafı: kurulum ve tohumlama ─────────────

  /** "kur" işlevinin (kurulum kodu olmadan başvuru/giriş) kullanacağı kanal. */
  anaKanalAyarla(kanal) {
    this.anaKanal = kanal;
    return this;
  }
  /** Onaylı hesaba "kur" girişinde verilecek kısa kurulum kodu (`<8 onaltılık>.<anahtar>`); gerçekte veritabanına elle yazılır. */
  kurulumKoduAyarla(kanal, kod) {
    const ay = this.tablo.ayar.get(kanal) || { kanal, veri: {}, t: zamanYaz(this._an()) };
    ay.veri = { ...ay.veri, kurulum: kod };
    this.tablo.ayar.set(kanal, ay);
    return this;
  }
  /** Kısa kurulum linkinin şifreli dosyası; `bagla()` bunu uygulamanın `k/<kimlik>.txt` isteğine verir. */
  kisaLinkEkle(kimlik, sifreliMetin) {
    this.kisaLinkler.set(kimlik, sifreliMetin);
    return this;
  }
  ayar(kanal) {
    const a = this.tablo.ayar.get(kanal);
    return a ? a.veri : null;
  }
  ayarYaz(kanal, veri) {
    const eski = this.tablo.ayar.get(kanal);
    this.tablo.ayar.set(kanal, { kanal, veri: { ...(eski ? eski.veri : {}), ...veri }, t: zamanYaz(this._an()) });
    return this;
  }

  /** Bir kanalın hesap satırları (canlı nesneler; sınamada doğrudan değiştirilebilir). */
  hesaplar(kanal) {
    return this.tablo.hesap.filter(h => !kanal || h.kanal === kanal);
  }
  /** Hesabı kodundan (c), giriş adından ya da görünen adının bir parçasından bulur. */
  hesapBul(kanal, adVeyaC) {
    const a = String(adVeyaC || '');
    const kucuk = a.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr');
    const L = this.hesaplar(kanal);
    return L.find(h => h.c === a) || L.find(h => h.ad_k === kucuk) || L.find(h => h.ad.toLocaleLowerCase('tr').includes(kucuk)) || null;
  }
  /**
   * Veritabanına doğrudan hesap ekler (arayüzden kayıt akışını atlamak isteyen sınamalar için).
   * `dogrula` verilirse o şifre doğrulamasıyla giriş de yapılabilir; verilmezse hesap yalnız dönen oturumla kullanılır.
   * @returns {{ c: string, ad: string, oturum: string, satir: object }}
   */
  hesapEkle({ kanal, ad, giris, c, profil = null, kurucu = false, yetkili = false, onay = 'onayli', pub = null, gizli = null, dogrula = null }) {
    if (typeof kanal !== 'string' || kanal.length < 24) throw new Error('hesapEkle: kanal gerekli (24 onaltılık hane)');
    ad = duzYazi(ad);
    const ad_k = (duzYazi(giris) || ad).toLocaleLowerCase('tr');
    if (this.tablo.hesap.some(h => h.kanal === kanal && h.ad_k === ad_k)) throw new Error('hesapEkle: bu adla hesap zaten var: ' + ad_k);
    c = c || this._yeniC();
    if (!C_KODU.test(c) || this.tablo.hesap.some(h => h.c === c)) throw new Error('hesapEkle: c kodu geçersiz ya da kullanımda: ' + c);
    const salt = rastgele(24);
    const hash = dogrula ? this._pbkdf2(dogrula, salt) : rastgele(64);
    const an = this._an();
    const satir = {
      id: ++this._sayac.hesap, kanal, ad, ad_k, c, salt, hash, pub, gizli, hata: 0, hata_t: null, olusturma: zamanYaz(an), son_giris: zamanYaz(an),
      kurucu: !!kurucu, oturum: [], onay, onay_t: onay === 'bekliyor' ? null : zamanYaz(an), onaylayan: null, yetkili: !!yetkili, profil: profil ? profilTemizle(profil) : null
    };
    this.tablo.hesap.push(satir);
    if (this.secenekler.otoAbone) this.aboneEkle({ kanal, c });
    const oturum = this._oturumAc(satir);
    this._haberVer();
    return { c, ad, oturum, satir };
  }
  /** Bir hesabı kurucu yapar ve onaylar — gerçekte geliştiricinin veritabanında elle yaptığı işlem. */
  kurucuAta(kanal, adVeyaC) {
    const h = this.hesapBul(kanal, adVeyaC);
    if (!h) throw new Error('kurucuAta: hesap bulunamadı: ' + adVeyaC);
    Object.assign(h, { kurucu: true, onay: 'onayli', onay_t: zamanYaz(this._an()) });
    this._haberVer();
    return h;
  }
  /** Hesabın onay durumunu doğrudan değiştirir ('onayli' | 'red' | 'bekliyor'); arayüzdeki onay akışını atlamak için. */
  onayAyarla(kanal, adVeyaC, onay = 'onayli') {
    const h = this.hesapBul(kanal, adVeyaC);
    if (!h) throw new Error('onayAyarla: hesap bulunamadı: ' + adVeyaC);
    Object.assign(h, { onay, onay_t: zamanYaz(this._an()) });
    if (onay === 'red') Object.assign(h, { oturum: [], yetkili: false });
    if (onay === 'onayli' && yoneticiGorevi(h)) h.yetkili = true;
    this._haberVer();
    return h;
  }
  /** Bildirim abonesi ekler (başsız tarayıcıda gerçek Web Push aboneliği kurulamaz). `olu: true` → gönderimde 410 almış gibi silinir. */
  aboneEkle({ kanal, c = null, endpoint, p256dh = 'sahte-p256dh', auth = 'sahte-auth', olu = false }) {
    const satir = { id: ++this._sayac.abone, kanal, endpoint: endpoint || 'https://push.sahte.invalid/' + rastgele(16), p256dh, auth, olusturma: zamanYaz(this._an()), c };
    if (olu) Object.defineProperty(satir, '_olu', { value: true, enumerable: false });
    this.tablo.push_abone.push(satir);
    return satir;
  }

  // ───────────── sınama tarafı: durumu okuma ─────────────

  /** `konum` tablosunun tek satırı: kanal + ek ('' ana konum, 'g' güzergah, 'c<id>' mesaj, 'v<c>' araç …). */
  satir(kanal, ek = '') {
    return this.tablo.konum.get(kanal + ek) || null;
  }
  /** Kanalın, eki verilen önekle başlayan satırları (ör. 'c' → mesajlar, 'v' → araçlar, '' → hepsi). */
  satirlar(kanal, onek = '') {
    const bas = kanal + onek;
    return [...this.tablo.konum.values()].filter(s => s.kanal.startsWith(bas)).map(s => ({ ...s, ek: s.kanal.slice(kanal.length) }));
  }
  /** Bugüne dek kullanılmış kanallar (istek kaydından ve tablolardan). */
  kanallar() {
    const K = new Set();
    for (const s of this.tablo.konum.values()) K.add(s.kanal.slice(0, 24));
    for (const h of this.tablo.hesap) K.add(h.kanal);
    return [...K];
  }

  /**
   * İstek kaydında arama. Süzgeç alanları: tur ('islev' | 'rest' | 'dis'), ad (işlev/tablo/sunucu adı), islem, kanal, ek (tam eş ya da RegExp),
   * telefon, durum; ya da doğrudan bir işlev (kayıt → boolean).
   */
  istekBul(suzgec = {}) {
    if (typeof suzgec === 'function') return this.istekler.filter(suzgec);
    const uyar = (deger, beklenen) => beklenen === undefined || (beklenen instanceof RegExp ? beklenen.test(String(deger ?? '')) : deger === beklenen);
    return this.istekler.filter(k => ['tur', 'ad', 'islem', 'kanal', 'ek', 'telefon', 'durum', 'yontem'].every(a => uyar(k[a], suzgec[a])));
  }
  istekSay(suzgec) {
    return this.istekBul(suzgec).length;
  }
  sonIstek(suzgec) {
    const L = this.istekBul(suzgec);
    return L[L.length - 1] || null;
  }

  /**
   * Bir koşul doğru olana dek bekler. Koşul her istekten sonra (ve en geç 250 ms'de bir) yeniden sınanır; doğrumsu ilk değer döner.
   * @param {() => any} kosul
   * @param {{ zamanAsimi?: number, aciklama?: string }} [sec]
   */
  bekle(kosul, { zamanAsimi = 15000, aciklama = '' } = {}) {
    return new Promise((coz, red) => {
      let bitti = false, sayac = null, sure = null;
      const bitir = (f, v) => {
        if (bitti) return;
        bitti = true;
        this._dinleyiciler.delete(dene);
        clearInterval(sayac);
        clearTimeout(sure);
        f(v);
      };
      const dene = () => {
        let v;
        try {
          v = kosul();
        } catch (e) {
          return bitir(red, e);
        }
        if (v) bitir(coz, v);
      };
      this._dinleyiciler.add(dene);
      sayac = setInterval(dene, 250);
      sure = setTimeout(() => {
        const son = this.istekler.slice(-12).map(k => '   ' + istekOzeti(k)).join('\n');
        bitir(red, new Error('sunucu.bekle zaman aşımı (' + zamanAsimi + ' ms)' + (aciklama ? ': ' + aciklama : '') + '\n  son istekler:\n' + (son || '   (yok)')));
      }, zamanAsimi);
      dene();
    });
  }
  _haberVer() {
    for (const d of [...this._dinleyiciler]) d();
  }

  /**
   * Arıza enjekte eder: süzgece uyan sonraki `kez` istek, verilen durum/gövdeyle yanıtlanır ya da (`kes: true`) ağ hatasıyla kesilir.
   * @param {{ tur?: string, ad?: string, islem?: string, kez?: number, durum?: number, govde?: any, kes?: boolean, gecikme?: number, bekle?: Promise<void> }} tanim
   * @returns {{ kaldir: () => void, kalan: () => number }}
   */
  ariza(tanim) {
    const a = { kez: 1, ...tanim };
    this._arizalar.push(a);
    return { kaldir: () => (this._arizalar = this._arizalar.filter(x => x !== a)), kalan: () => a.kez };
  }

  /** Hata ayıklama için kısa durum dökümü. */
  ozet() {
    const t = this.tablo;
    const satirTur = {};
    for (const s of t.konum.values()) {
      const ek = s.kanal.slice(24);
      const tur = ek === '' ? '(konum)' : ek.replace(/^dn/, 'dn·').replace(/^(dn·)?([a-z]).*$/, '$1$2');
      satirTur[tur] = (satirTur[tur] || 0) + 1;
    }
    return [
      'konum satırları: ' + (Object.entries(satirTur).map(([k, n]) => k + '×' + n).join(' ') || '–'),
      'hesaplar: ' + (t.hesap.map(h => h.ad + ' [' + h.c + (h.kurucu ? ' kurucu' : '') + (h.yetkili ? ' yetkili' : '') + ' ' + h.onay + ']').join(', ') || '–'),
      'aboneler: ' + t.push_abone.length + ' · bildirimler: ' + this.bildirimler.length + ' · istekler: ' + this.istekler.length + ' · uyarılar: ' + this.uyarilar.length
    ].join('\n');
  }

  // ───────────── çekirdek: HTTP benzeri giriş ─────────────

  /**
   * Bir isteği işler. Taşıyıcıdan bağımsızdır.
   * @param {{ yontem?: string, url: string|URL, basliklar?: object, govde?: string|null, telefon?: string }} istek
   * @returns {Promise<{ durum: number, basliklar: object, govde: string, kes?: boolean }>}
   */
  async isle(istek) {
    const bas = Date.now();
    const yontem = String(istek.yontem || 'GET').toUpperCase();
    const url = istek.url instanceof URL ? istek.url : new URL(istek.url);
    const basliklar = {};
    for (const [k, v] of Object.entries(istek.basliklar || {})) basliklar[k.toLowerCase()] = v;
    const govde = istek.govde == null ? '' : String(istek.govde);
    const kayit = { no: ++this._sayac.istek, zaman: bas, telefon: istek.telefon || null, tur: 'diger', ad: '', islem: '', kanal: null, ek: null, yontem, yol: url.pathname + url.search, durum: 0, ms: 0, govde: null, yanit: null };
    let y;
    const is = (/^\/intikal\/api\/([a-z]+)$/.exec(url.pathname) || [])[1];
    if (url.hostname !== SUNUCU_AD) {
      kayit.tur = 'eski';
      kayit.ad = url.pathname.split('/')[3] || url.pathname;
    } else if (is) {
      kayit.tur = is === 'konum' && yontem === 'GET' ? 'rest' : 'islev';
      kayit.ad = is;
    }
    try {
      if (kayit.tur === 'eski') y = J({ hata: 'Uygulamanın yeni sürümü gerekiyor. Uygulamayı kapatıp yeniden açın.', gecici: 1 }, yontem === 'OPTIONS' ? 200 : 503);
      else if (is) y = this._is(is, { yontem, url, basliklar, govde }, kayit);
      else {
        this._uyar('taklit edilmeyen sunucu yolu: ' + yontem + ' ' + url.pathname);
        y = J({ hata: 'yok' }, 404);
      }
    } catch (e) {
      this._uyar('sahte sunucu iç hatası (' + url.pathname + '): ' + ((e && e.stack) || e));
      y = J({ hata: 'sahte sunucu iç hatası: ' + ((e && e.message) || e) }, 500);
    }
    // arıza enjeksiyonu
    const a = this._arizalar.find(x => x.kez > 0 && ['tur', 'ad', 'islem'].every(k => x[k] === undefined || x[k] === kayit[k]));
    let bekleme = this.gecikme;
    if (a) {
      a.kez--;
      if (a.gecikme) bekleme += a.gecikme;
      if (a.bekle) await a.bekle; // verilen söz yerine gelene dek yanıt tutulur
      if (a.kes) y = { kes: true, durum: 0, basliklar: {}, govde: '' };
      else if (a.durum) y = typeof a.govde === 'string' ? M(a.govde, a.durum) : J(a.govde === undefined ? { hata: 'Sunucu hatası' } : a.govde, a.durum);
      kayit.ariza = true;
    }
    if (bekleme > 0) await new Promise(r => setTimeout(r, bekleme));
    kayit.durum = y.durum;
    kayit.ms = Date.now() - bas;
    kayit.yanit = y.json !== undefined ? y.json : y.govde && y.govde.length < 400 ? y.govde : null;
    this.istekler.push(kayit);
    this._haberVer();
    return { durum: y.durum, basliklar: y.basliklar, govde: y.govde, kes: !!y.kes };
  }
  _uyar(metin) {
    this.uyarilar.push(metin);
  }

  /* Gerçeğinde köprü, eski sunucuda kalmış hesabı telefonun ilk isteğinde alır; burada bütün hesaplar baştan vardır. Her okuma ve yazma onaylı
     hesabın oturumunu ister, "v"/"w" satırını yalnız sahibi yazar, reddedilen hesap o anda kesilir, silinen hesaba "sil" denir, kurulum hesabın
     açık anahtarıyla sarılı durur ("sar") */
  _is(ad, ist, kayit) {
    if (ist.yontem === 'OPTIONS') return M('', 204);
    if (ad === 'hazir') return J({ hisar: 1, v: 1, hazir: true, eksik: [] });
    const [c, o] = String(ist.basliklar['x-hisar'] || '').split('.'),
      h = this.tablo.hesap.find(x => x.c === c) || null,
      oturum = !!(h && o && h.oturum.includes(sha256hex(o))),
      siki = f => b => (this.kanalSiki && b.kanal && b.kanal !== this.anaKanal ? J({ hata: 'Yetkisiz' }, 403) : f(b));
    if (ad === 'hesap') return this._govdeli(ist, kayit, siki(b => this._kendiHesap(b, kayit, h, oturum)), () => J({ hata: 'Sunucu hatası' }, 500));
    if (ad === 'kur') return this._govdeli(ist, kayit, siki(b => this._kendiKur(b, kayit)), () => J({ hata: 'Sunucu hatası' }, 500));
    if (ad === 'uydu') return M('yok', 404);
    if (!['konum', 'bildir', 'havatr'].includes(ad)) {
      this._uyar('sunucuda olmayan iş: ' + ad);
      return J({ hata: 'yok' }, 404);
    }
    if (h && h.onay !== 'onayli') return J({ onay: h.onay }, 403);
    if (!oturum) return J({ oturum: 0 }, 401);
    if (ad === 'havatr') return this._havatr(ist, kayit);
    if (ad === 'konum' && ist.yontem === 'GET') return this._satirOku(ist, kayit);
    return this._govdeli(ist, kayit, b => {
      if (ad === 'bildir') {
        if (b.abone && b.p256dh && !this._aboneler(b.kanal).some(a => a.endpoint === b.endpoint)) this.aboneEkle({ ...b, c });
        return this._bildir(b.abone ? { ...b, c } : { ...b, ...this._bildirimAc(b) }, kayit);
      }
      const m = /^(?:dn)?[vw]([0-9a-z]{6})$/.exec(b.ek || '');
      if (!b.sil && m && m[1] !== c) return J({ hata: 'Bu kaydı yalnız sahibi yazar' }, 403);
      return this._konum(b, kayit);
    }, () => J({ hata: 'eksik' }, 400));
  }
  _kendiHesap(b, kayit, h, oturum) {
    const islem = b.islem,
      ek = x => ({ sar: x.sar ? 1 : 0, pub: x.pub ? 1 : 0 });
    if (islem === 'durum') {
      kayit.islem = 'durum';
      if (!h) return J({ yok: 1, sil: 1 });
      if (h.onay !== 'red' && !oturum) return J({ oturum: 0 }, 401);
      const y = this._hesap(b, kayit);
      if (!this._vapid) this._vapid = createECDH('prime256v1').generateKeys('base64url');
      return y.durum === 200 ? J({ ...y.json, ...ek(h), ...(h.onay === 'onayli' ? { bildirim: this._vapid, uydu: '99999999.sahte' } : {}) }) : y;
    }
    if (islem === 'sarKaydet') {
      kayit.islem = islem;
      if (!h || !oturum || h.onay !== 'onayli') return J({ hata: 'Oturum geçersiz', oturum: 0 }, 401);
      const hedef = b.hedef ? this._hesap1(h.kanal, b.hedef) : h;
      if (!hedef || typeof b.sar !== 'string' || (hedef !== h && !(h.kurucu || h.yetkili))) return J({ hata: 'eksik' }, 400);
      hedef.sar = b.sar;
      if (hedef === h && b.pub) h.pub = b.pub;
      return J({ tamam: 1 });
    }
    const y = this._hesap(b, kayit);
    if (y.durum !== 200) return y;
    if (islem === 'liste') return J({ ...y.json, L: y.json.L.map(x => ({ ...x, ...ek(this._hesap1(b.kanal, x.c)), pub: this._hesap1(b.kanal, x.c).pub })) });
    if (islem === 'karar' && b.sar) this._hesap1(b.kanal, String(b.hedef)).sar = b.sar;
    return y;
  }
  _kendiKur(b, kayit) {
    const y = this._kur(b, kayit);
    if (b.islem !== 'giris' || !(y.json && (y.json.kod || y.durum === 503))) return y;
    const ad_k = (duzYazi(b.giris) || duzYazi(b.ad)).toLocaleLowerCase('tr'),
      h = this.tablo.hesap.find(x => x.kanal === this.anaKanal && x.ad_k === ad_k);
    if (h && h.sar && h.gizli) return J({ sar: h.sar, gizli: h.gizli, pub: h.pub });
    return y.json.kod ? y : J({ bekliyor: 1, sarYok: 1 });
  }
  /** telefonda şifrelenmiş bildirim ("§1:…") → { baslik, metin }; sunucu gerçekte açamaz, sınama grubun anahtarıyla okur */
  _bildirimAc(b) {
    const k = this.bildirimAnahtari.get(b.kanal);
    if (typeof b.metin !== 'string' || !b.metin.startsWith('§1:')) {
      this._uyar('sunucuya açık yazılı bildirim gitti: ' + String(b.metin).slice(0, 60));
      return {};
    }
    if (!k) return {};
    const a = Buffer.from(b.metin.slice(3), 'base64'),
      d = createDecipheriv('aes-256-gcm', createHash('sha256').update(k + '|bildirim').digest(), a.subarray(0, 12));
    d.setAuthTag(a.subarray(-16));
    const [baslik, metin] = JSON.parse(Buffer.concat([d.update(a.subarray(12, -16)), d.final()]).toString('utf8'));
    return { baslik, metin };
  }

  /** JSON gövdeli işlevler: gövde çözülemezse ya da işleyici patlarsa gerçek işlevin "catch" yanıtı döner */
  _govdeli(ist, kayit, isleyici, hataYaniti) {
    let b;
    try {
      b = JSON.parse(ist.govde);
      kayit.govde = b;
      if (b && typeof b.kanal === 'string') kayit.kanal = b.kanal;
      return isleyici(b);
    } catch (e) {
      if (!(e instanceof SyntaxError) && !(e instanceof TypeError)) throw e;
      kayit.islem = kayit.islem || 'bozuk';
      return hataYaniti(e);
    }
  }
  _yetkili(kanal, jeton) {
    return sha256hex(jeton).startsWith(kanal);
  }
  _pbkdf2(deger, tuz) {
    return pbkdf2Sync(String(deger), String(tuz), this.secenekler.pbkdf2Tur, 32, 'sha256').toString('hex');
  }
  _yeniC() {
    for (;;) {
      const c = rastgele(6);
      if (!this.tablo.hesap.some(h => h.c === c)) return c;
    }
  }
  /** yeni oturum jetonu üretir; hesapta son 6 oturumun özeti tutulur */
  _oturumAc(h) {
    const jeton = randomBytes(32).toString('hex');
    h.oturum = (Array.isArray(h.oturum) ? h.oturum : []).slice(-5).concat(sha256hex(jeton));
    return jeton;
  }
  _hesap1(kanal, c) {
    return this.tablo.hesap.find(h => h.kanal === kanal && h.c === c) || null;
  }
  _aboneler(kanal) {
    return this.tablo.push_abone.filter(a => a.kanal === kanal);
  }
  /** bildirimi "gönderir": bellekte biriktirir; ölü aboneleri (410) siler; teslim sayısını döndürür */
  _bildirimGonder(kaynak, kanal, baslik, metin, aboneler, ek = {}) {
    let gonderildi = 0;
    const alicilar = [];
    for (const a of aboneler) {
      if (a._olu) {
        this.tablo.push_abone = this.tablo.push_abone.filter(x => x !== a);
        continue;
      }
      gonderildi++;
      alicilar.push(a.c || null);
    }
    this.bildirimler.push({ zaman: Date.now(), kaynak, kanal, baslik, metin, hedef: null, haric: null, ...ek, alicilar, gonderildi });
    return gonderildi;
  }

  // ───────────── konum ─────────────

  _konum(b, kayit) {
    const { kanal, jeton, veri, ek } = b;
    if (typeof kanal !== 'string' || typeof jeton !== 'string') return M('eksik', 400);
    if (kanal.length < 24 || !this._yetkili(kanal, jeton)) return M('yetkisiz', 403);
    kayit.ek = typeof ek === 'string' ? ek : '';
    const SATIR = /^(dn)?[cpfkrh][0-9a-z]{10}$/; // mesaj, plan, form şablonu, dolu form, fotoğraf, hız ihlali
    const KISI = /^(dn)?[wv][0-9a-z]{6}$/; // izleyen kaydı, konvoy aracı
    const T = this.tablo.konum;

    if (b.sil && b.kurucu) {
      kayit.islem = b.hepsi ? 'kurucuHepsiSil' : 'kurucuSil';
      if (typeof b.c !== 'string' || typeof b.oturum !== 'string') return J({ hata: 'eksik' }, 400);
      const h = this._hesap1(kanal, b.c);
      // secenekler.hizSil: onay yetkilisi subay/astsubay yalnız hız ihlali kaydını silebilir (sınır ayarını değil); hizYetki yalnız sorar
      const hiz = this.secenekler.hizSil && h && h.onay === 'onayli' && h.yetkili && subayMi(h) && !b.hepsi && (b.hizYetki || /^(dn)?h(?!ayar000000$)[0-9a-z]{10}$/.test(ek || ''));
      if (!h || !(h.kurucu || hiz)) return J({ hata: 'Bu işlem yalnız kurucu hesabıyla yapılabilir' }, 403);
      if (!h.oturum.includes(sha256hex(b.oturum))) return J({ hata: 'Oturum süresi doldu, yeniden giriş yapın', oturum: 0 }, 401);
      if (b.hizYetki) return J({ hizSil: 1 });
      if (b.hepsi) {
        // bütün mesajlar + fotoğraflar + eski tek mesaj/cevap satırları
        const on = kanal + (b.onek === 'dn' ? 'dn' : '');
        let silindi = 0;
        for (const k of [...T.keys()]) {
          if (k.startsWith(on + 'c') || k.startsWith(on + 'r') || k === on + 'm' || k === on + 'a') {
            T.delete(k);
            silindi++;
          }
        }
        return J({ silindi });
      }
      if (typeof ek !== 'string' || !(SATIR.test(ek) || /^(dn)?[ma]$/.test(ek) || /^(dn)?[vw][0-9a-z]{6}$/.test(ek))) return J({ hata: 'eksik' }, 400);
      if (ek.replace(/^dn/, '') === 'w' + b.c) return J({ hata: 'Kendi kaydınız silinemez' }, 400);
      T.delete(kanal + ek);
      return J({ silindi: 1 });
    }

    if (b.sil) {
      kayit.islem = 'sil';
      if (typeof ek !== 'string' || !SATIR.test(ek) || typeof b.anahtar !== 'string' || b.anahtar.length < 32) return J({ hata: 'eksik' }, 400);
      const s = T.get(kanal + ek);
      if (!s) return J({ silindi: 1 });
      if (!s.sil_h || s.sil_h !== sha256hex(b.anahtar)) return J({ hata: 'Bunu yalnız yazan kişi ya da kurucu silebilir' }, 403);
      T.delete(kanal + ek);
      return J({ silindi: 1 });
    }

    kayit.islem = 'yaz';
    const gecerli = typeof ek === 'string' && (['', 'g', 'm', 'a', 'dn', 'dng', 'dnm', 'dna'].includes(ek) || KISI.test(ek) || SATIR.test(ek));
    const e = gecerli ? ek : ''; // tanınmayan ek sessizce ana konum satırına yazılır (gerçek davranış)
    kayit.ek = e;
    const sinir = /^(dn)?r/.test(e) ? 900000 : /^(dn)?[fkh]/.test(e) ? 120000 : 60000;
    if (typeof veri !== 'string' || veri.length > sinir) return J({ hata: 'Veri çok büyük' }, 413);
    const eski = T.get(kanal + e);
    const satir = { kanal: kanal + e, veri, t: zamanYaz(this._an()), sil_h: eski ? eski.sil_h : null };
    // silme anahtarı yalnız satır eklerinde saklanır; hız ihlali kaydına verilmez (sürücü kendi kaydını silemesin)
    if (typeof b.silh === 'string' && /^[0-9a-f]{64}$/.test(b.silh) && SATIR.test(e) && !/^(dn)?h/.test(e)) satir.sil_h = b.silh;
    T.set(kanal + e, satir);
    return J({ tamam: 1 });
  }

  // ───────────── hesap ─────────────

  adKontrol(ham) {
    const ad = String(ham || '').trim().replace(/\s+/g, ' ');
    const kelimeler = ad.split(' ').filter(Boolean);
    if (kelimeler.length < 2) return { ok: false, neden: 'Adınızı ve soyadınızı yazın. Örnek: Tnk.Yzb. Ahmet YILMAZ' };
    if (/(.)\1\1\1/i.test(ad.replace(/\s/g, ''))) return { ok: false, neden: 'Ad geçersiz görünüyor (aynı harf tekrarı).' };
    if (!HARF2.test(ad)) return { ok: false, neden: 'Lütfen gerçek adınızı ve soyadınızı yazın.' };
    if (kelimeler.some(w => this.yasakAdlar.has(w.toLocaleLowerCase('tr').replace(/[.,]/g, '')))) return { ok: false, neden: 'Lütfen gerçek adınızı ve soyadınızı yazın.' };
    return { ok: true, ad };
  }
  /** `hesap` işlevinin profil denetimi (ad ve soyad ayrıca ad kurallarından geçer) */
  _profilHatasiHesap(p) {
    if (!p.rutbe) return 'Rütbenizi seçin.';
    for (const [alan, etiket] of [['adi', 'Adınızı'], ['soyadi', 'Soyadınızı']]) {
      const v = p[alan];
      if (!v || !HARF2.test(v)) return etiket + ' yazın.';
      const k = this.adKontrol(v + ' x');
      if (!k.ok && !/soyad/.test(k.neden || '')) return k.neden;
    }
    if (!p.bl) return 'Birliğinizi (bölük) seçin.';
    if (!p.gorev) return 'Görevinizi seçin.';
    if (GOREV_SEVIYE[p.gorev] && !subayMi({ profil: p })) return p.gorev + ' görevi yalnız subay ve astsubaylar içindir.';
    return null;
  }
  /** `kur` işlevinin profil denetimi (daha yalın) */
  _profilHatasiKur(p) {
    if (!p.rutbe) return 'Rütbenizi seçin.';
    if (!HARF2.test(p.adi)) return 'Adınızı yazın.';
    if (!HARF2.test(p.soyadi)) return 'Soyadınızı yazın.';
    if (!p.bl) return 'Birliğinizi (bölük) seçin.';
    if (!p.gorev) return 'Görevinizi seçin.';
    if (GOREV_SEVIYE[p.gorev] && !SUBAY_KALIBI.test((p.sinif || '') + p.rutbe + ' x')) return p.gorev + ' görevi yalnız subay ve astsubaylar içindir.';
    return null;
  }
  _birlik(kanal) {
    const ay = kanal ? this.tablo.ayar.get(kanal) : null;
    return (ay && ay.veri && ay.veri.birlik) || VARSAYILAN_BIRLIK;
  }
  /** oturum sahibinin yetkileri */
  _rol(kanal, c, oturum) {
    const bos = { kurucu: false, yetkili: false, giris: false, profil: null, ad: '' };
    if (typeof c !== 'string' || typeof oturum !== 'string') return bos;
    const h = this._hesap1(kanal, c);
    const giris = !!(h && h.oturum.includes(sha256hex(oturum)));
    const onayli = giris && h.onay === 'onayli';
    return {
      kurucu: onayli && !!h.kurucu,
      yetkili: onayli && (!!h.kurucu || (!!h.yetkili && subayMi(h))),
      giris,
      profil: (h && h.profil) || null,
      ad: (h && h.ad) || ''
    };
  }
  _girisYaniti(h, oturum) {
    return {
      c: h.c, ad: h.ad, pub: h.pub, gizli: h.gizli, oturum, kurucu: !!h.kurucu, yetkili: !!h.yetkili && (!!h.kurucu || subayMi(h)),
      onay: h.onay, profil: h.profil || null, kural: this.adKontrol(h.ad).ok || !!h.profil
    };
  }
  /** şifre doğrulamasını sınar; hatalı deneme sayacını işletir. Dönüş: null (doğru) ya da hata yanıtı */
  _sifreSina(h, dogrula) {
    const yakin = h.hata_t && Date.now() - new Date(h.hata_t).getTime() < ON_DAKIKA;
    if (h.hata >= 8 && yakin) return J({ hata: 'Çok fazla hatalı deneme. 10 dakika sonra tekrar deneyin.' }, 429);
    if (this._pbkdf2(dogrula, h.salt) !== h.hash) {
      h.hata = yakin ? h.hata + 1 : 1;
      h.hata_t = zamanYaz(Date.now());
      return J({ hata: 'Şifre yanlış' }, 401);
    }
    return null;
  }
  _hesapEkleSatir(kanal, ad, ad_k, b, profil) {
    const salt = rastgele(24);
    const an = this._an();
    const satir = {
      id: ++this._sayac.hesap, kanal, ad, ad_k, c: this._yeniC(), salt, hash: this._pbkdf2(b.dogrula, salt), pub: b.pub || null,
      gizli: typeof b.gizli === 'string' ? b.gizli.slice(0, 4000) : null, hata: 0, hata_t: null, olusturma: zamanYaz(an), son_giris: zamanYaz(an),
      kurucu: false, oturum: [], onay: 'bekliyor', onay_t: null, onaylayan: null, yetkili: false, profil
    };
    if (this.secenekler.ilkHesapKurucu && !this.tablo.hesap.some(h => h.kanal === kanal)) Object.assign(satir, { kurucu: true, onay: 'onayli', onay_t: zamanYaz(an) });
    this.tablo.hesap.push(satir);
    if (this.secenekler.otoAbone) this.aboneEkle({ kanal, c: satir.c });
    return satir;
  }

  _hesap(b, kayit) {
    const { islem, kanal, jeton, dogrula } = b;
    kayit.islem = typeof islem === 'string' ? islem : '';
    const ad = duzYazi(b.ad);
    if (typeof kanal !== 'string' || kanal.length < 24 || typeof jeton !== 'string') return J({ hata: 'Kurulum bilgisi eksik' }, 400);
    if (!this._yetkili(kanal, jeton)) return J({ hata: 'Yetkisiz' }, 403);

    if (islem === 'durum') {
      const h = this._hesap1(kanal, String(b.c || ''));
      const ay = this.tablo.ayar.get(kanal);
      const birlik = this._birlik(kanal);
      if (!h) return J({ yok: 1, birlik });
      return J({
        onay: h.onay, ad: h.ad, kurucu: !!h.kurucu, yetkili: !!h.yetkili && (!!h.kurucu || subayMi(h)), profil: h.profil || null,
        kural: this.adKontrol(h.ad).ok || !!h.profil, ayar: (ay && ay.veri) || {}, birlik
      });
    }
    if (islem === 'birlik') return J({ birlik: this._birlik(kanal), gorevler: Object.keys(GOREV_SEVIYE) });

    if (islem === 'profil') {
      const r = this._rol(kanal, b.c, b.oturum);
      if (!r.giris) return J({ hata: 'Oturum geçersiz, yeniden giriş yapın', oturum: 0 }, 401);
      const p = profilTemizle(b.profil);
      const hata = this._profilHatasiHesap(p);
      if (hata) return J({ hata }, 400);
      const h = this._hesap1(kanal, String(b.c));
      const gorunen = duzYazi(b.ad);
      h.profil = p;
      if (gorunen) h.ad = gorunen;
      // yönetici görevi bırakılırsa yöneticilik düşer; yeni görevle kendiliğinden verilmez (üst yönetici ya da kurucu verir)
      const eskiGorev = (r.profil && r.profil.gorev) || '';
      if (eskiGorev !== p.gorev && !r.kurucu && GOREV_SEVIYE[eskiGorev]) h.yetkili = false;
      return J({ tamam: 1, profil: p, ad: gorunen || null });
    }

    if (islem === 'ayarKaydet') {
      const r = this._rol(kanal, b.c, b.oturum);
      if (!r.kurucu) return J({ hata: 'Bu ayarı yalnız kurucu değiştirebilir', oturum: 0 }, 403);
      const eski = this.tablo.ayar.get(kanal);
      const veri = { ...((eski && eski.veri) || {}), ...(b.veri && typeof b.veri === 'object' ? b.veri : {}) };
      if (veri.birlik) {
        const bl = veri.birlik;
        if (!Array.isArray(bl.bolukler) || !bl.bolukler.length || bl.bolukler.length > 40) return J({ hata: 'Birlik yapısı geçersiz' }, 400);
        veri.birlik = {
          tabur: String(bl.tabur || 'Tabur').slice(0, 80),
          bolukler: bl.bolukler
            .map(x => ({
              ad: String((x && x.ad) || '').trim().slice(0, 80),
              takimlar: (Array.isArray(x && x.takimlar) ? x.takimlar : []).map(t => String(t).trim().slice(0, 60)).filter(Boolean).slice(0, 20)
            }))
            .filter(x => x.ad)
        };
      }
      this.tablo.ayar.set(kanal, { kanal, veri, t: zamanYaz(this._an()) });
      return J({ tamam: 1 });
    }

    if (islem === 'liste' || islem === 'karar') {
      const r = this._rol(kanal, b.c, b.oturum);
      if (!r.yetkili) return J({ hata: 'Bu işlem için kurucu ya da onay yetkilisi olmalısınız', oturum: 0 }, 403);
      const ben = { kurucu: r.kurucu, yetkili: true, profil: r.profil, ad: r.ad };
      const benC = String(b.c);
      if (islem === 'liste') {
        const sv = seviye(ben);
        const L = this.hesaplar(kanal)
          .slice()
          .sort((x, y) => (x.olusturma < y.olusturma ? 1 : x.olusturma > y.olusturma ? -1 : y.id - x.id))
          .filter(x => r.kurucu || x.c === benC || kapsamda(ben, x))
          .map(x => ({
            ad: x.ad, c: x.c, onay: x.onay, kurucu: x.kurucu, yetkili: x.yetkili, olusturma: x.olusturma, son_giris: x.son_giris, profil: x.profil,
            kural: this.adKontrol(x.ad).ok || !!x.profil,
            yonet: r.kurucu || (x.c !== benC && !x.kurucu && seviye(x) < sv),
            subay: subayMi(x)
          }));
        return J({ seviye: sv, L });
      }
      const hedefC = String(b.hedef || ''), karar = String(b.karar || '');
      kayit.islem = 'karar:' + karar;
      if (!['onayli', 'red', 'sil', 'yetkiVer', 'yetkiAl'].includes(karar)) return J({ hata: 'Geçersiz karar' }, 400);
      if (karar === 'sil' && !r.kurucu) return J({ hata: 'Hesabı yalnız kurucu silebilir' }, 403);
      const hedef = this._hesap1(kanal, hedefC);
      if (!hedef) return J({ hata: 'Hesap bulunamadı' }, 404);
      if (hedef.kurucu) return J({ hata: 'Kurucu hesabı değiştirilemez' }, 400);
      if (!r.kurucu) {
        if (hedefC === benC) return J({ hata: 'Kendi hesabınızda bu işlemi yapamazsınız' }, 403);
        if (!kapsamda(ben, hedef)) return J({ hata: 'Bu personel sizin biriminizde değil' }, 403);
        if (seviye(hedef) >= seviye(ben)) return J({ hata: 'Kendi seviyenizdeki ya da üstünüzdeki bir yöneticide bu işlemi yapamazsınız' }, 403);
      }
      if (karar === 'yetkiVer' && !subayMi(hedef)) return J({ hata: 'Yöneticilik yalnız subay ve astsubaylara verilebilir' }, 400);
      if (karar === 'yetkiVer' || karar === 'yetkiAl') {
        hedef.yetkili = karar === 'yetkiVer';
      } else if (karar === 'sil') {
        this.tablo.hesap = this.tablo.hesap.filter(h => h !== hedef);
        this.tablo.konum.delete(kanal + 'w' + hedefC);
        this.tablo.konum.delete(kanal + 'v' + hedefC);
      } else {
        Object.assign(hedef, { onay: karar, onay_t: zamanYaz(this._an()), onaylayan: benC });
        if (karar === 'red') Object.assign(hedef, { oturum: [], yetkili: false });
        // komutan görevindeki subay/astsubay onaylanınca kendi birimi için yönetici olur
        if (karar === 'onayli' && yoneticiGorevi(hedef)) hedef.yetkili = true;
      }
      return J({ tamam: 1 });
    }

    if (!ad) return J({ hata: 'Ad boş olamaz' }, 400);
    if (typeof dogrula !== 'string' || !/^[0-9a-f]{64}$/.test(dogrula)) return J({ hata: 'Şifre bilgisi hatalı' }, 400);
    const ad_k = (duzYazi(b.giris) || ad).toLocaleLowerCase('tr');

    if (islem === 'kayit') {
      let profil = null;
      if (b.profil) {
        profil = profilTemizle(b.profil);
        const hata = this._profilHatasiHesap(profil);
        if (hata) return J({ hata }, 400);
      } else {
        const k = this.adKontrol(ad);
        if (!k.ok) return J({ hata: k.neden }, 400);
      }
      if (this.tablo.hesap.some(h => h.kanal === kanal && h.ad_k === ad_k))
        return J({ hata: "Bu ad soyadla bir hesap zaten var. Giriş yap'ı kullanın. Aynı adlı başka biriyseniz adınızın sonuna ikinci adınızı ekleyin." }, 409);
      const h = this._hesapEkleSatir(kanal, ad, ad_k, b, profil);
      const oturum = this._oturumAc(h);
      const birim = profil ? ' (' + profil.bl + (profil.tk ? ' / ' + profil.tk : '') + ' · ' + profil.gorev + ')' : '';
      this._bildirimGonder('hesap', kanal, 'HİSAR – Yeni hesap başvurusu', ad + birim + ' hesap açtı. Onay bekleniyor (Menü → Hesap ve izleyenler).', this._aboneler(kanal));
      return J({ c: h.c, ad, oturum, kurucu: !!h.kurucu, onay: 'bekliyor' });
    }

    if (islem === 'giris') {
      const h = this.tablo.hesap.find(x => x.kanal === kanal && x.ad_k === ad_k);
      if (!h) {
        // "Ahmet Yılmaz" yazıldı, kayıt "Tnk.Yzb. Ahmet YILMAZ": tek aday varsa istemci onunla yeniden dener
        const ara = ad_k.replace(/[%_]/g, '');
        const adaylar = ara.length >= 5
          ? this.hesaplar(kanal).filter(x => x.ad_k.endsWith(ara) && x.ad_k.length > ara.length && [' ', '.'].includes(x.ad_k.charAt(x.ad_k.length - ara.length - 1)))
          : [];
        if (adaylar.length === 1) return J({ yeniden: adaylar[0].ad_k });
        return J({ hata: 'Bu ad soyadla hesap bulunamadı. Önce hesap oluşturun.' }, 404);
      }
      const hata = this._sifreSina(h, dogrula);
      if (hata) return hata;
      if (h.onay === 'red') return J({ hata: 'Başvurunuz kurucu tarafından reddedildi.' }, 403);
      h.hata = 0;
      h.son_giris = zamanYaz(this._an());
      return J(this._girisYaniti(h, this._oturumAc(h)));
    }
    return J({ hata: 'Geçersiz işlem' }, 400);
  }

  // ───────────── kur (kurulum kodu olmadan başvuru / giriş) ─────────────

  _kur(b, kayit) {
    const islem = b.islem;
    kayit.islem = typeof islem === 'string' ? islem : '';
    kayit.kanal = this.anaKanal;
    if (islem === 'birlik') return J({ birlik: this._birlik(this.anaKanal), gorevler: Object.keys(GOREV_SEVIYE) });
    const ad = duzYazi(b.ad), dogrula = b.dogrula;
    if (!ad) return J({ hata: 'Adınızı ve soyadınızı yazın' }, 400);
    if (typeof dogrula !== 'string' || !/^[0-9a-f]{64}$/.test(dogrula)) return J({ hata: 'Şifre bilgisi hatalı' }, 400);
    const ad_k = (duzYazi(b.giris) || ad).toLocaleLowerCase('tr');
    if ((islem === 'kayit' || islem === 'giris') && !this.anaKanal) {
      this._uyar('"kur" çağrıldı ama ana kanal ayarlanmamış: sunucu.anaKanalAyarla(kanal) çağırın (dunya.mjs bunu kendisi yapar)');
      return J({ hata: 'Sunucu hatası' }, 500);
    }
    const KANAL = this.anaKanal;

    if (islem === 'kayit') {
      const profil = profilTemizle(b.profil);
      const hata = this._profilHatasiKur(profil);
      if (hata) return J({ hata }, 400);
      if (this.tablo.hesap.some(h => h.kanal === KANAL && h.ad_k === ad_k)) return J({ hata: "Bu ad soyadla bir hesap zaten var. Giriş yap'ı kullanın." }, 409);
      this._hesapEkleSatir(KANAL, ad, ad_k, b, profil);
      this._bildirimGonder('kur', KANAL, 'HİSAR – Yeni hesap başvurusu',
        ad + ' (' + profil.bl + (profil.tk ? ' / ' + profil.tk : '') + ' · ' + profil.gorev + ') hesap açtı. Onay bekleniyor (Menü → Hesaplar ve izleyenler).', this._aboneler(KANAL));
      return J({ bekliyor: 1 });
    }
    if (islem === 'giris') {
      const h = this.tablo.hesap.find(x => x.kanal === KANAL && x.ad_k === ad_k);
      if (!h) {
        // kur v4 (v243): "Murat Demir" yazıldı, kayıt rütbeyle ("tnk.tğm.murat demir"): tek aday varsa istemci onunla yeniden
        // dener (hesap işlevindeki gibi). Eski istemciler "yeniden"i tanımaz, hata metnini gösterir.
        const ara = ad_k.replace(/[%_]/g, '');
        const adaylar = ara.length >= 5
          ? this.hesaplar(KANAL).filter(x => x.ad_k.endsWith(ara) && x.ad_k.length > ara.length && [' ', '.'].includes(x.ad_k.charAt(x.ad_k.length - ara.length - 1)))
          : [];
        if (adaylar.length === 1)
          return J({ yeniden: adaylar[0].ad_k, hata: 'Bu ad soyadla hesap bulunamadı. Adınızı hesabı açarken yazdığınız gibi (rütbesiyle) yazın.' });
        return J({ hata: 'Bu ad soyadla hesap bulunamadı. Önce hesap oluşturun.' }, 404);
      }
      const hata = this._sifreSina(h, dogrula);
      if (hata) return hata;
      if (h.onay === 'red') return J({ hata: 'Başvurunuz reddedildi.' }, 403);
      if (h.onay !== 'onayli') return J({ bekliyor: 1 });
      const ay = this.tablo.ayar.get(KANAL);
      const kod = ay && ay.veri && ay.veri.kurulum;
      if (!kod) return J({ hata: 'Kurulum henüz hazır değil, kurucuya haber verin.' }, 503);
      return J({ kod });
    }
    return J({ hata: 'Geçersiz işlem' }, 400);
  }

  // ───────────── bildir ─────────────

  _bildir(b, kayit) {
    const { kanal, jeton, baslik, metin } = b;
    const cors = CORS_POST;
    if (typeof kanal !== 'string' || typeof jeton !== 'string') return M('eksik', 400, cors);
    if (!this._yetkili(kanal, jeton) || kanal.length < 24) return M('yetkisiz', 403, cors);
    const cKod = x => typeof x === 'string' && C_KODU.test(x);
    if (b.abone) {
      kayit.islem = 'abone';
      if (typeof b.endpoint !== 'string' || !cKod(b.c)) return J({ hata: 'eksik' }, 400);
      const L = this._aboneler(kanal).filter(a => a.endpoint === b.endpoint);
      L.forEach(a => (a.c = b.c));
      return J({ bagli: L.length > 0 });
    }
    kayit.islem = 'gonder';
    if (typeof metin !== 'string') return M('eksik', 400, cors);
    let hedef = null;
    if (Array.isArray(b.kime)) hedef = b.kime.filter(cKod).slice(0, 50);
    if (b.yonetici) {
      const birim = b.birim && typeof b.birim === 'object' ? { bl: String(b.birim.bl || ''), tk: String(b.birim.tk || '') } : null;
      const Y = this.hesaplar(kanal).filter(h => h.onay === 'onayli' && (h.kurucu || h.yetkili));
      const secilen = Y.filter(y => (birim ? zincirde(y, birim) : y.kurucu || (y.yetkili && subayMi(y))));
      hedef = [...new Set([...(hedef || []), ...secilen.map(x => x.c)])];
    }
    if (hedef && !hedef.length) {
      this.bildirimler.push({ zaman: Date.now(), kaynak: 'bildir', kanal, baslik: String(baslik || 'İntikal Takip').slice(0, 80), metin: metin.slice(0, 300), hedef: [], haric: null, alicilar: [], gonderildi: 0 });
      return J({ gonderildi: 0 });
    }
    const haric = cKod(b.haric) ? b.haric : null;
    const aboneler = this._aboneler(kanal).filter(a => (!hedef || hedef.includes(a.c)) && (!haric || a.c !== haric));
    const gonderildi = this._bildirimGonder('bildir', kanal, String(baslik || 'İntikal Takip').slice(0, 80), metin.slice(0, 300), aboneler, { hedef, haric });
    return J({ gonderildi, hedef: hedef ? hedef.length : null });
  }

  // ───────────── havatr (güvenli mod: Türkiye geneli hava tablosu; istek konum taşımaz) ─────────────

  /** Yakında bir meydan ölçümü (tabloda bulut bilgisi yoktur) */
  meydanKoy(lat, lon) {
    this.meydanlar.push([lat, lon]);
    return this;
  }
  _havatr(ist, kayit) {
    kayit.islem = 'oku';
    if (this.havaTabloHata) return J({ hata: 'open-meteo 503' }, 502, CORS_TEMEL);
    const p = [], c = [], hs = [], h0 = Math.floor(Date.now() / 3600e3) * 3600;
    const nokta = (la, lo, h) => {
      p.push([la, lo]);
      c.push([h.kod, h.sicaklik, h.yagis, h.kar, h.gorus, h.ruzgar]);
      hs.push([Array(24).fill(h.kod), Array(24).fill(h.sicaklik), Array(24).fill(h.yagis), Array(24).fill(h.kar), Array(24).fill(h.gorus)]);
    };
    for (let la = 36.25; la <= 42.0; la += 0.5) for (let lo = 26.25; lo <= 44.75; lo += 0.5) nokta(la, lo, this.dis.hava);
    for (const [la, lo, ek] of this.dis.havaNokta) nokta(la, lo, { ...this.dis.hava, ...ek });
    const m = [[36.9, 30.8], ...this.meydanlar].map(([lat, lon]) => ({ ist: 'XSHT', ad: 'Sahte Meydan', lat, lon, obs: Date.now() - 12 * 60000, sicaklik: 9, gorus_m: 10000, hadise: '' }));
    return J({ v: 1, t: Date.now(), adim: 0.5, p, c, h0, hs, m }, 200, CORS_TEMEL);
  }

  // ───────────── satır okuma ─────────────

  /** GET konum?kanal=eq.<kanal><ek>|like.<kanal><ön ek>*&select=…&t=gt.|lt.<zaman>&order=t.desc|t.asc&limit=…; sıra istenmezse satırlar eklerine
      göre dizilir */
  _satirOku(ist, kayit) {
    const q = ist.url.searchParams,
      hata = () => {
        this._uyar('sunucunun tanımadığı okuma: ' + ist.url.search);
        return J({ hata: 'Geçersiz sorgu' }, 400);
      };
    kayit.islem = 'oku';
    const m = /^(eq|like)\.([0-9a-f]{24})([0-9a-z]{0,14})(\*?)$/.exec(q.get('kanal') || '');
    if (!m || (m[1] === 'eq') !== (m[4] === '')) return hata();
    kayit.kanal = m[2];
    kayit.ek = m[3] + m[4];
    const sec = (q.get('select') || 'kanal,veri,t').split(',');
    if (sec.some(a => !['kanal', 'veri', 't'].includes(a))) return hata();
    const z = q.has('t') ? /^(gt|lt)\.(.{10,40})$/.exec(q.get('t')) : null,
      sinir = z ? new Date(z[2]).getTime() : 0;
    if (q.has('t') && !(sinir > 0)) return hata();
    const an = s => new Date(s.t).getTime(),
      yon = { 't.desc': -1, 't.asc': 1 }[q.get('order')];
    const L = [...this.tablo.konum.values()]
      .filter(s => (m[4] ? s.kanal.startsWith(m[2] + m[3]) : s.kanal === m[2] + m[3]) && (!z || (z[1] === 'gt' ? an(s) > sinir : an(s) < sinir)))
      .sort((a, b) => (yon ? yon * (an(a) - an(b)) : a.kanal < b.kanal ? -1 : 1))
      .slice(0, Math.max(1, Math.min(1000, parseInt(q.get('limit') || '1000', 10) || 1)));
    return J(L.map(s => Object.fromEntries(sec.map(a => [a, s[a]]))));
  }

  // ───────────── Playwright bağlantısı ─────────────

  /**
   * Sahte sunucuyu bir Playwright BrowserContext'ine bağlar (aynı sunucu birçok bağlama bağlanabilir: çok telefon).
   *  · Veri sunucusuna (ve kapanan eskisine) giden her istek bu sunucuya yönlenir.
   *  · Üçüncü taraf servisler küçük sahtelerle yanıtlanır (karo, OSRM, Open-Meteo, Nominatim, Photon, Overpass, ntfy, vektör karo).
   *  · Uygulamanın kendi kökenine dokunulmaz; yalnız `k/<kimlik>.txt` kısa kurulum dosyaları ve (ana kanal ayarlıysa) belgedeki
   *    VARS_KANAL sabiti sınama dünyasına uyarlanır.
   *  · Geri kalan her dış istek kesilir (abort) ve kayda `engellendi` olarak geçer (bilinen ama bilerek kesilen sınıflar `kesildi`).
   * @param {import('playwright').BrowserContext} context
   * @param {object} [secenekler]
   * @param {string}          [secenekler.ad]         kayıtlarda görünecek telefon adı
   * @param {string|string[]} [secenekler.uygulama]   uygulamanın adres(ler)i; verilmezse 127.0.0.1 / localhost uygulama sayılır
   * @param {boolean}         [secenekler.yama]       belgedeki VARS_KANAL sabitini ana kanala çevir (varsayılan: true)
   * @param {object}          [secenekler.dis]        bu bağlama özel üçüncü taraf ayarları: { karo, vektor, osrm, hava, yer, overpass, ntfy, kutuphane } → 'sahte' | 'kes' | işlev
   * @param {boolean}         [secenekler.karoKaydi]  karo isteklerini de tek tek kaydet (varsayılan: false, yalnız sayılır)
   */
  async bagla(context, secenekler = {}) {
    const s = { ad: 'telefon' + ++this._baglantiNo, uygulama: null, yama: true, dis: {}, karoKaydi: false, ...secenekler };
    const uygKokler = [].concat(s.uygulama || []).map(u => new URL(u).origin);
    const yerelMi = url => (uygKokler.length ? uygKokler.includes(url.origin) : /^(127\.0\.0\.1|localhost|\[::1\])$/.test(url.hostname));
    const guvenli = async f => {
      try {
        await f();
      } catch (e) {
        // sayfa/bağlam kapanırken yarım kalan istekler: önemsiz
        if (!/closed|already handled|Target page|disposed|Request context/i.test(String(e && e.message))) throw e;
      }
    };
    const isleyici = async route => {
      const istek = route.request();
      let url;
      try {
        url = new URL(istek.url());
      } catch (_) {
        return guvenli(() => route.fallback());
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return guvenli(() => route.fallback());

      if (yerelMi(url)) {
        const kisa = /\/k\/([0-9a-f]{8})\.txt$/.exec(url.pathname);
        if (kisa && this.kisaLinkler.has(kisa[1]))
          return guvenli(() => route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', headers: { 'Cache-Control': 'no-store' }, body: this.kisaLinkler.get(kisa[1]) }));
        if (s.yama && this.anaKanal && istek.isNavigationRequest() && istek.method() === 'GET' && istek.resourceType() === 'document') {
          return guvenli(async () => {
            // boşta kapanan bağlantıya denk gelen istek (ECONNRESET) bir kez yinelenir
            const yanit = await route.fetch().catch(e => (/ECONNRESET|socket hang up/.test(String(e && e.message)) ? route.fetch() : Promise.reject(e)));
            const tur = yanit.headers()['content-type'] || '';
            if (!/html/i.test(tur)) return route.fulfill({ response: yanit });
            const once = await yanit.text();
            const sonra = once.replace(/(VARS_KANAL\s*=\s*['"])[0-9a-f]{24}(['"])/, '$1' + this.anaKanal + '$2');
            if (sonra === once && !/VARS_KANAL/.test(once)) this._uyar('belgede VARS_KANAL sabiti bulunamadı: kurulum kodu olmadan başvuru akışı sınama kanalına bağlanamaz');
            const basliklar = { ...yanit.headers() };
            for (const k of Object.keys(basliklar)) if (/^(content-encoding|content-length|transfer-encoding)$/i.test(k)) delete basliklar[k];
            return route.fulfill({ status: yanit.status(), headers: basliklar, body: sonra });
          });
        }
        return guvenli(() => route.fallback());
      }

      if (url.hostname === SUNUCU_AD || ESKI_AD.test(url.hostname)) {
        const y = await this.isle({ yontem: istek.method(), url, basliklar: istek.headers(), govde: istek.postData(), telefon: s.ad });
        if (y.kes) return guvenli(() => route.abort('connectionfailed'));
        return guvenli(() => route.fulfill({ status: y.durum, headers: y.basliklar, body: y.govde }));
      }

      // üçüncü taraf
      const d = await this.dis.isle(url, { yontem: istek.method(), govde: istek.postData(), basliklar: istek.headers(), ayar: s.dis });
      const karoMu = d && d.sinif === 'karo';
      if (!karoMu || s.karoKaydi)
        this.istekler.push({ no: ++this._sayac.istek, zaman: Date.now(), telefon: s.ad, tur: 'dis', ad: url.hostname, islem: (d && d.sinif) || 'bilinmiyor', kanal: null, ek: null, yontem: istek.method(), yol: url.pathname + url.search, durum: d && !d.kes ? d.durum : 0, ms: 0, govde: null, yanit: null, engellendi: !d, kesildi: !!(d && d.kes) });
      this._haberVer();
      if (!d || d.kes) return guvenli(() => route.abort(d ? 'connectionfailed' : 'blockedbyclient'));
      return guvenli(() => route.fulfill({ status: d.durum, headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', ...(d.basliklar || {}), 'Content-Type': d.tur }, body: d.govde }));
    };
    const esle = () => true;
    await context.route(esle, isleyici);
    return { sunucu: this, context, ad: s.ad, kopar: () => context.unroute(esle, isleyici) };
  }
}

/** `new SahteSunucu().bagla(context, secenekler)` kısayolu; `secenekler.sunucu` verilirse o örnek kullanılır (çok telefon). */
export async function bagla(context, secenekler = {}) {
  const { sunucu, ...kalan } = secenekler;
  return (sunucu || new SahteSunucu()).bagla(context, kalan);
}

/** İstek kaydının tek satırlık özeti (hata iletileri ve dökümler için). */
export function istekOzeti(k) {
  const kn = k.kanal ? ' …' + String(k.kanal).slice(-4) : '';
  const ek = k.ek != null && k.ek !== '' ? ' ek=' + k.ek : '';
  return '#' + k.no + ' ' + (k.telefon || '-') + ' ' + k.tur + ':' + k.ad + (k.islem ? '/' + k.islem : '') + kn + ek + ' → ' + (k.engellendi ? 'engellendi' : k.kesildi ? 'kesildi' : k.durum);
}

// ─────────────────────────────────────────── üçüncü taraf sahteleri ───────────────────────────────────────────

const hav = (a, b) => {
  const R = 6371000, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
  const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};
const yonAci = (a, b) => {
  const r = Math.PI / 180;
  const y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
  return Math.round((Math.atan2(y, x) / r + 360) % 360);
};
const trKatla = t => String(t || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

/** PNG üretir (RGBA). Karo görselleri için; bağımlılık yok. */
function pngUret(gen, yuk, boya) {
  const crcT = pngUret.t || (pngUret.t = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcT[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parca = (tur, veri) => {
    const b = Buffer.alloc(12 + veri.length);
    b.writeUInt32BE(veri.length, 0);
    b.write(tur, 4, 'ascii');
    veri.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + veri.length)), 8 + veri.length);
    return b;
  };
  const ham = Buffer.alloc((gen * 4 + 1) * yuk);
  for (let y = 0; y < yuk; y++) {
    ham[y * (gen * 4 + 1)] = 0;
    for (let x = 0; x < gen; x++) ham.set(boya(x, y), y * (gen * 4 + 1) + 1 + x * 4);
  }
  const bas = Buffer.alloc(13);
  bas.writeUInt32BE(gen, 0);
  bas.writeUInt32BE(yuk, 4);
  bas.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parca('IHDR', bas), parca('IDAT', deflateSync(ham, { level: 9 })), parca('IEND', Buffer.alloc(0))]);
}
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
let PNG_IZGARA = null;
/** 256×256 soluk ızgaralı karo: ekran görüntüsünde haritanın nerede olduğu ve kaydığı görülsün */
const izgaraKaro = () => PNG_IZGARA || (PNG_IZGARA = pngUret(256, 256, (x, y) => (x === 0 || y === 0 ? [150, 160, 172, 255] : x % 64 === 0 || y % 64 === 0 ? [205, 211, 219, 255] : [232, 236, 240, 255])));

/** Uydurma yerler (arama sahtesi için). Adlar ve konumlar gerçek bir birliği ya da güzergahı göstermez. */
export const ORNEK_YERLER = [
  { ad: 'Karasu', il: 'Karasu', ilce: 'Merkez', tur: 'city', ll: [40.0571, 35.1713] },
  { ad: 'Çınarlı', il: 'Karasu', ilce: 'Çınarlı', tur: 'town', ll: [39.7079, 34.4588] },
  { ad: 'Yeşiltepe', il: 'Güneşli', ilce: 'Yeşiltepe', tur: 'town', ll: [39.574, 33.8497] },
  { ad: 'Güneşli', il: 'Güneşli', ilce: 'Merkez', tur: 'city', ll: [39.9004, 32.8322] },
  { ad: 'Taşköprü', il: 'Taşköprü', ilce: 'Merkez', tur: 'city', ll: [38.8806, 32.8503] },
  { ad: 'Ovacık', il: 'Ovacık', ilce: 'Merkez', tur: 'city', ll: [37.9983, 34.8048] },
  { ad: 'Bozyaka', il: 'Ovacık', ilce: 'Bozyaka', tur: 'town', ll: [39.219, 35.3913] },
  { ad: 'Aktaş', il: 'Aktaş', ilce: 'Merkez', tur: 'city', ll: [38.8442, 37.7942] },
  { ad: 'Yenipınar', il: 'Yenipınar', ilce: 'Merkez', tur: 'city', ll: [38.6212, 36.1187] },
  { ad: 'Sarıkaya', il: 'Sarıkaya', ilce: 'Merkez', tur: 'city', ll: [38.9034, 36.7421] },
  { ad: 'Dereköy', il: 'Dereköy', ilce: 'Merkez', tur: 'city', ll: [39.1187, 36.9345] },
  { ad: 'Kıyıkent', il: 'Kıyıkent', ilce: 'Merkez', tur: 'city', ll: [41.1319, 31.29] }
];

/**
 * Üçüncü taraf servislerin sahteleri. `sunucu.dis` üzerinden ayarlanır:
 *   sunucu.dis.hava = { sicaklik: -3, kod: 73, kar: 1.5, gorus: 600 }   → kar yağışlı hava
 *   sunucu.dis.yerler.push({ ad: 'Kışla', il: 'Karasu', ilce: 'Merkez', tur: 'military', ll: [40.07, 34.97] })
 *   sunucu.dis.ayar.osrm = 'kes'                                         → yol servisi yok (uygulama düz çizgiye düşer)
 */
export class DisDunya {
  constructor(ayar = {}) {
    this._ilkAyar = ayar || {};
    this.saat = Date.now;
    this.sifirla();
  }
  sifirla() {
    /** her servis: 'sahte' (varsayılan) | 'kes' (ağ hatası) | (url, istek) => yanıt */
    this.ayar = { karo: 'izgara', vektor: '504', osrm: 'sahte', hava: 'sahte', yer: 'sahte', overpass: 'sahte', ntfy: 'sahte', kutuphane: 'kes', ...this._ilkAyar };
    /** Open-Meteo sahtesinin döndürdüğü hava: WMO kodu, °C, mm, cm, m, km/sa */
    this.hava = { sicaklik: 12, kod: 2, yagis: 0, kar: 0, gorus: 24140, ruzgar: 9 };
    /** Havası ayrı yerler: [enlem, boylam, { kod: 73, sicaklik: -3 }]. Tabloya (havatr) kendi yeriyle girer (en yakın yerin havası geçerlidir),
        Open-Meteo sahtesinde 10 km çevresinde geçerlidir */
    this.havaNokta = [];
    this.yerler = ORNEK_YERLER.map(y => ({ ...y }));
    /** Overpass sahtesinin döndüreceği öğeler */
    this.overpassOgeleri = [];
    /** ntfy: konu → iletiler */
    this.ntfy = new Map();
    /** OSRM sahtesinin ortalama hızı (m/sn) */
    this.yolHizi = 16.7;
    /** sunucu adına göre istek sayıları (karo dahil) */
    this.sayac = {};
    return this;
  }
  /** bir noktanın havası (havaNokta ile yakınında ayrı hava verilebilir) */
  yerHavasi(la, lo) {
    let en = [10, {}];
    for (const [a, b, ek] of this.havaNokta) {
      const d = Math.hypot((a - la) * 111, (b - lo) * 86);
      if (d < en[0]) en = [d, ek];
    }
    return { ...this.hava, ...en[1] };
  }

  /**
   * @returns {Promise<null | { kes: true, sinif: string } | { durum: number, tur: string, govde: string|Buffer, sinif: string, basliklar?: object }>}
   *          null: tanınmayan sunucu (bağlayan taraf isteği keser)
   */
  async isle(url, istek = {}) {
    const sunucuAdi = url.hostname;
    this.sayac[sunucuAdi] = (this.sayac[sunucuAdi] || 0) + 1;
    const sinif = this.sinifBul(url);
    if (!sinif) return null;
    const secim = (istek.ayar && istek.ayar[sinif]) ?? this.ayar[sinif];
    if (secim === 'kes') return { kes: true, sinif };
    if (typeof secim === 'function') {
      const y = await secim(url, istek);
      return y ? { sinif, ...y } : { kes: true, sinif };
    }
    const json = (o, durum = 200) => ({ durum, tur: 'application/json; charset=utf-8', govde: JSON.stringify(o), sinif });
    switch (sinif) {
      case 'karo':
        return secim === '1x1' ? { durum: 200, tur: 'image/png', govde: PNG_1X1, sinif } : { durum: 200, tur: 'image/png', govde: izgaraKaro(), sinif };
      case 'vektor':
        return this._vektor(url, secim, sinif);
      case 'osrm':
        return json(this._osrm(url));
      case 'hava':
        return json(this._openMeteo(url));
      case 'yer':
        return json(this._yer(url));
      case 'overpass':
        return json({ version: 0.6, generator: 'sahte', elements: this.overpassOgeleri });
      case 'ntfy':
        return this._ntfy(url, istek, sinif);
      case 'kutuphane':
        return { durum: 200, tur: 'application/javascript; charset=utf-8', govde: '/* sahte: boş kitaplık */', sinif };
    }
    return null;
  }
  sinifBul(url) {
    const h = url.hostname;
    if (h === 'server.arcgisonline.com' || /(^|\.)tile\.openstreetmap\.org$/.test(h) || /(^|\.)basemaps\.cartocdn\.com$/.test(h)) return 'karo';
    if (h === 'tiles.openfreemap.org') return 'vektor';
    if (h === 'router.project-osrm.org') return 'osrm';
    if (h === 'api.open-meteo.com') return 'hava';
    if (h === 'nominatim.openstreetmap.org' || h === 'photon.komoot.io') return 'yer';
    if (/overpass/.test(h) || (h === 'maps.mail.ru' && /overpass/.test(url.pathname))) return 'overpass';
    if (h === 'ntfy.sh') return 'ntfy';
    // uygulamanın kendi sesinin dosyaları (ses modeli paketi, 162 SES_TABAN). Varsayılan: kesilir (çevrimdışı gibi); uygulama telefonun
    // sesine düşer. Yanıtlamak için: sunucu.dis.ayar.kutuphane = url => ({ durum: 200, tur: 'text/plain', govde })
    if (h === 'raw.githubusercontent.com') return 'kutuphane';
    return null;
  }

  _vektor(url, secim, sinif) {
    if (secim !== 'bos') return { durum: 504, tur: 'text/plain', govde: 'sahte: vektör karo kaynağı kapalı', sinif };
    const p = url.pathname;
    if (/\.pbf$/.test(p)) return /^\/fonts\//.test(p) ? { durum: 200, tur: 'application/x-protobuf', govde: Buffer.alloc(0), sinif } : { durum: 204, tur: 'application/x-protobuf', govde: Buffer.alloc(0), sinif };
    if (/\.png$/.test(p)) return { durum: 200, tur: 'image/png', govde: PNG_1X1, sinif };
    if (/\/sprites\//.test(p)) return { durum: 200, tur: 'application/json', govde: '{}', sinif };
    return {
      durum: 200, tur: 'application/json', sinif,
      govde: JSON.stringify({ tilejson: '3.0.0', name: 'sahte', tiles: [url.origin + '/planet/sahte/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14, bounds: [-180, -85.05113, 180, 85.05113], vector_layers: [] })
    };
  }

  /** iki (ya da daha çok) nokta arasında düz çizgi; her 2 km'de bir ara nokta. Gerçek servis gibi: overview=false → çizgi yok,
      geometries=polyline → sıkıştırılmış çizgi */
  _osrm(url) {
    const m = /\/route\/v1\/[a-z]+\/([^/?]+)/.exec(url.pathname);
    const N = m ? decodeURIComponent(m[1]).split(';').map(x => x.split(',').map(Number)).filter(x => x.length >= 2 && x.every(isFinite)).map(([lon, lat]) => [lat, lon]) : [];
    if (N.length < 2) return { code: 'InvalidQuery', message: 'sahte: en az iki nokta gerekir' };
    const adimli = url.searchParams.get('steps') === 'true';
    const bacak = (a, b) => {
      const d = hav(a, b), n = Math.max(1, Math.min(400, Math.ceil(d / 2000)));
      const g = [];
      for (let i = 0; i <= n; i++) g.push([+(a[1] + ((b[1] - a[1]) * i) / n).toFixed(6), +(a[0] + ((b[0] - a[0]) * i) / n).toFixed(6)]);
      return { d, g };
    };
    const coords = [], legs = [];
    let toplam = 0;
    for (let i = 0; i < N.length - 1; i++) {
      const { d, g } = bacak(N[i], N[i + 1]);
      toplam += d;
      coords.push(...(i ? g.slice(1) : g));
      const aci = yonAci(N[i], N[i + 1]);
      const sure = d / this.yolHizi;
      const adim = (tur, mesafe, geo, once, sonra, yer) => ({
        distance: +mesafe.toFixed(1), duration: +(mesafe / this.yolHizi).toFixed(1), weight: +(mesafe / this.yolHizi).toFixed(1), name: 'Sahte Yol', ref: 'D-000', mode: 'driving', driving_side: 'right',
        geometry: { type: 'LineString', coordinates: geo },
        maneuver: { type: tur, location: [yer[1], yer[0]], bearing_before: once, bearing_after: sonra, ...(tur === 'depart' ? {} : { modifier: 'straight' }) },
        intersections: [{ location: [yer[1], yer[0]], bearings: [sonra], entry: [true], out: 0 }]
      });
      legs.push({
        distance: +d.toFixed(1), duration: +sure.toFixed(1), weight: +sure.toFixed(1), summary: adimli ? 'Sahte Yol' : '',
        steps: adimli ? [adim('depart', d, g, 0, aci, N[i]), adim('arrive', 0, [g[g.length - 1], g[g.length - 1]], aci, 0, N[i + 1])] : []
      });
    }
    const cizgi = url.searchParams.get('overview') === 'false' ? {} : { geometry: url.searchParams.get('geometries') === 'polyline' ? cizgiKodla(coords) : { type: 'LineString', coordinates: coords } };
    return {
      code: 'Ok',
      routes: [{ ...cizgi, legs, distance: +toplam.toFixed(1), duration: +(toplam / this.yolHizi).toFixed(1), weight_name: 'routability', weight: +(toplam / this.yolHizi).toFixed(1) }],
      waypoints: N.map(p => ({ hint: '', distance: 0, name: 'Sahte Yol', location: [p[1], p[0]] }))
    };
  }

  /** istenen değişkenleri sabit havayla doldurur; birden çok koordinat istenirse dizi döner */
  _openMeteo(url) {
    const q = url.searchParams;
    const lat = (q.get('latitude') || '').split(',').map(Number), lon = (q.get('longitude') || '').split(',').map(Number);
    const deger = (ad, i) =>
      (h => ({ temperature_2m: h.sicaklik, weather_code: h.kod, precipitation: h.yagis, rain: h.yagis && !h.kar ? h.yagis : 0, showers: 0, snowfall: h.kar, visibility: h.gorus, wind_speed_10m: h.ruzgar }))(this.yerHavasi(lat[i], lon[i]))[ad] ?? 0;
    const birim = ad => ({ temperature_2m: '°C', weather_code: 'wmo code', visibility: 'm', wind_speed_10m: 'km/h', snowfall: 'cm' }[ad] || 'mm');
    const unix = q.get('timeformat') === 'unixtime';
    const zaman = ms => (unix ? Math.floor(ms / 1000) : new Date(ms + 3 * 3600e3).toISOString().slice(0, 16));
    const liste = ad => (q.get(ad) || '').split(',').map(x => x.trim()).filter(Boolean);
    const simdi = Date.now();
    const bir = i => {
      const o = { latitude: lat[i], longitude: lon[i], generationtime_ms: 0.1, utc_offset_seconds: 10800, timezone: 'Europe/Istanbul', timezone_abbreviation: 'GMT+3', elevation: 900 };
      const C = liste('current');
      if (C.length) {
        o.current_units = { time: unix ? 'unixtime' : 'iso8601', interval: 'seconds', ...Object.fromEntries(C.map(a => [a, birim(a)])) };
        o.current = { time: zaman(Math.floor(simdi / 900e3) * 900e3), interval: 900, ...Object.fromEntries(C.map(a => [a, deger(a, i)])) };
      }
      const M15 = liste('minutely_15');
      if (M15.length) {
        const gecmis = +(q.get('past_minutely_15') || 0), ileri = +(q.get('forecast_minutely_15') || 4);
        const t0 = Math.floor(simdi / 900e3) * 900e3 - gecmis * 900e3;
        const T = Array.from({ length: gecmis + ileri }, (_, k) => t0 + k * 900e3);
        o.minutely_15_units = { time: unix ? 'unixtime' : 'iso8601', ...Object.fromEntries(M15.map(a => [a, birim(a)])) };
        o.minutely_15 = { time: T.map(zaman), ...Object.fromEntries(M15.map(a => [a, T.map(() => deger(a, i))])) };
      }
      const H = liste('hourly');
      if (H.length) {
        const gun = Math.max(1, Math.min(16, +(q.get('forecast_days') || 7)));
        const t0 = Math.floor((simdi + 3 * 3600e3) / 864e5) * 864e5 - 3 * 3600e3; // İstanbul gece yarısı
        const T = Array.from({ length: gun * 24 }, (_, k) => t0 + k * 3600e3);
        o.hourly_units = { time: unix ? 'unixtime' : 'iso8601', ...Object.fromEntries(H.map(a => [a, birim(a)])) };
        o.hourly = { time: T.map(zaman), ...Object.fromEntries(H.map(a => [a, T.map(() => deger(a, i))])) };
      }
      return o;
    };
    const n = Math.max(1, Math.min(lat.length, lon.length));
    return n === 1 ? bir(0) : Array.from({ length: n }, (_, i) => bir(i));
  }

  /** Nominatim (search, reverse) ve Photon (api, reverse) */
  _yer(url) {
    const q = url.searchParams, photon = url.hostname === 'photon.komoot.io';
    const ters = /\/reverse/.test(url.pathname);
    let L;
    if (ters) {
      const ll = [Number(q.get('lat')), Number(q.get('lon'))];
      const en = this.yerler.map(y => ({ y, d: hav(ll, y.ll) })).sort((a, b) => a.d - b.d)[0];
      L = en && en.d < 60000 ? [en.y] : [];
      if (photon) return { type: 'FeatureCollection', features: L.map(y => this._photonOge(y)) };
      if (!L.length) return { error: 'Unable to geocode' };
      return this._nominatimOge(L[0], ll);
    }
    const ara = trKatla(q.get('q') || '');
    L = ara ? this.yerler.filter(y => trKatla(y.ad).includes(ara) || trKatla(y.ilce).includes(ara)) : [];
    const limit = Math.max(1, +(q.get('limit') || 8));
    L = L.slice(0, limit);
    return photon ? { type: 'FeatureCollection', features: L.map(y => this._photonOge(y)) } : L.map(y => this._nominatimOge(y));
  }
  _photonOge(y) {
    return {
      type: 'Feature', geometry: { type: 'Point', coordinates: [y.ll[1], y.ll[0]] },
      properties: { osm_type: 'N', osm_id: 1, osm_key: 'place', osm_value: y.tur || 'town', type: y.tur === 'city' ? 'city' : 'district', name: y.ad, county: y.ilce, state: y.il, country: 'Türkiye', countrycode: 'TR' }
    };
  }
  _nominatimOge(y, ll) {
    const [lat, lon] = ll || y.ll;
    return {
      place_id: 1, licence: 'sahte', osm_type: 'node', osm_id: 1, lat: String(lat), lon: String(lon), class: 'place', type: y.tur || 'town', addresstype: y.tur || 'town',
      name: y.ad, display_name: [y.ad, y.ilce, y.il, 'Türkiye'].filter((x, i, a) => x && a.indexOf(x) === i).join(', '),
      address: { [y.tur === 'city' ? 'city' : 'town']: y.ad, county: y.ilce, province: y.il, state: y.il, country: 'Türkiye', country_code: 'tr' },
      boundingbox: [String(lat - 0.05), String(lat + 0.05), String(lon - 0.05), String(lon + 0.05)]
    };
  }

  /** ntfy: POST /<konu> iletiyi saklar; GET /<konu>/json?poll=1 saklananları verir; /<konu>/sse tek seferlik boş akıştır */
  _ntfy(url, istek, sinif) {
    const parca = url.pathname.split('/').filter(Boolean);
    const konu = parca[0] || '';
    if ((istek.yontem || 'GET') === 'POST' || (istek.yontem || 'GET') === 'PUT') {
      const an = Math.floor(this.saat() / 1000);
      const ileti = { id: rastgele(12), time: an, expires: an + 43200, event: 'message', topic: konu, message: istek.govde == null ? '' : String(istek.govde) };
      const bas = istek.basliklar || {};
      if (bas.title) ileti.title = bas.title;
      if (bas.priority) ileti.priority = +bas.priority || 3;
      if (bas.tags) ileti.tags = String(bas.tags).split(',');
      if (!this.ntfy.has(konu)) this.ntfy.set(konu, []);
      this.ntfy.get(konu).push(ileti);
      return { durum: 200, tur: 'application/json', govde: JSON.stringify(ileti), sinif };
    }
    if (parca[1] === 'sse')
      return { durum: 200, tur: 'text/event-stream', govde: 'retry: 3600000\n\nevent: open\ndata: ' + JSON.stringify({ id: rastgele(12), time: Math.floor(this.saat() / 1000), event: 'open', topic: konu }) + '\n\n', sinif };
    const L = this.ntfy.get(konu) || [];
    return { durum: 200, tur: 'application/x-ndjson; charset=utf-8', govde: L.map(x => JSON.stringify(x)).join('\n') + (L.length ? '\n' : ''), sinif };
  }
}
