// --- erkek ses (iPhone'da "Cem" sesi indirildiyse) ---

try {
  if (!localStorage.getItem('it_sesOto156')) {
    localStorage.removeItem('it_sesAdi');
    localStorage.removeItem('it_sesTon');
    localStorage.setItem('it_sesOto156', '1');
  }
} catch (_) {}
function sesSecAc() {
  const ov = document.createElement('div');
  ov.id = 'ovSesSec';
  ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:flex-end';
  const V = () => speechSynthesis.getVoices().filter(x => /^tr/i.test(x.lang) && !/yelda/i.test(x.name));
  const ciz = () => {
    const L = V(),
      sec = store.get('it_sesAdi') || '',
      ton = store.get('it_sesTon');
    ov.innerHTML =
      '<div style="background:#101826;color:#eef2f7;width:100%;max-height:85vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))"><div style="display:flex;align-items:center;justify-content:space-between"><b style="font-size:18px">Yol tarifi sesi</b><button id="ssX" style="background:#223047;color:#fff;border:0;border-radius:50%;width:34px;height:34px;font-size:18px">✕</button></div>' +
      '<p style="color:#9fb0c6;font-size:13px;margin:8px 0 12px">Telefonunuzda yüklü Türkçe sesler. Erkek sesi (Cem) yoksa: iPhone Ayarlar › Erişilebilirlik › Seslendirilen İçerik › Sesler › Türkçe › <b>Cem</b> indirin, sonra bu ekranı yeniden açın.</p>' +
      (L.length
        ? L.map(
            v =>
              '<button class="ssV" data-n="' +
              esc(v.name) +
              '" style="display:flex;width:100%;align-items:center;justify-content:space-between;margin:0 0 8px;padding:13px 14px;border-radius:12px;border:1px solid ' +
              (v.name === sec ? '#d6b25c' : '#2a3a52') +
              ';background:' +
              (v.name === sec ? '#2a2414' : '#16213a') +
              ';color:#fff;font-size:15px"><span>' +
              esc(v.name) +
              (v.localService ? '' : ' (çevrim içi)') +
              '</span><span>' +
              (v.name === sec ? '✓' : '▶') +
              '</span></button>'
          ).join('')
        : '<p>Türkçe ses bulunamadı.</p>') +
      '<button class="ssV" data-n="" style="width:100%;margin:0 0 14px;padding:12px;border-radius:12px;border:1px solid ' +
      (!sec ? '#d6b25c' : '#2a3a52') +
      ';background:#16213a;color:#fff">Otomatik – uygulamanın erkek sesi (önerilen)</button>' +
      '<div style="font-size:14px;margin-bottom:6px">Ses tonu: <b id="ssTd">' +
      (ton != null ? ton : 'oto') +
      '</b></div><input id="ssTon" type="range" min="0.5" max="1.5" step="0.05" value="' +
      (ton != null ? ton : 1) +
      '" style="width:100%">' +
      '<button id="ssDene" style="width:100%;margin-top:14px;padding:13px;border-radius:12px;border:0;background:#2e7d4f;color:#fff;font-size:15px;font-weight:700">▶ Dene</button></div>';
    ov.querySelector('#ssX').onclick = () => ov.remove();
    ov.querySelectorAll('.ssV').forEach(
      b =>
        (b.onclick = () => {
          const n = b.dataset.n;
          if (n) store.set('it_sesAdi', n);
          else store.del('it_sesAdi');
          ciz();
          dene();
        })
    );
    ov.querySelector('#ssTon').oninput = e => {
      store.set('it_sesTon', +e.target.value);
      ov.querySelector('#ssTd').textContent = e.target.value;
    };
    ov.querySelector('#ssDene').onclick = dene;
  };
  const dene = () => {
    try {
      speechSynthesis.cancel();
      const a = SES.acik;
      SES.acik = true;
      soyle('300 metre sonra sağa dönün');
      SES.acik = a;
    } catch (_) {}
  };
  ov.onclick = e => {
    if (e.target === ov) ov.remove();
  };
  document.body.appendChild(ov);
  ciz();
  try {
    speechSynthesis.onvoiceschanged = () => {
      if (document.getElementById('ovSesSec')) ciz();
    };
  } catch (_) {}
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#bSesSec');
  if (b) {
    e.preventDefault();
    try {
      cekmeceKapat();
    } catch (_) {}
    sesSecAc();
  }
});
function erkekSes() {
  const V = speechSynthesis.getVoices().filter(x => /^tr/i.test(x.lang));
  const sec = store.get('it_sesAdi');
  if (sec) {
    const v = V.find(x => x.name === sec);
    if (v) return v;
  }
  return (
    V.find(
      x => /cem|erkek|male|kerem|ahmet|mehmet|tolga|emre/i.test(x.name + ' ' + (x.voiceURI || '')) && !/female|kadın|yelda/i.test(x.name)
    ) || null
  );
}

setTimeout(() => {
  try {
    $('msjGeri').onclick = konusmaKapat;
    $('msjAra').oninput = sohbetCiz;
    $('msjGonder').onclick = thGonder;
    $('msjGir').onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        thGonder();
      }
    };
    $('msjFotoIn').onchange = e => {
      thFoto(e.target.files[0]);
      e.target.value = '';
    };
    $('msjKonumB').onclick = () => {
      const k = kisiBilgi(MS.th);
      if (k.arac) {
        $('ovMsj').classList.remove('open');
        aracDetay(k.arac);
      }
    };
    document.querySelectorAll('#ovMsj .hizli button').forEach(
      b =>
        (b.onclick = () => {
          $('msjGir').value = b.dataset.h;
          thGonder();
        })
    );
    $('bYonT').onclick = intikalYon;
    tipSecici($('arcTipAra'), $('arcTipKutu'), '');
  } catch (e) {}
}, 0);
setInterval(kuralTick, 10000);
setTimeout(() => {
  if (CFG && CFG.c) {
    aboneBagla();
  }
}, 7000);
setInterval(() => {
  if (!document.hidden && CFG && CFG.c) aboneBagla();
}, 10 * 60000);
