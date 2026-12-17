// ===== Anlık bilgi notu (birlik formatı) =====
const AY_TSK = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];
function dtgNot(t) {
  const d = new Date(t || Date.now()),
    p = n => String(n).padStart(2, '0');
  return p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + ' ' + AY_TSK[d.getMonth()] + ' C ' + String(d.getFullYear()).slice(-2);
}
(() => {
  const yer0 = store.get('it_nyYer') || "172'nci Zh.Tug. 2'nci Tnk.TGK.K.lığı (HİSAR AÜB)";
  $('nyYer').value = yer0;
  $('nyTarih').value = dtgNot();
  $('nySimdi').onclick = () => {
    $('nyTarih').value = dtgNot();
  };
  $('nyBurada').onclick = async () => {
    toast('GPS konumu alınıyor…');
    const k = await benimKonum(10000);
    if (!k) {
      toast('Konum alınamadı');
      return;
    }
    const ll = k.ll;
    if (k.dog >= 800) toast('⚠️ Konum ±' + (k.dog / 1000).toFixed(1) + ' km sapmalı – Kesin Konum kapalı olabilir');
    const y = await yerAdiBul(ll);
    $('nyYer').value = (y.kisa + (y.uzun && y.uzun !== 'yer adı bulunamadı' ? ', ' + y.uzun.split(' · ')[0] : '')).toLocaleUpperCase('tr');
  };
  const metin = () => {
    const ol = $('nyOlay').value.trim(),
      yr = $('nyYer').value.trim(),
      tr_ = $('nyTarih').value.trim() || dtgNot();
    const mad = $('nyOzet')
      .value.split('\n')
      .map(x => x.trim().replace(/^\d+[\.\)]\s*/, ''))
      .filter(Boolean);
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
  };
  $('nyOlustur').onclick = () => {
    if (!$('nyOlay').value.trim()) {
      toast('OLAY kısmını yazın');
      $('nyOlay').focus();
      return;
    }
    if (!$('nyOzet').value.trim()) {
      toast('OLAY ÖZETİ için en az bir madde yazın');
      $('nyOzet').focus();
      return;
    }
    store.set('it_nyYer', $('nyYer').value.trim());
    $('nyMetin').textContent = metin();
    $('nyCikti').hidden = false;
    setTimeout(() => $('nyCikti').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  $('nyKopya').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('nyMetin').textContent);
      toast('✅ Kopyalandı');
    } catch (_) {
      toast('Kopyalanamadı');
    }
  };
  $('nyPaylas').onclick = async () => {
    const t = $('nyMetin').textContent;
    try {
      if (navigator.share) await navigator.share({ text: t });
      else {
        await navigator.clipboard.writeText(t);
        toast('Kopyalandı');
      }
    } catch (_) {}
  };
  $('nyKonvoy').onclick = async () => {
    if (await msjGonder($('nyMetin').textContent.slice(0, 2000), '')) toast('Konvoya gönderildi');
  };
  $('ovNot').addEventListener('click', () => {}, { once: true });
})();
