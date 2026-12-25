// ===== Uygulamanın sesi · motor: sözü ayrı bir işçide sese çevirir =====
// Motor (ses-modeli/motor.mjs) depodan okunup Blob ile modül işçisi olarak açılır: harita takılmaz, internet gerekmez. Yaklaşık
// 175 MB bellek tutar; bu yüzden birkaç dakika kullanılmayınca ve uygulama arka plana geçince kapatılır, gerekince yeniden açılır (≈2 sn).
const SMOT = { w: null, p: null, acik: false, is: new Map(), no: 0, kapT: 0, hata: 0 };
const SMOT_BOS = 3 * 60000;
/* Sesler: modeldeki adı · kazanç: iki ses de konuşma sırasında aynı yükseklikte (≈ −17 dB) · ayar: motora verilen tohum (aynı söz hep
   aynı okunur), gürültü (küçük: sesler daha temiz) ve süzgeç (araç gürültüsünde anlaşılırlık; konuşma tanımayla ölçülerek seçildi). */
const SES_AYAR = {
  erkek: {
    ses: 'male_1',
    kazanc: 2.5,
    ayar: {
      tohum: 42,
      isi: 0.15,
      suz: [
        ['kes', 95],
        ['raf', 265, -5],
        ['tepe', 3200, 6.5]
      ]
    }
  },
  kadin: {
    ses: 'female_2',
    kazanc: 1.65,
    ayar: {
      tohum: 42,
      isi: 0.15,
      suz: [
        ['kes', 130],
        ['raf', 280, -2],
        ['tepe', 3200, 4]
      ]
    }
  }
};

/* Nöbet: motor yüklenirken telefon belleksiz kalıp sayfayı kapatırsa hata yakalanamaz. Yüklemeden önce iz bırakılır, motor açılıp 3 sn
   ayakta kalınca silinir. Açılışta iz duruyorsa yükleme sırasında uygulama kapanmıştır; art arda iki kez olursa bir hafta telefonun
   sesi kullanılır. */
function sesMotorNobet(durum) {
  if (durum === 'basla') store.set('it_sesKur', { t: Date.now(), n: ((store.get('it_sesKur') || {}).n || 0) + 1 });
  else if (durum === 'tamam') store.del('it_sesKur');
  else {
    const o = store.get('it_sesKur');
    if (o && o.n >= 2) {
      store.set('it_sesAra', Date.now() + 7 * 864e5);
      store.del('it_sesKur');
    }
  }
}
sesMotorNobet('acilis');

// Motoru açar (açıksa aynısı); hazır olunca biter, olamazsa hata verir
function sesMotorAc() {
  clearTimeout(SMOT.kapT);
  if (SMOT.p) return SMOT.p;
  const p = (SMOT.p = (async () => {
    const kod = await sesDepoIs('dosya', 'readonly', d => d.get(SES_PAKET.dosya[0][2]));
    if (!kod) throw new Error('motor telefonda yok');
    const adres = URL.createObjectURL(new Blob([kod], { type: 'text/javascript' })),
      w = (SMOT.w = new Worker(adres, { type: 'module' }));
    sesMotorNobet('basla');
    await new Promise((coz, red) => {
      const z = setTimeout(red, 60000, new Error('motor açılmadı'));
      const dus = h => {
        clearTimeout(z);
        red(h);
        if (SMOT.w === w) sesMotorKapat(h);
      };
      w.onerror = e => {
        if (e.preventDefault) e.preventDefault();
        dus(new Error('işçi: ' + (e.message || 'açılamadı')));
      };
      w.onmessage = ({ data: m }) => {
        if (m.kuruldu) {
          clearTimeout(z);
          URL.revokeObjectURL(adres);
          setTimeout(() => SMOT.w === w && sesMotorNobet('tamam'), 3000);
          return coz();
        }
        if (m.id === 0) return dus(new Error(m.hata));
        const is = SMOT.is.get(m.id);
        if (is) is.ileti(m);
      };
      w.postMessage({ is: 'kur', paket: SES_PAKET, sesler: [SES_AYAR[sesTuru() === 'kadin' ? 'kadin' : 'erkek'].ses] });
    });
    SMOT.acik = true;
  })());
  p.catch(h => SMOT.p === p && sesMotorKapat(h));
  return p;
}
// Motoru kapatır (belleği geri verir); süren işler hatayla biter
function sesMotorKapat(h) {
  clearTimeout(SMOT.kapT);
  const w = SMOT.w,
    L = [...SMOT.is.values()];
  SMOT.w = SMOT.p = null;
  SMOT.acik = false;
  SMOT.is.clear();
  if (w)
    try {
      w.terminate();
    } catch (_) {}
  if (w && h) SMOT.hata++; /* iki kez üst üste açılamayan ya da takılan motor bu oturumda beklenmez (160) */
  sesMotorNobet('tamam'); /* sayfa ayakta: yükleme uygulamayı düşürmedi */
  L.forEach(x => x.red(h || new Error('kapandı')));
}
// İş bitince: birkaç dakika boş kalırsa kapanır
function sesMotorDinlen() {
  clearTimeout(SMOT.kapT);
  if (SMOT.w && !SMOT.is.size) SMOT.kapT = setTimeout(sesMotorKapat, document.hidden ? 5000 : SMOT_BOS);
}
/* Söz birimlerini üretir. birim: ['metin', …] · ses: 'erkek' | 'kadin' · parca(b, pcm): b. birimin yeni parçası (24 kHz) ·
   bitti(b, tam): birim bitti (tam: süre sınırına takılmadı) · bastan(b): birim baştan üretilecek (önceden hazırlanan söz yarıda kaldı).
   Dönen: { kes(), son: Promise } */
function sesUret(birim, ses, { parca, bitti, bastan, hazirlik }) {
  const id = ++SMOT.no,
    A = SES_AYAR[ses];
  let kesik = false;
  const son = sesMotorAc().then(
    () =>
      new Promise((coz, red) => {
        if (kesik) return red(new Error('kesildi'));
        let z = 0;
        const birak = f => x => {
            clearTimeout(z);
            SMOT.is.delete(id);
            sesMotorDinlen();
            f(x);
          },
          tamam = birak(coz),
          hata = birak(red);
        // bir parça için en çok 20 sn: takılan motor kapatılır, telefonun sesi okur
        const nobet = () => {
          clearTimeout(z);
          if (!hazirlik) z = setTimeout(() => sesMotorKapat(new Error('motor yanıt vermedi')), 20000);
        };
        SMOT.is.set(id, {
          red: hata,
          ileti(m) {
            nobet();
            if (m.pcm) parca(m.b, m.pcm);
            else if (m.son) {
              SMOT.hata = 0;
              bitti(m.b, !!m.tam);
            } else if (m.bastan) bastan && bastan(m.b);
            else if (m.bitti) tamam();
            else if (m.hata) hata(new Error(m.hata));
          }
        });
        nobet();
        SMOT.w.postMessage({ is: 'soyle', id, birim, ses: A.ses, ayar: A.ayar, hazirlik: hazirlik ? 1 : 0 });
      })
  );
  return {
    son,
    kes() {
      kesik = true;
      const x = SMOT.is.get(id);
      if (!x) return;
      if (SMOT.w) SMOT.w.postMessage({ is: 'kes', id });
      x.red(new Error('kesildi'));
    }
  };
}
// Birazdan konuşulacaksa (intikal başladı, asistan açıldı, ses penceresi) motor önceden açılır: ilk söz beklemesin
function sesMotorIsit() {
  if (sesTuru() === 'telefon' || !sesOlur()) return;
  sesPaketBak().then(var_ => {
    if (var_) sesMotorAc().then(sesMotorDinlen, () => {});
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sesMotorDinlen(); /* arka planda bellek tutulmaz: telefon uygulamayı kapatmasın */
});
