// ===== Bilgi notu düğmeleri: not penceresi, bant, paylaşım adımları, eşitleme, madde ekleme, ayarlar =====
$('tnEksi').onclick = () => tnAyar(tnAl() - 1);
$('tnArti').onclick = () => tnAyar(tnAl() + 1);
$('bNot').onclick = notAc;
$('bnGonder').onclick = notAc;
$('bnKapat').onclick = () => {
  $('banner').style.display = 'none';
};
let nAdim = 1;
function nAdimAyar(a) {
  nAdim = a;
  const b = $('nPaylas');
  b.textContent = a === 1 ? '1 · Bilgi Notunu Gönder' : '2 · Görseli Gönder';
  b.style.background = a === 1 ? '' : 'linear-gradient(#24a04f,#1a7f3d)';
}
$('nPaylas').onclick = async () => {
  if (nAdim === 1) {
    const t = aktifMetin();
    try {
      await navigator.clipboard.writeText(t);
    } catch (e) {}
    if (navigator.share) {
      try {
        await navigator.share({ text: t });
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    } else {
      toast('Kopyalandı');
    }
    if (CS.notTur !== 'mola') {
      CS.tnGonderildi = true;
    }
    nAdimAyar(2);
    toast('Şimdi görseli gönderin');
  } else {
    await sadeceGorsel();
    nAdimAyar(1);
    CS.tnGonderildi = false;
  }
};
$('nKapat').onclick = () => $('ovNot').classList.remove('open');
$('esBtn').onclick = () => {
  const n = notEsitle($('esTxt').value);
  toast(n ? n + ' madde alındı, sonraki maddeler ' + (n + 2) + '. maddeden devam eder' : 'Not okunamadı: OLAY ÖZETİ bölümü bulunamadı');
  if (n) $('esTxt').value = '';
};
$('mEkle').onclick = () => {
  IT.push({ id: 'm' + Date.now(), ts: Date.now(), txt: 'Saat ' + saatEk(Date.now()) + ' ' });
  saveProg();
  mCiz();
  const ts = $('mList').querySelectorAll('textarea');
  const t = ts[ts.length - 1];
  if (t) {
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
  }
};
const AF = [
  ['oG', 'Olay (gidiş)'],
  ['oD', 'Olay (dönüş)'],
  ['y', 'Olay yeri'],
  ['tG', 'Olay tarihi (gidiş)'],
  ['tD', 'Olay tarihi (dönüş)'],
  ['m1G', 'Madde 1 (gidiş)', 1],
  ['m1D', 'Madde 1 (dönüş)', 1],
  ['by', 'Konvoy beyanı', 1],
  ['kk', 'Konvoy komutanı', 1],
  ['ak', 'Araç komutanı', 1]
];
$('bAyar').onclick = () => {
  try {
    sbAc();
    return;
  } catch (_) {}
  const n = N();
  $('ayarF').innerHTML = AF.map(
    ([k, l, ta]) =>
      '<div class="f"><span>' + l + '</span>' + (ta ? '<textarea id="af_' + k + '"></textarea>' : '<input id="af_' + k + '">') + '</div>'
  ).join('');
  AF.forEach(([k]) => {
    $('af_' + k).value = n[k] || '';
  });
  if (!n.kk && (n.k || n.tel)) $('af_kk').value = (n.k || '') + (n.tel ? '\nTelefon: ' + n.tel : '');
  $('af_kod').value = '';
  $('ovAyar').classList.add('open');
};
$('aKaydet').onclick = () => {
  const kod = $('af_kod').value.trim();
  if (kod) {
    try {
      const c = kurulumOku(kod);
      CFG = c;
      store.set('it_cfg', CFG);
      ['G', 'D'].forEach(y => {
        const st = store.get('it_s_' + y);
        if (st) {
          const t = (c.i && c.i[y]) || {};
          st.it = (t.m || []).map((m, j) => ({ id: 't' + j, ts: m.ts, txt: m.txt }));
          st.sil = (t.sil || []).slice();
          (st.e || []).forEach(e => {});
          store.set('it_s_' + y, st);
        }
      });
      $('ovAyar').classList.remove('open');
      toast('Yeni kurulum yüklendi');
      basla();
      return;
    } catch (e) {
      toast('Kod geçersiz');
      return;
    }
  }
  if (SBD && $('ayarF').querySelector('.sbK')) {
    sbKaydet();
    CFG.n.nv = Date.now();
    try {
      nbTuret(CFG.n);
    } catch (_) {}
    store.set('it_cfg', CFG);
    try {
      nbKirli();
    } catch (_) {}
    $('ovAyar').classList.remove('open');
    toast('Bilgi notu kaydedildi');
    try {
      notYaz();
    } catch (_) {}
    return;
  }
  CFG.n = CFG.n || {};
  if (!CFG.n.kk && (CFG.n.k || CFG.n.tel)) CFG.n.kk = (CFG.n.k || '') + (CFG.n.tel ? '\nTelefon: ' + CFG.n.tel : '');
  AF.forEach(([k]) => {
    CFG.n[k] = $('af_' + k).value.trim();
  });
  store.set('it_cfg', CFG);
  $('ovAyar').classList.remove('open');
  toast('Kaydedildi');
};
$('aKapat').onclick = () => $('ovAyar').classList.remove('open');
$('aKodPay').onclick = () => paylas(location.origin + location.pathname + '#k=' + enc(CFG));
$('aSil').onclick = async () => {
  if (!(await onay('Kurulum kaldırılsın mı?', 'Güzergah, bilgi notu ve ilerleme bu telefondan silinir.'))) return;
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith('it_'))
      .forEach(k => localStorage.removeItem(k));
  } catch (e) {}
  location.reload();
};
