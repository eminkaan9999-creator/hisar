// ===== v135: form kodu ile içe aktarma + Hisar 360 mesaj ekranı =====
async function formVeriYukle(d) {
  if (!kurucuMu()) {
    toast('Formları yalnız kurucu yükler');
    return 0;
  }
  if (!d || !d.hisarFormlar || !Array.isArray(d.formlar)) throw new Error('Geçersiz form verisi');
  let n = 0;
  for (const f of d.formlar) {
    if (f.id && f.bolumler && (await satirYaz('f' + formId10(f.id), f))) n++;
  }
  if (d.kurallar && (await satirYaz('f' + formId10(d.kurallar.id || 'kurallar'), { kurallar: d.kurallar }))) n++;
  await formlarOku(true);
  try {
    yonFormCiz();
  } catch (_) {}
  return n;
}
formDosyaYukle = async function (dosya) {
  try {
    const n = await formVeriYukle(JSON.parse(await dosya.text()));
    if (n) toast(n + ' kayıt yüklendi (şifreli)');
  } catch (e) {
    toast('Dosya okunamadı: ' + (e.message || ''));
  }
};
async function formKodYukle(kod) {
  kod = String(kod || '').trim();
  const m = /^HF1\.([0-9a-f]{6,20})\.([A-Za-z0-9_-]{16,})$/.exec(kod);
  if (!m) {
    toast('Form kodu geçersiz');
    return;
  }
  try {
    const r = await fetch('f/' + m[1] + '.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('Form dosyası bulunamadı');
    const b = Uint8Array.from(atob((await r.text()).trim()), c => c.charCodeAt(0));
    const ah = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((m[2].length + 3) % 4)), c => c.charCodeAt(0));
    const k = await crypto.subtle.importKey('raw', ah, 'AES-GCM', false, ['decrypt']);
    const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12))));
    const n = await formVeriYukle(d);
    if (n) {
      toast('✅ ' + d.formlar.length + ' form ve emniyet kuralları yüklendi');
      const i = $('yonFormKod');
      if (i) i.value = '';
    }
  } catch (e) {
    toast('Form kodu açılamadı: ' + (e.message || 'anahtar yanlış'));
  }
}
// --- Hisar 360 tarzı sohbet listesi: süzgeçler ve yeni sohbet ---
MS.suz = 'tum';
sohbetCiz = function () {
  const el = $('msjSohbetler');
  if (!el) return;
  const q = (($('msjAra') && $('msjAra').value) || '').trim().toLocaleLowerCase('tr');
  let S = sohbetler().filter(s => !q || (s.ad + ' ' + s.alt).toLocaleLowerCase('tr').includes(q));
  if (MS.suz === 'konvoy') S = S.filter(s => s.grup);
  else if (MS.suz === 'bireysel') S = S.filter(s => !s.grup && (s.son || s.arac || s.cev));
  else if (MS.suz === 'okunmamis') S = S.filter(s => s.okunmamis);
  document.querySelectorAll('#msjSuz [data-s]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === MS.suz)));
  const benC = kimBilgi().c;
  el.innerHTML =
    S.map(s => {
      const ben = s.son && msjBenim(s.son, benC);
      return (
        '<button class="hmS' +
        (s.okunmamis ? ' yeni' : '') +
        '" data-th="' +
        esc(s.th) +
        '"><span class="shAv' +
        (s.grup ? ' g' : s.arac ? ' a' : '') +
        '">' +
        (s.grup ? '👥' : s.arac ? aracSVG(aracSinif((kisiBilgi(s.th).arac || {}).tip), 34) : esc(basHarf(s.ad))) +
        (s.cev ? '<i></i>' : '') +
        '</span><span class="hmG"><span class="hmU"><b>' +
        esc(s.ad) +
        '</b><time>' +
        (s.son ? listeZamani(s.son.t) : '') +
        '</time></span><span class="hmA"><span class="hmO">' +
        (ben ? '<span class="tk">✓✓</span>' : '') +
        (s.grup && s.son && !ben && s.son.kim && s.son.kim.ad
          ? '<span class="hmOad">' + esc(s.son.kim.ad.split(' ').slice(-2, -1)[0] || s.son.kim.ad) + ': </span>'
          : '') +
        esc(s.son ? onizleMetni(s.son) : s.alt) +
        '</span>' +
        (s.okunmamis ? '<em>' + (s.okunmamis > 99 ? '99+' : s.okunmamis) + '</em>' : '') +
        '</span></span></button>'
      );
    }).join('') ||
    '<p class="hmBos">' +
      (MS.suz === 'okunmamis'
        ? 'Okunmamış mesaj yok.'
        : MS.suz === 'bireysel'
          ? 'Henüz bireysel sohbet yok. Sağ alttaki ＋ ile başlatın.'
          : 'Sohbet yok.') +
      '</p>';
  if (!q) {
    const bos =
      MS.suz === 'okunmamis' && !S.length
        ? 'Okunmamış mesaj yok.'
        : MS.suz === 'bireysel' && !S.length
          ? 'Henüz kişiye özel sohbet yok. ➕ ile yeni sohbet başlatın.'
          : MS.suz === 'tum' && !MS.L.some(m => m.txt || m.foto || m.ses)
            ? 'Henüz mesaj yok. Konvoyun tamamına yazmak için <strong>Konvoy – herkes</strong>, kişiye özel mesaj için <strong>➕</strong> düğmesine dokunun.'
            : '';
    if (bos) el.insertAdjacentHTML('beforeend', '<div class="araYok msjIpucu"><b>💬</b>' + bos + '</div>');
  }
  if (q) {
    const qq = katla(q),
      M_ = MS.L.filter(m => m.txt && katla(m.txt).includes(qq))
        .sort((a, b) => b.t - a.t)
        .slice(0, 40);
    if (!S.length) el.innerHTML = M_.length ? '' : '<div class="araYok"><b>🔍</b>"' + esc(q) + '" için kişi ya da mesaj bulunamadı.</div>';
    if (M_.length)
      el.insertAdjacentHTML(
        'beforeend',
        '<p class="araBas">Mesajlar · ' +
          M_.length +
          '</p>' +
          M_.map(m => {
            const th = m.ozel || m.to ? (msjBenim(m, benC) ? m.to && m.to.c : m.kim && m.kim.c) : '',
              ad = th ? kisiBilgi(th).ad : 'Konvoy – herkes';
            return (
              '<button class="hmS araM" data-th="' +
              esc(th || '') +
              '" data-mid="' +
              esc(m.id) +
              '"><span class="shAv' +
              (th ? '' : ' g') +
              '">' +
              (th ? esc(basHarf(ad)) : '👥') +
              '</span><span class="hmG"><span class="hmU"><b>' +
              esc(ad) +
              '</b><time>' +
              listeZamani(m.t) +
              '</time></span><span class="hmA"><span class="hmO">' +
              (msjBenim(m, benC) ? 'Siz: ' : m.kim && m.kim.ad && !th ? esc(m.kim.ad.split(' ').slice(-2).join(' ')) + ': ' : '') +
              vurgula(m.txt.length > 90 ? m.txt.slice(0, 90) + '…' : m.txt, qq) +
              '</span></span></span></button>'
            );
          }).join('')
      );
  }
  el.querySelectorAll('[data-th]').forEach(
    b =>
      (b.onclick = () => {
        const q_ = ($('msjAra').value || '').trim();
        konusmaAc(b.dataset.th);
        if (b.dataset.mid) thAraAc(q_, b.dataset.mid);
      })
  );
};
function listeZamani(t) {
  const d = new Date(t),
    n = new Date();
  if (d.toDateString() === n.toDateString()) return hm(t);
  const dun = new Date(n);
  dun.setDate(n.getDate() - 1);
  if (d.toDateString() === dun.toDateString()) return 'Dün';
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' });
}
