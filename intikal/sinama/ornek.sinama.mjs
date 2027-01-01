#!/usr/bin/env node
// HİSAR İntikal – uçtan uca ÖRNEK sınamalar (sahte sunucuyla; dış ağ gerekmez)
//
//   node ornek.sinama.mjs            hepsini sırayla koşar
//   node ornek.sinama.mjs b          yalnız (b) – harf ya da ad: a|kurucu  b|mesaj  c|intikal  d|hizli  e|arac
//   node ornek.sinama.mjs --liste    örnekleri listeler
//   seçenekler: --kok=<içinde intikal/index.html olan klasör>   --url=<çalışan uygulama adresi>   --gor (tarayıcıyı görünür aç)
//
// Her örnek kendi dünyasını kurar (sahte sunucu + uygulama sunucusu + telefonlar), sonunda `cikti/` altına ekran görüntüsü bırakır.
// Bir doğrulama tutmazsa süreç sıfırdan farklı kodla çıkar; hata anındaki ekranlar `cikti/<ad>-HATA-<telefon>.png` olarak kaydedilir.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dunyaKur, kurulumUret, kurulumTanit, tarayiciAc, telefonAc, hazirHesap, satirCoz, bekle, dogrula, istekOzeti, mesafe, KISILER, MENU, SECICI, girisAdi, gorunenAd,
  kurucuKur, basvur, basvuruOnayla, onayBekle, girisYap, cikisYap, anaEkran, menuSec, mesajGonder, mesajBekle, intikalBaslat, konumYurut,
  hizliKonvoyKur, aracOlarakKatil, konvoydaAracBekle, izlemeDurumu
} from './dunya.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const CIKTI = path.join(BURASI, 'cikti');
const yaz = (...a) => console.log(...a);

// ─────────────────────────────────────────── örnekler ───────────────────────────────────────────

const ORNEKLER = {
  /** (a) Kurucu, kısa kurulum linkiyle açar; arayüzden hesap oluşturur; kurucu yapılır; çıkıp yeniden giriş yapar. */
  a: {
    ad: 'kurucu',
    aciklama: 'kurucu kurulumu + giriş',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const A = await o.telefon('A', { kurulum }); // #a=<kısa kod> linkiyle
      dogrula((await A.acikPencereler()).includes('ovHesap'), 'kurulum yüklenince hesap penceresi açılmalı');
      dogrula((await A.page.textContent(SECICI.ana.birlik)) === kurulum.cfg.u, 'birlik adı kurulumdan gelmeli');

      const kurucu = await kurucuKur(A, { profil: KISILER.kurucu, sifre: 'kale1234' });
      dogrula(kurucu.ad === gorunenAd(KISILER.kurucu), 'görünen ad: ' + kurucu.ad);
      const satir = sunucu.hesapBul(kanal, kurucu.c);
      dogrula(satir.kurucu && satir.onay === 'onayli' && satir.ad_k === 'kemal aydın', 'sunucudaki hesap satırı');
      dogrula(satir.pub && satir.gizli, 'özel mesaj anahtarı (açık + şifreli özel) sunucuya kaydedilmeli');
      // kanal ve jetonu uygulama türetti: sunucunun gördüğü kanal, kurulumdan beklenenle aynı olmalı
      dogrula(sunucu.sonIstek({ telefon: 'A', ad: 'hesap', islem: 'kayit' }).kanal === kanal, 'uygulamanın türettiği kanal beklenen kanal değil');
      await sunucu.bekle(() => sunucu.satir(kanal, 'w' + kurucu.c), { aciklama: 'giriş sonrası izleyen kaydı (w<c>) yazılmadı' });

      // çıkış → yanlış şifre → doğru şifre
      await cikisYap(A);
      const yanlis = await girisYap(A, { ad: kurucu.girisAdi, sifre: 'yanlis-sifre' });
      dogrula(yanlis.durum === 'hata' && yanlis.ileti === 'Şifre yanlış', 'yanlış şifre iletisi: ' + JSON.stringify(yanlis));
      // çıkış telefonu boşaltır (v272): giriş kurulumsuz telefondan, kurulumu da getiren "kur" işleviyle yapılır
      dogrula(sunucu.sonIstek({ telefon: 'A', ad: 'kur', islem: 'giris' }).durum === 401, 'yanlış şifre 401 dönmeli');
      const giris = await girisYap(A, { ad: kurucu.girisAdi, sifre: 'kale1234' });
      dogrula(giris.durum === 'acildi', 'giriş: ' + JSON.stringify(giris));
      const h = await A.hesap();
      dogrula(h.c === kurucu.c && h.kurucu === true && h.onay === 'onayli', 'giriş sonrası hesap: ' + JSON.stringify(h));
      const ecdh = await A.depoOku('it_ecdh');
      dogrula(ecdh && ecdh.pub.x === satir.pub.x && !!ecdh.priv.d, 'özel anahtar girişte şifreden çözülüp geri yüklenmeli');
      dogrula(satir.oturum.length === 2, 'iki oturum açılmış olmalı (kayıt + giriş)');

      // menüde kurucu rozeti
      await A.page.click(SECICI.altSekme('menu'));
      await A.page.waitForSelector(SECICI.cekmece);
      dogrula(/Kurucu/.test(await A.page.textContent('#ckHes')), 'menüde "Kurucu" rozeti');
      yaz('   kurucu: ' + h.ad + ' · kod ' + h.c + ' · kanal …' + kanal.slice(-6));
    }
  },

  /** (b) İki telefon: B kurulum kodu olmadan başvurur, kurucu onaylar; A konvoya yazar, B görür; B özelden yanıtlar, A görür. */
  b: {
    ad: 'mesaj',
    aciklama: 'iki telefon: başvuru + onay, A yazar B görür, B özelden yanıtlar',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const A = await o.telefon('A', { kurulum });
      const kurucu = await kurucuKur(A);

      // B'de kurulum yok: başvuru "kur" işlevine gider; onaydan sonra kurulum sunucudan gelir
      const B = await o.telefon('B', {});
      dogrula((await B.depoOku('it_cfg')) == null, 'B kurulumsuz açılmalı');
      const bas = await basvur(B, { profil: KISILER.surucu, sifre: 'gecit1234' });
      dogrula(sunucu.sonIstek({ telefon: 'B', ad: 'kur', islem: 'kayit' }).durum === 200, 'başvuru "kur" işlevine gitmeli');
      dogrula(sunucu.bildirimler.some(x => x.kaynak === 'kur' && x.metin.includes(bas.ad)), 'başvuru bildirimi üretilmeli');
      await basvuruOnayla(A, 'Murat DEMİR');
      dogrula(/onaylansın/.test(A.sonOnay || ''), 'onay için onay penceresi sorulmalı: ' + A.sonOnay);
      const hb = await onayBekle(B);
      dogrula(hb.ad === bas.ad && !hb.kurucu, 'B hesabı: ' + JSON.stringify(hb));
      dogrula((await B.depoOku('it_cfg')).u === kurulum.cfg.u, 'B kurulumu sunucudan almalı');
      dogrula(sunucu.sonIstek({ telefon: 'B', ad: 'hesap', islem: 'giris' }).kanal === kanal, 'B aynı kanala girmeli');

      // A → herkese
      const m1 = 'Kol hazır, hareket 06.30';
      const k1 = await mesajGonder(A, m1);
      const s1 = satirCoz(kurulum, sunucu.satir(kanal, k1.ek).veri);
      dogrula(s1.txt === m1 && s1.kim.c === kurucu.c && s1.id === k1.ek.slice(1), 'mesaj satırı: ' + JSON.stringify(s1).slice(0, 200));
      dogrula(!!sunucu.satir(kanal, k1.ek).sil_h, 'mesaj satırı silme anahtarı özetiyle yazılmalı');
      await mesajBekle(B, m1);
      // bildirim içeriksizdir (R3-04): yalnız "Yeni mesaj (Konvoy)"; mesaj metni ve gönderen adı bildirime gitmez.
      // Bildirim isteği satır yazıldıktan sonra gider: yük altında biraz geç ulaşabilir, en çok 5 sn beklenir
      const genel = () => sunucu.bildirimler.find(x => x.kaynak === 'bildir' && x.metin === 'Yeni mesaj (Konvoy)') || null;
      for (let i = 0; i < 50 && !genel(); i++) await new Promise(r => setTimeout(r, 100));
      dogrula(!!genel(), 'mesaj bildirimi gönderilmeli: ' + JSON.stringify(sunucu.bildirimler.slice(-3)).slice(0, 300));
      dogrula(!sunucu.bildirimler.some(x => String(x.metin).includes(m1)), 'mesaj metni bildirimde olmamalı');

      // B → A'ya özel
      const m2 = 'Anlaşıldı komutanım, araç hazır';
      const bOnce = sunucu.bildirimler.length;
      const k2 = await mesajGonder(B, m2, { kime: 'Kemal AYDIN' });
      const s2 = satirCoz(kurulum, sunucu.satir(kanal, k2.ek).veri);
      // özel mesaj: satır grup anahtarıyla açılır ama metin yok; `oz` = { iv, ct } alıcının açık anahtarıyla (ECDH) şifreli
      dogrula(s2.to && s2.to.c === kurucu.c && s2.oz && typeof s2.oz.iv === 'string' && typeof s2.oz.ct === 'string' && !('txt' in s2), 'özel mesaj satırı: ' + JSON.stringify(s2).slice(0, 300));
      dogrula(!JSON.stringify(s2).includes('Anlaşıldı'), 'özel mesajın metni grup anahtarıyla okunamamalı (uçtan uca şifreli)');
      // bildirim isteği satır yazıldıktan sonra gider: yük altında sunucuya biraz geç ulaşabilir, en çok 5 sn beklenir
      const hedefli = () => sunucu.bildirimler.slice(bOnce).find(x => x.kaynak === 'bildir' && Array.isArray(x.hedef)) || null;
      for (let i = 0; i < 50 && !hedefli(); i++) await new Promise(r => setTimeout(r, 100));
      const yeniBildirim = sunucu.bildirimler.slice(bOnce),
        ozelBildirim = hedefli();
      dogrula(
        !!ozelBildirim && ozelBildirim.kaynak === 'bildir' && Array.isArray(ozelBildirim.hedef) && ozelBildirim.hedef.includes(kurucu.c) && !yeniBildirim.some(x => String(x.metin).includes('Anlaşıldı')),
        'özel mesaj bildirimi yalnız alıcıya, metinsiz gitmeli: ' + JSON.stringify(ozelBildirim).slice(0, 300)
      );
      await mesajBekle(A, m2, { kime: 'Murat DEMİR' });
      dogrula(!sunucu.bildirimler.slice(bOnce).some(x => String(x.metin).includes('Anlaşıldı')), 'özel mesajın metni hiçbir bildirimde olmamalı');
      yaz('   satırlar: ' + sunucu.satirlar(kanal, 'c').map(x => x.ek).join(', ') + ' · bildirim: ' + sunucu.bildirimler.length);
    }
  },

  /** (c) Yerel kurulumla intikal: önce paylaşımsız (sunucuya hiçbir şey yazılmaz), sonra paylaşımlı kurulum + hazır hesapla konum yazımı. */
  c: {
    ad: 'intikal',
    aciklama: 'yerel kurulumla intikali başlat, konumu yürüt, sunucuya konum yazıldığını doğrula',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const P = kurulum.cfg.p, bas = [P[0][4], P[0][5]], sonraki = [P[1][4], P[1][5]];

      // 1) hesapsız + paylaşımsız kurulum: intikal yerelde yürür, sunucuya konum gitmez
      const yerel = kurulumUret({ kanalli: false, birlik: 'Yerel Birlik' });
      const Y = await o.telefon('Y', { kurulum: yerel, kurulumYolu: 'yerel', konum: bas });
      dogrula((await Y.acikPencereler()).length === 0, 'paylaşımsız kurulumda hesap penceresi açılmamalı: ' + (await Y.acikPencereler()));
      await intikalBaslat(Y);
      await konumYurut(Y, { dan: bas, a: sonraki, hiz: 22, sure: 4000, kadar: async () => ((await Y.depoOku('it_sonFix')) || {}).sp > 0 });
      dogrula(sunucu.istekSay({ telefon: 'Y', ad: 'konum' }) === 0 && !sunucu.istekBul({ telefon: 'Y', tur: 'rest' }).length, 'paylaşımsız kurulum sunucuya konum yazmamalı/okumamalı');
      yaz('   paylaşımsız kurulum: intikal yerelde yürüdü, sunucuya ' + sunucu.istekSay({ telefon: 'Y', tur: 'islev', ad: 'konum' }) + ' konum isteği gitti');

      // 2) paylaşımlı kurulum (yerel depoya konmuş) + hazır hesap
      const hesap = hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true });
      const A = await o.telefon('A', { kurulum, kurulumYolu: 'yerel', hesap, konum: bas });
      dogrula((await A.acikPencereler()).length === 0, 'hazır hesapla hesap penceresi açılmamalı');
      await intikalBaslat(A);
      const ilk = await sunucu.bekle(() => sunucu.istekBul({ telefon: 'A', ad: 'konum', islem: 'yaz', ek: '' })[0], { aciklama: 'ilk konum yazılmadı' });
      dogrula(ilk.durum === 200 && ilk.kanal === kanal, 'ilk konum isteği: ' + istekOzeti(ilk));
      const k0 = satirCoz(kurulum, sunucu.satir(kanal).veri);
      dogrula(mesafe(k0.ll, bas) < 30 && k0.sc === hesap.c && k0.y === 'G', 'ilk konum kaydı: ' + JSON.stringify(k0).slice(0, 200));

      // araç yürür: sunucudaki konum başlangıçtan en az 150 m uzaklaşana dek (uygulama 8 sn'de bir yazar)
      const yuruyus = await konumYurut(A, {
        dan: bas, a: sonraki, hiz: 22, sure: 40000,
        kadar: () => { const k = satirCoz(kurulum, sunucu.satir(kanal).veri); return k.ll && mesafe(k.ll, bas) >= 150 ? k : null; }
      });
      const k1 = dogrula(yuruyus.kosul, 'sunucudaki konum ilerlemedi');
      dogrula(mesafe(k1.ll, yuruyus.konum) < 400 && k1.p > 100 && Math.abs(k1.sp - 22) < 1, 'ilerlemiş konum kaydı: ' + JSON.stringify(k1).slice(0, 200));
      // aynı şifreli gövde aktarma konusuna (ntfy: kurulumdaki c.t) da gönderilir; izleyenler canlı akışı oradan dinler
      const aktarma = sunucu.dis.ntfy.get(kurulum.cfg.c.t) || [];
      dogrula(aktarma.length >= 2 && Array.isArray(satirCoz(kurulum, aktarma[aktarma.length - 1].message).ll), 'konum ayrıca aktarma konusuna (ntfy) da şifreli gönderilmeli; ileti sayısı: ' + aktarma.length);
      yaz('   ' + sunucu.istekSay({ telefon: 'A', ad: 'konum', islem: 'yaz', ek: '' }) + ' konum yazımı · son: ' + k1.ll.map(x => x.toFixed(4)).join(', ') + ' · ilerleme ' + k1.p + ' m · hız ' + Math.round(k1.sp * 3.6) + ' km/sa');
    }
  },

  /** (d) Hızlı konvoy: A kurar ve izleme linkini paylaşır; B linki açar, konvoyu (aracı) canlı görür. */
  d: {
    ad: 'hizli',
    aciklama: 'hızlı konvoy + ikinci telefon izleme linkiyle açar ve aracı görür',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const P = kurulum.cfg.p, bas = [P[0][4], P[0][5]];
      const yer = sunucu.dis.yerler.find(y => y.ad === 'Yeşiltepe');
      const A = await o.telefon('A', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }), konum: bas, depo: { it_izle: 0 } });
      const hk = await hizliKonvoyKur(A, { varis: 'Yeşiltepe', plaka: '06 ABC 123', personel: 12 });
      dogrula(/Çınarlı → Yeşiltepe/.test(hk.ad), 'konvoy adı: ' + hk.ad);
      dogrula(hk.izlemeLinki === o.dunya.url + '#izle', 'izleme linkinde anahtar olmamalı: ' + hk.izlemeLinki);
      // güzergah herkese yayıldı, takip başladı, "başladı" mesajı atıldı
      const g = satirCoz(kurulum, sunucu.satir(kanal, 'g').veri);
      dogrula(g.pts.length === 2 && g.pts[1][2] === 'Yeşiltepe' && mesafe([g.pts[1][4], g.pts[1][5]], yer.ll) < 50, 'yayınlanan güzergah: ' + JSON.stringify(g.pts));
      await sunucu.bekle(() => sunucu.satir(kanal, ''), { aciklama: 'takip başlamadı (konum satırı yok)' });
      await sunucu.bekle(() => sunucu.satirlar(kanal, 'c').some(s => /HIZLI KONVOY başladı/.test(satirCoz(kurulum, s.veri).txt || '')), { aciklama: '"hızlı konvoy başladı" mesajı yok' });
      dogrula(sunucu.satirlar(kanal, 'p').length === 1, 'önceki güzergah plan olarak saklanmalı');

      // B: paylaşılan linki açar (kendi hesabıyla)
      const B = await o.telefon('B', { ac: false, kurulum, kurulumYolu: 'yerel', hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.surucu }), konum: [40.05, 35.17] });
      await B.adresAc(hk.izlemeLinki);
      await B.page.waitForFunction(() => { try { const c = JSON.parse(localStorage.getItem('it_cfg')); return c.p[c.p.length - 1][2] === 'Yeşiltepe'; } catch (_) { return false; } }, null, { timeout: 20000 });
      await bekle(async () => /Son konum: saat/.test((await izlemeDurumu(B)).sonKonum || ''), { zamanAsimi: 20000, aciklama: 'B konvoyun konumunu göremedi' });
      // konvoy hareket eder: B'nin ekranındaki konvoy hızı ve kalan yol güncellenir (B sunucuyu 6 sn'de bir yoklar)
      const yuruyus = await konumYurut(A, { dan: bas, a: yer.ll, hiz: 22, sure: 45000, kadar: async () => { const d = await izlemeDurumu(B); return +d.hiz > 0 ? d : null; } });
      const d1 = dogrula(yuruyus.kosul, 'B konvoyun hareketini göremedi');
      dogrula(d1.izliyor && Math.abs(+d1.hiz - 79) <= 2 && /^5[0-9] km$/.test(d1.kalan) && /^(yarın )?\d\d\.\d\d$/.test(d1.varisSaati), 'B göstergeleri: ' + JSON.stringify(d1));
      dogrula(sunucu.istekSay({ telefon: 'B', ad: 'konum', islem: 'yaz', ek: '' }) === 0, 'izleyen telefon konvoy konumu yazmamalı');
      yaz('   B görüyor: ' + d1.sonKonum + ' · ' + d1.hiz + ' km/sa · kalan ' + d1.kalan + ' · varış ' + d1.varisSaati);
    }
  },

  /** (e) Araç: A davet linkini paylaşır; B linkle açıp aracını seçer; A'nın "Konvoy durumu" penceresinde araç listelenir. */
  e: {
    ad: 'arac',
    aciklama: 'araç katılır, konvoy durumu penceresinde listelenir',
    async kos(o) {
      const { sunucu, kurulum, kanal } = o.dunya;
      const A = await o.telefon('A', { kurulum, hesap: hazirHesap(sunucu, kurulum, { profil: KISILER.kurucu, kurucu: true }) });
      // davet linki: Menü → Konvoy → Araç ekle (davet linki). Burada bilerek menü üzerinden gidilir (kullanıcı yolu);
      // adımların geri kalanı menü düğmesini kimliğiyle tetikler (menuSec varsayılanı), çekmecenin görünümüne bağlı değildir.
      await menuSec(A, MENU.aracDavet, { yol: 'cekmece' });
      const davet = await bekle(() => A.paylasilanLink(), { aciklama: 'davet linki paylaşılmadı' });
      dogrula(davet === o.dunya.url + '#arac', 'davet linkinde anahtar olmamalı: ' + davet);

      const sofor = hazirHesap(sunucu, kurulum, { profil: KISILER.surucu });
      const B = await o.telefon('B', { ac: false, kurulum, kurulumYolu: 'yerel', hesap: sofor, konum: [39.69, 34.41] });
      await B.adresAc(davet);
      dogrula((await B.depoOku('it_rol')) === 'arac', 'davet linki telefonu araç rolüne almalı');
      const k = await aracOlarakKatil(B, { plaka: '06 tnk 042', gorev: 'Sürücü' });
      dogrula(k.ek === 'v' + sofor.c, 'araç satırının eki v<hesap kodu> olmalı: ' + k.ek);
      const v = satirCoz(kurulum, sunucu.satir(kanal, k.ek).veri);
      dogrula(v.plaka === '06 TNK 042' && v.c === sofor.c && mesafe(v.ll, [39.69, 34.41]) < 30 && v.ayril === false, 'araç satırı: ' + JSON.stringify(v).slice(0, 220));

      const satir = await konvoydaAracBekle(A, '06 TNK 042');
      dogrula(/Murat DEMİR/.test(satir) && /Son konum: az önce/.test(satir), 'konvoy durumu satırı: ' + satir);
      dogrula(/^1 ?Araç/.test((await A.page.innerText(SECICI.konvoyDurumu.icerik)).replace(/\s+/g, ' ')), 'konvoy durumu özeti 1 araç göstermeli');
      yaz('   A görüyor: ' + satir.slice(0, 110));
    }
  }
};

// ─────────────────────────────────────────── koşturucu ───────────────────────────────────────────

async function birOrnek(tarayici, harf) {
  const ornek = ORNEKLER[harf], bas = Date.now();
  const dunya = await dunyaKur();
  const telefonlar = [];
  const o = {
    dunya,
    telefon: async (ad, sec = {}) => {
      const t = await telefonAc(tarayici, dunya.sunucu, { url: dunya.url, ad, ...sec });
      telefonlar.push(t);
      return t;
    }
  };
  let hata = null;
  try {
    await ornek.kos(o);
    // ortak son denetimler: uygulama hatasız çalıştı mı, sahte sunucu taklit etmediği bir şeyle karşılaştı mı
    for (const t of telefonlar) dogrula(t.hatalar().length === 0, t.ad + ' sayfasında hata: ' + t.hatalar().join(' | ').slice(0, 400));
    dogrula(dunya.sunucu.uyarilar.length === 0, 'sahte sunucu uyarıları: ' + dunya.sunucu.uyarilar.join(' | '));
    const engellenen = dunya.sunucu.istekBul(k => k.engellendi);
    dogrula(engellenen.length === 0, 'taklit edilmeyen dış istek: ' + engellenen.map(k => k.ad + k.yol.slice(0, 50)).join(' | '));
  } catch (e) {
    hata = e;
  }
  const goruntuler = [];
  for (const t of telefonlar) {
    try {
      goruntuler.push(path.relative(BURASI, await t.ekranGoruntusu(path.join(CIKTI, harf + '-' + ornek.ad + (hata ? '-HATA' : '') + '-' + t.ad + '.png'))));
    } catch (_) {}
  }
  if (hata) {
    yaz('   son istekler:\n' + dunya.sunucu.istekler.slice(-15).map(k => '     ' + istekOzeti(k)).join('\n'));
    yaz('   ' + dunya.sunucu.ozet().replace(/\n/g, '\n   '));
    for (const t of telefonlar) yaz('   ' + t.ad + ': açık pencereler ' + JSON.stringify(await t.acikPencereler().catch(() => '?')) + ' · toast ' + JSON.stringify(await t.toast().catch(() => '?')));
  }
  const istek = dunya.sunucu.istekler.length;
  for (const t of telefonlar) await t.kapat();
  await dunya.kapat();
  return { harf, ornek, hata, sure: Date.now() - bas, goruntuler, istek };
}

async function ana() {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (process.argv.includes('--liste')) {
    for (const [h, x] of Object.entries(ORNEKLER)) yaz('(' + h + ') ' + x.ad.padEnd(8) + x.aciklama);
    return 0;
  }
  const secilen = args.length ? args.map(a => Object.keys(ORNEKLER).find(h => h === a || ORNEKLER[h].ad === a) || a) : Object.keys(ORNEKLER);
  const bilinmeyen = secilen.filter(h => !ORNEKLER[h]);
  if (bilinmeyen.length) {
    yaz('Bilinmeyen örnek: ' + bilinmeyen.join(', ') + ' (bkz. --liste)');
    return 2;
  }
  const tarayici = await tarayiciAc({ headless: !process.argv.includes('--gor') });
  const sonuclar = [];
  try {
    for (const h of secilen) {
      yaz('▶ (' + h + ') ' + ORNEKLER[h].ad + ' — ' + ORNEKLER[h].aciklama);
      const s = await birOrnek(tarayici, h);
      sonuclar.push(s);
      yaz((s.hata ? '✖ BAŞARISIZ' : '✔ GEÇTİ') + ' (' + h + ') ' + s.ornek.ad + ' · ' + (s.sure / 1000).toFixed(1) + ' sn · ' + s.istek + ' istek · ' + s.goruntuler.join(', '));
      if (s.hata) yaz('   ' + String((s.hata && s.hata.stack) || s.hata).split('\n').slice(0, 6).join('\n   '));
    }
  } finally {
    await tarayici.close();
  }
  const kalan = sonuclar.filter(s => s.hata).length;
  yaz('\n' + (kalan ? 'SONUÇ: ' + kalan + '/' + sonuclar.length + ' örnek BAŞARISIZ' : 'SONUÇ: ' + sonuclar.length + '/' + sonuclar.length + ' örnek geçti') + ' · toplam ' + (sonuclar.reduce((a, s) => a + s.sure, 0) / 1000).toFixed(1) + ' sn');
  return kalan ? 1 : 0;
}

ana().then(
  kod => process.exit(kod),
  e => {
    console.error('Beklenmeyen hata:', e);
    process.exit(3);
  }
);
