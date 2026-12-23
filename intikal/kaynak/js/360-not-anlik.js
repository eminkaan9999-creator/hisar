// ===== Anlık bilgi notu ("Başka olay" sekmesi; birlik biçimi) =====
const AY_TSK = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];
// Tarih-saat grubu: "121600 ARA C 26"
function dtgNot(t) {
  const d = new Date(t || Date.now()),
    p = n => String(n).padStart(2, '0');
  return p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + ' ' + AY_TSK[d.getMonth()] + ' C ' + String(d.getFullYear()).slice(-2);
}
// Olay yeri kutusunun ilk değeri: son yazılan yer, yoksa bu kurulumun olay yeri ya da birlik adı (R2-35: kaynakta sabit ad yok)
function anlikYerVarsayilan() {
  return store.get('it_nyYer') || (CFG && CFG.n && nbS(CFG.n.y)) || (CFG && nbS(CFG.u)) || '';
}
// Birlik biçimindeki not (biçim v220 ile birebir): olay, olay yeri, tarih-saat grubu ve numaralanan özet maddeleri
function anlikMetinYap(ol, yr, tr_, mad) {
  return (
    'Komutanım Müsaadenizle;\n\nOLAY:\n' +
    ol +
    '\n\nOLAY YERİ:\n' +
    yr +
    '\n\nOLAY TARİHİ:\n' +
    tr_ +
    '\n\nOLAY ÖZETİ:\n\n' +
    mad.map((m, i) => i + 1 + '. ' + m).join('\n\n') +
    '\n\nArz ederim.'
  );
}
// Satır başındaki sıra numarası: "1. …", "2) …" ("14.20" saattir) · sırasını sayıyla yazan sözler: "2. Takım", "1. araçta", "3. günde"
const ANLIK_NO = /^(\d+)[.)](?!\d)\s*(.*)$/,
  ANLIK_SIRA =
    /^(takım|bölü[kğ]|tabur|tugay|alay|tümen|kolordu|ordu|tim|manga|kısım|kısm|grup|ara[çc]|gün|nokta|kilometre|(?:tk|bl|tb|tug|km|mknz)(?![a-zçğıöşü]))/;
// Anlık notun metni (kutulardan)
function anlikMetin() {
  const ol = $('nyOlay').value.trim(),
    yr = $('nyYer').value.trim(),
    tr_ = $('nyTarih').value.trim() || dtgNot();
  let mad = $('nyOzet')
    .value.split('\n')
    .map(x => x.trim())
    .filter(Boolean);
  /* Elle konan sıra numaraları atılır (yenisi yazılır): her satır kendi sırasını taşıyorsa metin yazıldığı gibi çıkar; yalnız bazı satırlar
     numaralıysa 1'den başlayıp artmalı ve sıra sayısı olmamalıdır. "14.20 sularında…" ve "2. Takım aracında…" satırının başı sayı diye
     siliniyordu (v259) */
  const L_ = mad.map(x => ANLIK_NO.exec(x)),
    no = L_.filter(Boolean);
  if (
    no.length &&
    (L_.every((m, i) => m && +m[1] === i + 1) ||
      (+no[0][1] === 1 && no.every((m, i) => (!i || +m[1] > +no[i - 1][1]) && !ANLIK_SIRA.test(m[2].toLocaleLowerCase('tr')))))
  )
    mad = mad.map(x => x.replace(ANLIK_NO, '$2'));
  return anlikMetinYap(ol, yr, tr_, mad);
}
// Yazılanları taslağa kaydeder (pencere kapansa da uygulama yenilense de kaybolmaz); yol kaydından kendiliğinden yazılanlar taslağa girmez
function anlikTaslakYaz() {
  const el = id => ($(id).dataset.oto === '1' ? '' : $(id).value),
    o = el('nyOlay'),
    z = el('nyOzet'),
    t = $('nyTarih').dataset.elle === '1' ? $('nyTarih').value : '';
  notTaslakYaz('olay', o.trim() || z.trim() || t ? { o, z, t, ts: Date.now() } : null);
}
// "Başka olay" sekmesi açılırken: elle değiştirilmemiş tarih-saat grubu şimdiye çekilir, boş kutular yol kaydından doldurulur (365)
function anlikHazirla() {
  if ($('nyTarih').dataset.elle !== '1') $('nyTarih').value = dtgNot();
  try {
    anlikOtoDoldur();
  } catch (_) {}
  if (!$('nyYer').value.trim()) $('nyYer').value = anlikYerVarsayilan();
}
// Zorunlu kutu boşsa işaretler, söyler ve oraya götürür
function anlikEksik(id, ileti) {
  const el = $(id);
  if (el.value.trim()) {
    el.removeAttribute('aria-invalid');
    return false;
  }
  el.setAttribute('aria-invalid', 'true');
  toast(ileti);
  el.focus();
  return true;
}
{
  $('nyYer').value = anlikYerVarsayilan();
  $('nyTarih').value = dtgNot();
  const d = notTaslak().olay;
  if (d && typeof d === 'object') {
    $('nyOlay').value = d.o || '';
    $('nyOzet').value = d.z || '';
    // taslakta yalnız kullanıcının yazdıkları durur: yol kaydı bunların üstüne yazmaz
    ['nyOlay', 'nyOzet'].forEach(id => ($(id).dataset.elle = $(id).value.trim() ? '1' : ''));
    if (d.t && Date.now() - (d.ts || 0) < 24 * 3600e3) {
      $('nyTarih').value = d.t;
      $('nyTarih').dataset.elle = '1';
    }
  }
}
['nyOlay', 'nyOzet', 'nyTarih', 'nyYer'].forEach(id =>
  $(id).addEventListener('input', () => {
    if (id === 'nyTarih') $('nyTarih').dataset.elle = '1';
    else {
      // elle yazılan kutu yol kaydıyla yenilenmez (boşaltılırsa yeniden doldurulabilir)
      $(id).dataset.elle = $(id).value.trim() ? '1' : '';
      $(id).dataset.oto = '';
    }
    $(id).removeAttribute('aria-invalid');
    clearTimeout(anlikTaslakYaz.z);
    anlikTaslakYaz.z = setTimeout(anlikTaslakYaz, 400);
  })
);
Object.assign(NOT_DUGME, {
  nySimdi: () => {
    $('nyTarih').value = dtgNot();
    $('nyTarih').dataset.elle = '';
    anlikTaslakYaz();
  },
  nyBurada: b =>
    dugmeKilit(b, async () => {
      const k = await benimKonum(10000);
      if (!k) {
        toast('Konum alınamadı');
        return;
      }
      if (k.dog >= 800) toast('Konum ±' + ondalik(k.dog / 1000) + ' km sapmalı; Kesin Konum kapalı olabilir');
      const y = await yerAdiBul(k.ll);
      $('nyYer').value = (y.kisa + (y.uzun && y.uzun !== 'yer adı bulunamadı' ? ', ' + y.uzun.split(' · ')[0] : '')).toLocaleUpperCase(
        'tr'
      );
      $('nyYer').dataset.elle = '1';
      $('nyYer').dataset.oto = '';
      $('nyYer').removeAttribute('aria-invalid');
    }),
  nyOlustur: () => {
    if (anlikEksik('nyOlay', 'Olay kısmını yazın') || anlikEksik('nyOzet', 'Olay özeti için en az bir madde yazın')) return;
    anlikYerHatirla();
    yaz($('nyMetin'), anlikMetin());
    gizle($('nyCikti'), false);
    anlikTaslakYaz();
    anlikKonvoyaGonder(); // not uygulama içinden de gider (365)
    requestAnimationFrame(() => $('nyCikti').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  },
  nyKopya: async () => {
    try {
      await navigator.clipboard.writeText($('nyMetin').textContent);
      toast('Kopyalandı');
    } catch (_) {
      toast('Kopyalanamadı; metni basılı tutup kopyalayın');
    }
  },
  nyPaylas: () => notMetinPaylas($('nyMetin').textContent),
  nyKonvoy: b =>
    dugmeKilit(b, async () => {
      toast(notGittiYazi(await notKonvoyaGonder($('nyMetin').textContent, 'o')) || 'Gönderilemedi');
    }),
  notOlayYeni: async () => {
    if (!(await onay('Not temizlensin mi?', 'Olay ve olay özeti boşaltılır; olay yeri korunur.', { evet: 'Temizle', tehlike: true })))
      return;
    $('nyOlay').value = '';
    $('nyOzet').value = '';
    ['nyOlay', 'nyOzet'].forEach(id => ($(id).dataset.elle = $(id).dataset.oto = ''));
    $('nyTarih').dataset.elle = '';
    $('nyTarih').value = dtgNot();
    yaz($('nyMetin'), '');
    gizle($('nyCikti'), true);
    notTaslakYaz('olay', null);
    $('nyOlay').focus();
  }
});
