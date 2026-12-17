// ===== Hesap alanının düğme ve olay bağlantıları; pencereler ortak altyapıyla açılır, temizlik "pencere:kapandi" olayında =====

// Hesap penceresindeki tıklamalar: sekmeler, şifre göster, durum, çıkış, kurulum kodu ve oturum görünümündeki satırlar
function hsTikla(e) {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  if (t.dataset.k && t.closest('#hsSek')) return hsModAyarla(t.dataset.k);
  switch (t.id || t.dataset.is) {
    case 'hsGoster':
      return hsSifreGoster($('hsSifre').type === 'password');
    case 'hsKodVar':
      return pencereAc('kur');
    case 'hsDurumB':
      return KB && !CFG ? hsKurYokla(true) : hesapDurumKontrol(false);
    case 'hsCikB':
      return hsCikTikla();
    case 'profil':
      return profilAc(false);
    case 'profilTamamla':
      return profilAc(true);
    case 'izl':
      pencereKapat('ovHesap');
      return izlAc();
  }
}
// Hesap penceresinin ikincil düğmesi: başvurudan vazgeç, ret görünümünden forma dön ya da çıkış yap
function hsCikTikla() {
  if (KB && !CFG) {
    KB = null;
    clearTimeout(KB_Z);
    return hesapDurumGoster();
  }
  if (!store.get('it_hesap') && HS_RED) {
    HS_RED = '';
    hsModAyarla('giris');
    return hesapDurumGoster();
  }
  hesapCikis();
}
// Hesaplar ve izleyenler penceresindeki tıklamalar: sekme, çıkış / giriş, yenileme, başvuru kararı ve hesap satırı
function izlTikla(e) {
  const t = e.target.closest('button, [data-c]');
  if (!t || t.disabled) return;
  if (t.dataset.k && t.closest('#izlSek')) return izlSekme(t.dataset.k);
  if (t.id === 'kimDegis') {
    if (store.get('it_hesap')) return hesapCikis();
    pencereKapat('ovIzl');
    return hesapAc();
  }
  const is = t.dataset.is;
  if (is === 'listeYenile') return Promise.all([hesapListesi(), izlListeYukle()]);
  if (is === 'izlYenile') return izlListeYukle();
  if (is === 'yenidenGiris') return hesapYenidenGiris();
  const kart = t.closest('.hsp-basvuru');
  if (kart && t.dataset.k) return hsKararVer(kart.dataset.c, t.dataset.k, t);
  if (t.matches('#hsListe button.satir[data-c]')) hsKararAc(t.dataset.c);
}
// Yönetim penceresindeki tıklamalar: sekme, görünürlük seçimi, bölük ekle / sil
function yonTikla(e) {
  const t = e.target.closest('button');
  if (!t || t.disabled) return;
  if (t.dataset.k && t.closest('#yonSek')) return yonSekme(t.dataset.k);
  if (t.dataset.d) {
    t.parentNode.querySelectorAll('[data-d]').forEach(b => b.setAttribute('aria-pressed', String(b === t)));
    return;
  }
  if (t.dataset.is === 'bolukEkle') return yonBolukEkle();
  if (t.dataset.is === 'bolukSil') {
    t.closest('.yon-boluk').remove();
    $('yonBolukler')._hy = null;
    YON_DEGISTI = true;
  }
}

setTimeout(() => {
  // eski bağlantılar (230, 191) etkisizleşir: bu düğmeler artık yalnız buradan bağlanır
  ['hsGiris', 'hsKayit', 'hsKapat', 'izlKapat', 'pfKaydet', 'hsGoster', 'kimDegis', 'yonKapat'].forEach(id => {
    if ($(id)) $(id).onclick = null;
  });
  $('hsSifre').onkeydown = null;
  $('bIzl').onclick = izlAc;
  $('bYon').onclick = yonAc;
  $('bProfil').onclick = () => profilAc(false);
  $('ovHesap').addEventListener('click', hsTikla);
  $('hsForm').addEventListener('submit', e => {
    e.preventDefault();
    hesapIslem(HS_MOD === 'kayit' ? 'kayit' : 'giris');
  });
  $('hsForm').addEventListener('input', e => {
    if (e.target.hasAttribute('aria-invalid')) hsAlanHata(e.target, '');
  });
  $('ovHesap').addEventListener('pencere:kapandi', e => {
    if (e.target !== $('ovHesap')) return;
    hsSifreTemizle();
    hsHataTemizle('hs');
    hsDurYaz('');
  });
  $('kur').addEventListener('pencere:kapandi', e => {
    if (e.target === $('kur') && pencereAcikMi('ovHesap')) hesapDurumGoster();
  });
  $('pfForm').addEventListener('submit', e => {
    e.preventDefault();
    profilKaydet();
  });
  $('ovIzl').addEventListener('click', izlTikla);
  $('ovIzl').addEventListener('pencere:kapandi', e => {
    if (e.target === $('ovIzl')) pencereKapat('ovHsKarar');
  });
  $('ovHsKarar').addEventListener('click', e => {
    const t = e.target.closest('#hkAlt [data-k]');
    if (t && !t.disabled) hsKararVer($('ovHsKarar').dataset.c, t.dataset.k, t);
  });
  $('ovYon').addEventListener('click', yonTikla);
  $('yonBolukler').addEventListener('input', e => {
    YON_DEGISTI = true;
    if (e.target.hasAttribute('aria-invalid')) hsAlanHata(e.target, '');
  });
  $('yonKaydet').onclick = yonKaydet;
  $('yonBirlikK').onclick = birlikKaydet;
  $('yonHesaplar').onclick = () => {
    pencereKapat('ovYon');
    izlAc();
  };
  $('ovYeniS').addEventListener('click', rehberTikla);
  $('ysAra').addEventListener('input', rehberAra);
  $('ovYeniS').addEventListener('pencere:kapandi', e => {
    if (e.target === $('ovYeniS')) clearTimeout(RH.zt);
  });
  // mesaj penceresindeki "yeni sohbet" ve süzgeç düğmeleri (eskiden 690'daydı; mesaj alanı devralınca oraya taşınır)
  try {
    document.querySelectorAll('#msjSuz [data-s]').forEach(
      b =>
        (b.onclick = () => {
          MS.suz = b.dataset.s;
          sohbetCiz();
        })
    );
    $('msjYeniB').onclick = yeniSohbet;
  } catch (_) {}
  // bütün pencereler kapanınca eksik profil bir kez sorulur
  document.addEventListener('pencere:kapandi', () => {
    if (!document.querySelector('.ov.open')) setTimeout(profilEksikKontrol, 400);
  });
  document.addEventListener('visibilitychange', hesapGorunurOldu);
  addEventListener('online', hsCevrimdisiGoster);
  addEventListener('offline', hsCevrimdisiGoster);
  hesapDurumGoster();
  yetkiUygula();
  hesapMenuGuncelle();
  hesapDenetimPlanla(2500);
  izleyenPlanla(3000);
  basvuruPlanla(6000);
  // açılışta durum denetimi bittikten sonra eksik profil bir kez sorulur (o an pencere açıksa kapanınca)
  setTimeout(profilEksikKontrol, 5000);
}, 0);
