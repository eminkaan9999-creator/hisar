// ===== Bilgi notu şablonu (bölümler ve başlıklar kullanıcıdan) =====
const SB_TIP = {
  metin: 'Yazı',
  olay: 'Olay (tamamlayıcı not numarası eklenir)',
  ozet: 'Olay özeti (otomatik maddeler)',
  hava: 'Hava ve yol durumu (otomatik)'
};
function sbVarsayilan(n) {
  n = n || {};
  return {
    ac: 'Komutanım,',
    kapanis: 'Arz ederim.',
    tG: n.tG || '',
    tD: n.tD || '',
    bl: [
      { id: 'olay', tip: 'olay', b: 'OLAY', g: n.oG || '', d: n.oD || '', ayri: !!(n.oD && n.oD !== n.oG) },
      { id: 'yer', tip: 'metin', b: 'OLAY YERİ', g: n.y || '' },
      { id: 'ozet', tip: 'ozet', b: 'OLAY ÖZETİ', g: n.m1G || '', d: n.m1D || '', ayri: true },
      { id: 'by', tip: 'metin', b: 'Konvoy Beyanı', g: n.by || '' },
      { id: 'hava', tip: 'hava', b: 'Hava Durumu', g: 'Gerekli intikal emniyet tedbirleri alınmış olup intikale devam edilmektedir.' },
      { id: 'kk', tip: 'metin', b: 'Konvoy Komutanı', g: n.kk || (n.k || '') + (n.tel ? '\nTelefon: ' + n.tel : '') },
      { id: 'ak', tip: 'metin', b: 'Araç Komutanı', g: n.ak || '' }
    ]
  };
}
function sablon() {
  return (CFG && CFG.sb) || sbVarsayilan(N());
}
const sbIc = (x, G) => ((!G && x.ayri ? x.d : x.g) || '').trim();
// Eski alanlarla uyum: diğer özellikler (plaka, olay tarihi, madde 1) N() üzerinden okumaya devam eder
function sbNYaz(sb) {
  CFG.n = CFG.n || {};
  const n = CFG.n,
    b = id => sb.bl.find(x => x.id === id);
  n.tG = sb.tG || '';
  n.tD = sb.tD || '';
  const y = b('yer');
  n.y = y ? y.g : '';
  if (n.oto === 2) return; /* yeni düzen: bölüm içerikleri veriden üretilir; biçim ayarına elle yazılan yalnız o bölümde kullanılır */
  const o = b('olay');
  n.oG = o ? o.g : '';
  n.oD = o ? (o.ayri ? o.d : o.g) : '';
  const z = b('ozet');
  n.m1G = z ? z.g : '';
  n.m1D = z ? (z.ayri ? z.d : z.g) : '';
  ['by', 'kk', 'ak'].forEach(k => {
    const x = b(k);
    n[k] = x ? x.g : '';
  });
}
const nbStdMi = x => !!x && (NB_STD.includes(x.id) || x.tip === 'ozet' || x.tip === 'olay');
// güzergah/plan değişince (CFG.n) kayıtlı bilgi notu biçimindeki veri bölümlerini tazele; başlıklar, sıra ve ek bölümler korunur
function sbNdenAl() {
  const sb = CFG && CFG.sb,
    n = CFG && CFG.n;
  if (!sb || !n || !Array.isArray(sb.bl)) return;
  const b = id => sb.bl.find(x => x.id === id);
  sb.tG = n.tG || '';
  sb.tD = n.tD || '';
  const y = b('yer');
  if (y) y.g = n.y || '';
  if (n.oto === 2) {
    sb.bl.forEach(x => {
      if (nbStdMi(x) && !x.elle) {
        x.g = '';
        x.d = '';
        x.ayri = false;
      }
    });
    return;
  }
  const o = b('olay');
  if (o) {
    o.g = n.oG || '';
    o.d = n.oD || '';
    o.ayri = !!(n.oD && n.oD !== n.oG);
  }
  const z = b('ozet');
  if (z) {
    z.g = n.m1G || '';
    z.d = n.m1D || '';
  }
  ['by', 'kk', 'ak'].forEach(k => {
    const x = b(k);
    if (x) x.g = n[k] || '';
  });
}
function notMetniSb() {
  nbGoc();
  maddeTazele();
  const sb = sablon(),
    G = yon === 'G',
    st0 = EV.find(e => e.k === 0 && e.t === 'gec'),
    tn = tnAl(),
    V = nbV(),
    oto = nbOto(V),
    kayit = !!V.kayit;
  let s = (sb.ac || '').trim();
  const ek = t => {
    s += (s ? '\n\n' : '') + t;
  };
  /* biten yönün saklı kaydından okunurken içerik kayıttaki yazılardan gelir */
  const kayIc = {
    olay: G ? V.oG : V.oD,
    yer: V.y,
    ozet: G ? V.m1G : V.m1D,
    by: V.by,
    kk: V.kk || (V.k || '') + (V.tel ? '\nTelefon: ' + V.tel : ''),
    ak: V.ak
  };
  sb.bl.forEach(x => {
    const bs = (x.b || '').trim(),
      anah = x.tip === 'ozet' ? 'ozet' : x.tip === 'olay' ? 'olay' : x.id;
    let ic = kayit && anah in kayIc ? nbS(kayIc[anah]) : sbIc(x, G);
    const otoB = oto && nbStdMi(x) && !(!kayit && x.elle && ic); /* bu bölüm veriden kendiliğinden yazılır (elle yazılmadıysa) */
    if (x.tip === 'ozet') {
      let m1 = otoB
        ? nbMadde1(V, st0)
        : ic
            .replace(/\{saat\}[’'][dt][ae](?![a-zçğıöşü])/g, st0 ? saatEk(st0.ts) : '....’de')
            .replace(/\{saat\}/g, st0 ? saatEk(st0.ts) : '....');
      if (!m1.trim()) m1 = ozetIlk(st0);
      let t = (bs ? bs + ';\n' : '') + '1. ' + m1;
      siraliIT().forEach((it, i) => {
        t += '\n\n' + (i + 2) + '. ' + it.txt;
      });
      ek(t);
      return;
    }
    if (x.tip === 'hava') {
      ic = sbIc(x, G);
      const h = HAVA && HAVA.l[0];
      if (!h) {
        if (ic) ek(ic);
        return;
      }
      let t =
        (bs || 'Hava Durumu') +
        '; ' +
        (h ? (h.desc || WMO[h.c] || '–') + ', ' + Math.round(h.t) + '°C' : '') +
        '\nYağış: ' +
        (h ? yagisYaz(h) : '') +
        '\nGörüş Mesafesi: ' +
        (h ? gorusYaz(h.g) : '') +
        '\nYol durumu: ' +
        (h ? yolDurumu(h) : '');
      if (ic) t += '\n\n' + ic;
      ek(t);
      return;
    }
    if (x.tip === 'olay') {
      ek((bs ? bs + ';\n' : '') + (otoB ? nbOlay(V) : ic) + (tn >= 1 ? '\n(Tamamlayıcı Not-' + tn + ')' : ''));
      return;
    }
    if (otoB && x.id === 'by') {
      ek((bs || 'Konvoy Beyanı') + ';\n' + nbBeyan(V));
      return;
    }
    if (otoB && (x.id === 'kk' || x.id === 'ak')) {
      const kb = sb.bl.find(y => y.id === 'kk'),
        ab = sb.bl.find(y => y.id === 'ak'),
        B_ = komutanBolumleri(kb && kb.b, ab && ab.b, V);
      if (x.id === 'kk') ek(B_[0][0] + ';\n' + B_[0][1]);
      else B_.slice(1).forEach(b => ek(b[0] + ';\n' + b[1]));
      return;
    }
    if (!ic && bs) return;
    ek(bs ? bs + ';\n' + ic : ic);
  });
  if ((sb.kapanis || '').trim()) ek(sb.kapanis.trim());
  return s;
}
// --- düzenleyici ---
let SBD = null;
function sbAc() {
  SBD = JSON.parse(JSON.stringify(sablon()));
  if (N().oto === 2)
    SBD.bl.forEach(x => {
      if (nbStdMi(x) && !x.elle) {
        x.g = '';
        x.d = '';
        x.ayri = false;
      }
    });
  sbCiz();
  $('ovAyar').classList.add('open');
}
function sbCiz() {
  const el = $('ayarF');
  const ta = (k, v, ph) => '<textarea data-k="' + k + '" placeholder="' + esc(ph || '') + '">' + esc(v || '') + '</textarea>';
  el.innerHTML =
    '<div class="sbUst"><label>Açılış<input data-k="ac" value="' +
    esc(SBD.ac || '') +
    '" placeholder="Komutanım,"></label>' +
    '<div class="pfIzg"><label>Olay tarihi (gidiş)<input data-k="tG" value="' +
    esc(SBD.tG || '') +
    '" placeholder="boşsa otomatik"></label><label>Olay tarihi (dönüş)<input data-k="tD" value="' +
    esc(SBD.tD || '') +
    '" placeholder="boşsa otomatik"></label></div></div>' +
    SBD.bl
      .map(
        (x, i) =>
          '<div class="sbK" data-i="' +
          i +
          '"><div class="sbBas"><input class="sbB" data-k="b" value="' +
          esc(x.b || '') +
          '" placeholder="Bölüm başlığı (ör. OLAY YERİ)"><button data-a="yuk" aria-label="Yukarı">↑</button><button data-a="asa" aria-label="Aşağı">↓</button><button data-a="sil" class="sl" aria-label="Sil">✕</button></div>' +
          '<small class="sbT">' +
          esc(SB_TIP[x.tip] || 'Yazı') +
          '</small>' +
          (N().oto === 2 && nbStdMi(x)
            ? '<small class="sbT" style="color:#0f766e">⚙️ Kendiliğinden yazılır: rotadan ve notun üstündeki “Doldur” bölümüne yazdıklarınızdan. Buraya bir şey yazarsanız bu intikalde yazdığınız kullanılır; boş bırakırsanız otomatik kalır.</small>'
            : '') +
          (x.tip === 'hava'
            ? '<small class="sbT">Hava, yağış, görüş ve yol durumu otomatik yazılır. Altına eklenecek cümle:</small>'
            : '') +
          ta(
            'g',
            x.g,
            N().oto === 2 && nbStdMi(x)
              ? 'Boş bırakın: kendiliğinden yazılır'
              : x.tip === 'ozet'
                ? 'Madde 1 (gidiş) – {saat} hareket saatine dönüşür'
                : x.tip === 'hava'
                  ? ''
                  : 'İçerik' + (x.ayri ? ' (gidiş)' : '')
          ) +
          (x.ayri ? ta('d', x.d, x.tip === 'ozet' ? 'Madde 1 (dönüş)' : 'İçerik (dönüş)') : '') +
          (x.tip !== 'hava'
            ? '<label class="sbAyri"><input type="checkbox" data-k="ayri"' +
              (x.ayri ? ' checked' : '') +
              '> Dönüşte farklı yazılsın</label>'
            : '') +
          '</div>'
      )
      .join('') +
    '<div class="sbEkle"><button data-ek="metin">+ Bölüm ekle</button>' +
    (SBD.bl.some(x => x.tip === 'hava') ? '' : '<button data-ek="hava">+ Hava durumu</button>') +
    (SBD.bl.some(x => x.tip === 'ozet') ? '' : '<button data-ek="ozet">+ Olay özeti</button>') +
    '</div>' +
    '<label class="sbKap">Kapanış<input data-k="kapanis" value="' +
    esc(SBD.kapanis || '') +
    '" placeholder="Arz ederim."></label>' +
    '<div class="sbSab"><button class="mbtn sec" id="sbBos">📄 Bilgileri boşalt: yeni intikal için boş şablon</button></div>';
  el.querySelectorAll('.sbUst [data-k],.sbKap [data-k]').forEach(
    e_ =>
      (e_.oninput = () => {
        SBD[e_.dataset.k] = e_.value;
      })
  );
  el.querySelectorAll('.sbK').forEach(kt => {
    const x = SBD.bl[+kt.dataset.i];
    kt.querySelectorAll('[data-k]').forEach(e_ => {
      if (e_.type === 'checkbox')
        e_.onchange = () => {
          x.ayri = e_.checked;
          if (x.ayri && !x.d) x.d = x.g;
          sbCiz();
        };
      else
        e_.oninput = () => {
          x[e_.dataset.k] = e_.value;
          if (e_.tagName === 'TEXTAREA') boyla(e_);
          if (N().oto === 2 && nbStdMi(x)) x.elle = !!(String(x.g || '').trim() || (x.ayri && String(x.d || '').trim()));
        };
    });
    kt.querySelectorAll('textarea').forEach(boyla);
    kt.querySelectorAll('button[data-a]').forEach(
      b =>
        (b.onclick = () => {
          const i = +kt.dataset.i,
            a = b.dataset.a;
          if (a === 'sil') {
            if (!confirm('"' + (x.b || 'Bölüm') + '" silinsin mi?')) return;
            SBD.bl.splice(i, 1);
          } else {
            const j = a === 'yuk' ? i - 1 : i + 1;
            if (j < 0 || j >= SBD.bl.length) return;
            [SBD.bl[i], SBD.bl[j]] = [SBD.bl[j], SBD.bl[i]];
          }
          sbCiz();
        })
    );
  });
  el.querySelectorAll('[data-ek]').forEach(
    b =>
      (b.onclick = () => {
        const t = b.dataset.ek;
        SBD.bl.push({
          id: 'b' + Date.now().toString(36),
          tip: t,
          b: t === 'hava' ? 'Hava Durumu' : t === 'ozet' ? 'OLAY ÖZETİ' : '',
          g: ''
        });
        sbCiz();
        const L = el.querySelectorAll('.sbB');
        L[L.length - 1] && L[L.length - 1].focus();
      })
  );
  $('sbBos').onclick = () => {
    if (
      !confirm(
        'Bilgi notundaki personel, komutan, telefon ve plaka bilgileri boşaltılsın mı?\n\nBölüm başlıkları ve sırası korunur. Boş yerleri notun üstündeki "Doldur" ile yazarsınız.'
      )
    )
      return;
    CFG.n = CFG.n || {};
    nbYeniYaz(CFG.n, nbBosVeri());
    store.set('it_cfg', CFG);
    nbKutuSifirla();
    nbKirli();
    $('ovAyar').classList.remove('open');
    toast('Bilgi notu boş şablonla başlatıldı');
    nbTazele();
  };
}
function sbBosalt(sb) {
  const o = JSON.parse(JSON.stringify(sb));
  o.tG = '';
  o.tD = '';
  o.bl.forEach(x => {
    if (x.tip === 'hava') return;
    x.g = '';
    x.d = '';
  });
  return o;
}
function sbKaydet() {
  CFG.sb = JSON.parse(JSON.stringify(SBD));
  CFG.sb.bl = CFG.sb.bl.filter(x => (x.b || '').trim() || (x.g || '').trim() || x.tip !== 'metin');
  sbNYaz(CFG.sb);
}
