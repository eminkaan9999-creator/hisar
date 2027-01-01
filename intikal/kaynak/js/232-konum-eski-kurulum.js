// ===== Traccar kurulmuş telefonlar (v271'e dek kilitliyken konum o uygulamadan gelirdi) =====

/* Konumu artık yalnız bu uygulama gönderir. Traccar'dan konumu gelmiş telefonda (it_izci.g: konumunun geldiği anahtarlar, it_izci.k: bilinen
   son yeri) silinmesi gerektiği yolda değilken, "Tamam" denene dek kartla söylenir. Öbür telefonlarda kayıtlar açılışta silinir. */
(() => {
  const o = store.get('it_izci'),
    sil = () => ['it_izci', 'it_izGiz'].forEach(k => store.del(k));
  if (!(o && (o.k || Object.keys(o.g || {}).length))) return sil();
  let el = null;
  const yolda = () => (watchId != null && speed > 4.5) || (CK.w != null && CK.sp > 4.5) || (AR.w != null && AR.sp > 4.5),
    kaldir = () => {
      if (el) katDegisti(false);
      if (el) el.remove();
      el = null;
    },
    saat = setInterval(() => {
      if (yolda()) return kaldir();
      if (el || document.hidden || iosKurulum() || guncelMesgul()) return;
      el = document.createElement('div');
      el.id = 'eskiTakip';
      el.className = 'bildiri bilgi eski-takip';
      el.setAttribute('role', 'status');
      el.innerHTML =
        ik('konum') +
        '<div><b>Traccar artık gerekmiyor</b><p><span>Konumunuzu artık yalnız bu uygulama, şifreleyerek gönderir. </span>' +
        'Traccar Client kuruluysa telefonunuzdan silin.</p></div><button type="button" class="dugme kucuk ana">Tamam</button>';
      el.lastChild.onclick = () => {
        clearInterval(saat);
        sil();
        kaldir();
      };
      katDegisti(true); // altındaki haritaya uzanan parmak "Tamam"a basmış olmaz (005)
      ($('anaYuvaPanel') || $('anaYuvaUst') || document.body).append(el);
    }, 3000);
})();
