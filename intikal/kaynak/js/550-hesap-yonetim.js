// ===== Yönetim: kim neyi görür, onay yetkilileri =====
const YON_OGE = [
  ['bFit', 'Tüm güzergah'],
  ['bFollow', 'Otobüsü takip'],
  ['bGG', 'Gece görüşü'],
  ['bIndir', 'Haritayı çevrimdışı indir'],
  ['bYt', 'Yol tarifi'],
  ['bPoi', 'Haritadaki yerler (filtre)'],
  ['bRadarYenile', 'Radar ve ışıkları yenile'],
  ['bDuzenle', 'Güzergah ve araçlar'],
  ['bRapor', 'İntikal raporu (PDF)'],
  ['bAyar', 'Bilgi notu ayarları'],
  ['bSes', 'Sesli uyarı'],
  ['bIzl', 'Hesap ve izleyenler'],
  ['bAracDavet', 'Araç ekle (davet linki)'],
  ['bAracKatil', 'Bu telefon bir araçta'],
  ['bIzci', 'Arka plan takibi'],
  ['bGuncel', 'Güncelle']
];
function benimSeviye() {
  const h = store.get('it_hesap') || {};
  return h.kurucu ? 3 : h.yetkili ? 2 : 1;
}
function yetkiUygula() {
  try {
    const gor = (store.get('it_ayar') || {}).gor || {},
      sv = benimSeviye(),
      need = { herkes: 1, yetkili: 2, kurucu: 3 };
    YON_OGE.forEach(([id]) => {
      const el = $(id);
      if (el) el.hidden = sv < (need[gor[id]] || 1);
    });
    const y = $('bYon');
    if (y) y.hidden = sv < 3;
  } catch (_) {}
}
function yonAc() {
  if (benimSeviye() < 3) return;
  const gor = (store.get('it_ayar') || {}).gor || {};
  $('ovMenu').classList.remove('open');
  $('yonListe').innerHTML = YON_OGE.map(
    ([id, ad]) =>
      '<label class="yonS"><span>' +
      esc(ad) +
      '</span><select data-id="' +
      id +
      '"><option value="herkes">Herkes</option><option value="yetkili">Onay yetkilileri ve ben</option><option value="kurucu">Sadece ben</option></select></label>'
  ).join('');
  $('yonListe')
    .querySelectorAll('select')
    .forEach(s_ => (s_.value = gor[s_.dataset.id] || 'herkes'));
  {
    const B = birlikAl();
    $('yonTabur').value = B.tabur || '';
    $('yonBirlik').value = birlikMetin(B);
  }
  $('ovYon').classList.add('open');
  birlikYukle().then(B => {
    $('yonTabur').value = B.tabur || '';
    $('yonBirlik').value = birlikMetin(B);
  });
}
async function yonKaydet() {
  const gor = {};
  $('yonListe')
    .querySelectorAll('select')
    .forEach(s_ => {
      if (s_.value !== 'herkes') gor[s_.dataset.id] = s_.value;
    });
  const h = store.get('it_hesap');
  const ay = Object.assign({}, store.get('it_ayar') || {}, { gor });
  const j = await hesapIstek({ islem: 'ayarKaydet', c: h.c, oturum: store.get('it_oturum') || '', veri: ay });
  if (j && j.tamam) {
    store.set('it_ayar', ay);
    yetkiUygula();
    $('ovYon').classList.remove('open');
    toast('Kaydedildi · tüm telefonlarda birkaç saniye içinde uygulanır');
  } else toast((j && j.hata) || 'Kaydedilemedi');
}

setTimeout(yetkiUygula, 500);
setInterval(() => {
  if (!document.hidden) {
    const h = store.get('it_hesap');
    if (h && h.c) hesapDurumKontrol(true);
  }
}, 90000);
