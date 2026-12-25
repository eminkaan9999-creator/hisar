// ===== Form 110 kâğıt çıktısı: ön yüz (kontroller) ve arka yüz (görev, km, imzalar, arıza, talimat) =====
// Kâğıt düzeni, başlıklar, alan sırası ve metinler v220 ile aynıdır. Görünüm: 85-gorev.css (.form-baski, @media print).
// Çıktı #baski (gövdenin doğrudan çocuğu, .kagit) içine yazılır; yazdırırken gövdeye baskiModu eklenir ve yalnız .kagit basılır.

// Form 110 çıktı görünümünü açar; "Yazdır / PDF" ve "Kapat" ekranda kalır, kâğıda çıkmaz
function formCikti(k, f) {
  if (!k || !f || !Array.isArray(f.bolumler) || !f.bolumler[0]) {
    toast('Form şablonu bulunamadı; çıktı alınamıyor');
    return;
  }
  const isa = c => (c === 'ok' ? 'V' : c === 'x' ? 'X' : c === 'g' ? '⊗' : '');
  // sayaç yazısı: "125.430" ve "125 430" yüz yirmi beş bin dört yüz otuzdur; yazılmadıysa 0 (toplam yazılmaz)
  const kmS = v =>
    +String(v || '')
      .replace(/[.\s]/g, '')
      .replace(/,\d*$/, '')
      .replace(/\D/g, '') || 0;
  const bk = ['Çıkış', 'Yol', 'Dönüş'],
    bi = bk.indexOf(k.bakim);
  const a = k.alan || {},
    e = k.ek || {},
    cev = k.cev || {},
    imza = d => (formResim(d) ? '<img class="form-baski-imza" src="' + esc(d) + '" alt="">' : '');
  let o = $('baski');
  if (!o) {
    o = document.createElement('div');
    o.id = 'baski';
    o.className = 'kagit form-baski';
    o.hidden = true;
    o.tabIndex = -1;
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-label', 'Form 110 çıktısı');
    o.addEventListener('click', ev => {
      const b = ev.target.closest('[data-is]');
      if (!b) return;
      if (b.dataset.is === 'yazdir') window.print();
      else if (b.dataset.is === 'kapat') formCiktiKapat();
    });
    document.body.append(o);
  }
  const kol = n => bk.map((b, j) => '<td class="form-baski-isaret">' + (j === bi ? esc(isa(cev['0-' + n])) : '') + '</td>').join('');
  o.innerHTML =
    '<div class="form-baski-ust yazdirma"><button type="button" class="dugme" data-is="kapat">' +
    ik('kapat') +
    'Kapat</button><button type="button" class="dugme ana" data-is="yazdir">' +
    ik('yazdir') +
    'Yazdır / PDF</button></div>' +
    '<div class="form-baski-sayfa"><h1 class="form-baski-baslik">TEKERLEKLİ ARAÇ GÜNLÜK GÖREV VE KORUYUCU BAKIM FORMU (FORM 110)</h1><table class="form-baski-tablo"><tr><td>1. Aracın birliği: <b>' +
    esc(a.birlik || '') +
    '</b></td><td>2. Aracın cinsi: <b>' +
    esc(a.cins || '') +
    '</b></td><td>3. Plaka no: <b>' +
    esc(a.plaka || k.plaka || '') +
    '</b></td></tr><tr><td>4. Kayıt no: <b>' +
    esc(a.kayit || '') +
    '</b></td><td>' +
    esc(a.gorevNo || '') +
    '</td><td>5. Tarih: <b>' +
    esc(a.tarih || new Date(k.t).toLocaleDateString('tr-TR')) +
    '</b></td></tr></table>' +
    '<p class="form-baski-uyari">YETKİ DIŞI ARIZALARDA KULLANICI BAKIM TEKNİSYENİNE BAŞVURUN</p><table class="form-baski-tablo"><tr><th>S.</th><th>6. Yapılacak kontroller / faaliyetler</th><th>Çıkış</th><th>Yol</th><th>Dönüş</th><th>8. Açıklamalar</th></tr>' +
    (f.bolumler[0].maddeler || [])
      .map(
        (m, n) =>
          '<tr><td>' +
          (n + 1) +
          '</td><td>' +
          (m.hb ? '(HB) ' : '') +
          esc(m.t) +
          '</td>' +
          kol(n) +
          '<td>' +
          esc((k.not || {})['0-' + n] || '') +
          '</td></tr>'
      )
      .join('') +
    '</table><p class="form-baski-not">Kullanılacak işaretler: V Tamam · X Arızalı · ⊗ Arızası giderildi' +
    (k.bakim ? ' · Bu form: <b>' + esc(k.bakim) + ' bakımı</b>' : '') +
    '</p></div>' +
    '<div class="form-baski-sayfa"><table class="form-baski-tablo"><tr><th>9. Görev</th><th>Faaliyet / güzergah</th><th>10. Zaman</th><th>11. Km</th><th>12. Per./yük</th><th>13. Araç komutanı</th><th>14. Araç sevk amiri</th><th>15. Birlik komutanı</th></tr>' +
    '<tr><td>' +
    esc(a.gorevNo || "1'inci görev") +
    '</td><td>' +
    esc(a.gorev || '') +
    '<br><small>' +
    esc(a.guz || '') +
    '</small></td><td>Çıkış ' +
    esc(a.cikisSaat || '') +
    '<br>Dönüş ' +
    esc(a.donusSaat || '') +
    '</td><td>' +
    esc(a.km || '') +
    (a.kmDonus
      ? ' → ' + esc(a.kmDonus) + (kmS(a.kmDonus) > kmS(a.km) && kmS(a.km) ? '<br>Toplam ' + (kmS(a.kmDonus) - kmS(a.km)) : '')
      : '') +
    '</td><td>' +
    esc(a.yuk || '') +
    '</td><td>' +
    esc(a.ak || '') +
    (k.imza && formResim(k.imza.a) ? '<br>' + imza(k.imza.a) : '') +
    '</td><td>' +
    esc(a.sevk || '') +
    '</td><td>' +
    esc(a.bk || '') +
    (k.durum === 'onayli' && k.karar
      ? '<br><small>Dijital onay: ' + esc(k.karar.ad) + ' · ' + new Date(k.karar.t).toLocaleString('tr-TR') + '</small>'
      : '') +
    '</td></tr><tr><td colspan="8">Sürücünün adı soyadı ve imzası: <b>' +
    esc(a.surucu || (k.kim || {}).ad || '') +
    '</b>' +
    (k.imza && formResim(k.imza.s) ? ' ' + imza(k.imza.s) : '') +
    '</td></tr></table><p class="form-baski-not">NOT: Görev dönüşünde birlik komutanına ve bölük/takım komutanına bilgi ver.</p>' +
    '<table class="form-baski-tablo"><tr><th>16-19. Kullanıcı bakım kısmı – arıza</th></tr><tr><td class="form-baski-ariza">' +
    esc(e.ariza || '') +
    '</td></tr><tr><th>20. Özel talimat</th></tr><tr><td><ol class="form-baski-liste">' +
    ((f.talimat && f.talimat.L) || []).map(x => '<li>' + esc(x) + '</li>').join('') +
    '</ol>' +
    (k.talOk ? '<b>✓ Sürücü tarafından okundu</b>' : '') +
    '</td></tr><tr><th>21. Yolda yapılan denetlemeler</th></tr><tr><td>' +
    esc(e.denetim || '') +
    '</td></tr><tr><td>İlave hususlar: ' +
    esc(e.ilave || k.ack || '') +
    '<br>Şehir içi park yerleri: ' +
    esc(e.park || '') +
    '<br>İrtibat telefon numaraları: ' +
    esc(e.tel || '') +
    '</td></tr></table>' +
    '<p class="form-baski-not">NOT: Form 110 kullanıldıktan sonra 1 (bir) yıl süre ile saklanacaktır. · HİSAR dijital form · ' +
    esc(k.id) +
    '</p></div>';
  gizle(o, false);
  document.body.classList.add('baskiModu');
  o.scrollTop = 0;
  geriEkle('baski', formCiktiKapat);
  document.addEventListener('keydown', formCiktiTus);
  o.focus({ preventScroll: true });
}
// Çıktı görünümünü kapatır (Kapat düğmesi, geri tuşu ya da Esc)
function formCiktiKapat() {
  gizle($('baski'), true);
  document.body.classList.remove('baskiModu');
  geriSil('baski');
  document.removeEventListener('keydown', formCiktiTus);
}
// Çıktı açıkken Esc ile kapatma
function formCiktiTus(e) {
  if (e.key === 'Escape') formCiktiKapat();
}
