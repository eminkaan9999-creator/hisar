// ===== v138: Form 110 arka yüzü (görev, km, imzalar, arıza) ve kâğıt formu çıktısı =====
function formCikti(k, f) {
  const S = {};
  (f.secenek || []).forEach(x => (S[x.k] = x));
  const isa = c => (c === 'ok' ? 'V' : c === 'x' ? 'X' : c === 'g' ? '⊗' : '');
  const bk = ['Çıkış', 'Yol', 'Dönüş'],
    bi = bk.indexOf(k.bakim);
  const a = k.alan || {},
    e = k.ek || {};
  let o = $('baski');
  if (!o) {
    o = document.createElement('div');
    o.id = 'baski';
    document.body.append(o);
  }
  const kol = n => bk.map((b, j) => '<td class="bkH">' + (j === bi ? esc(isa(k.cev['0-' + n])) : '') + '</td>').join('');
  o.innerHTML =
    '<div class="bkUst"><button onclick="window.print()">🖨 Yazdır / PDF</button><button onclick="document.body.classList.remove(\'baskiModu\')">✕ Kapat</button></div>' +
    '<div class="bkSayfa"><h1>TEKERLEKLİ ARAÇ GÜNLÜK GÖREV VE KORUYUCU BAKIM FORMU (FORM 110)</h1><table class="bkT"><tr><td>1. Aracın birliği: <b>' +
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
    '<p class="bkUy">YETKİ DIŞI ARIZALARDA KULLANICI BAKIM TEKNİSYENİNE BAŞVURUN</p><table class="bkT bkM"><tr><th>S.</th><th>6. Yapılacak kontroller / faaliyetler</th><th>Çıkış</th><th>Yol</th><th>Dönüş</th><th>8. Açıklamalar</th></tr>' +
    f.bolumler[0].maddeler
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
    '</table><p class="bkK">Kullanılacak işaretler: V Tamam · X Arızalı · ⊗ Arızası giderildi' +
    (k.bakim ? ' · Bu form: <b>' + esc(k.bakim) + ' bakımı</b>' : '') +
    '</p></div>' +
    '<div class="bkSayfa"><table class="bkT"><tr><th>9. Görev</th><th>Faaliyet / güzergah</th><th>10. Zaman</th><th>11. Km</th><th>12. Per./yük</th><th>13. Araç komutanı</th><th>14. Araç sevk amiri</th><th>15. Birlik komutanı</th></tr>' +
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
    (a.kmDonus ? ' → ' + esc(a.kmDonus) + '<br>Toplam ' + (Math.max(0, (+a.kmDonus || 0) - (+a.km || 0)) || '') : '') +
    '</td><td>' +
    esc(a.yuk || '') +
    '</td>' +
    '<td>' +
    esc(a.ak || '') +
    (k.imza && k.imza.a ? '<br><img class="bkImza" src="' + k.imza.a + '">' : '') +
    '</td><td>' +
    esc(a.sevk || '') +
    '</td><td>' +
    esc(a.bk || '') +
    (k.durum === 'onayli' && k.karar
      ? '<br><small>Dijital onay: ' + esc(k.karar.ad) + ' · ' + new Date(k.karar.t).toLocaleString('tr-TR') + '</small>'
      : '') +
    '</td></tr>' +
    '<tr><td colspan="8">Sürücünün adı soyadı ve imzası: <b>' +
    esc(a.surucu || k.kim.ad) +
    '</b>' +
    (k.imza && k.imza.s ? ' <img class="bkImza" src="' + k.imza.s + '">' : '') +
    '</td></tr></table><p class="bkK">NOT: Görev dönüşünde birlik komutanına ve bölük/takım komutanına bilgi ver.</p>' +
    '<table class="bkT"><tr><th>16-19. Kullanıcı bakım kısmı – arıza</th></tr><tr><td style="height:40px">' +
    esc(e.ariza || '') +
    '</td></tr><tr><th>20. Özel talimat</th></tr><tr><td><ol>' +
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
    '<p class="bkK">NOT: Form 110 kullanıldıktan sonra 1 (bir) yıl süre ile saklanacaktır. · HİSAR dijital form · ' +
    esc(k.id) +
    '</p></div>';
  document.body.classList.add('baskiModu');
  window.scrollTo(0, 0);
}
