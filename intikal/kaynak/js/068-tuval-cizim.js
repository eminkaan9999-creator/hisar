// ===== Tuval çizim parçaları (v248): paylaşılan görsellerin ortak araçları. Resim dosyası indirilmez; simgeler belgedeki SVG'lerden çizilir =====
const TV = { S: {}, F: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif' };
/* Belgedeki bir simgenin (#i-… çizgi simge; #u-… üstten araç, #h-… hava: kendi renkleriyle) parçaları: [{p: Path2D, dolgu, cizgi, kal, op, uc, bb}]. Bir kez çözülür.
   bb: renk geçişli dolgunun sınırları (ölçü almak için simge ekran dışında bir an çizilir) */
function tvSimge(id) {
  if (TV.S[id]) return TV.S[id];
  const s = document.getElementById(id);
  if (!s) return null;
  const es = s.firstElementChild;
  if (es && es.tagName.toLowerCase() === 'use') return (TV.S[id] = tvSimge(es.getAttribute('href').slice(1))); // başka simgeyi gösterir (html/006 u-unimog…)
  const vb = (s.getAttribute('viewBox') || '0 0 24 24').split(/[\s,]+/).map(Number),
    ns = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(ns, 'svg'),
    P = [];
  svg.setAttribute('viewBox', vb.join(' '));
  svg.setAttribute('width', vb[2]);
  svg.setAttribute('height', vb[3]);
  svg.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
  [...s.children].forEach(e => svg.appendChild(e.cloneNode(true)));
  document.body.appendChild(svg);
  try {
    [...svg.children].forEach(e => {
      const n = a => +(e.getAttribute(a) || 0),
        ad = e.tagName.toLowerCase();
      let p = null;
      if (ad === 'path') p = new Path2D(e.getAttribute('d'));
      else {
        p = new Path2D();
        if (ad === 'rect') tvKose(p, n('x'), n('y'), n('width'), n('height'), n('rx'));
        else if (ad === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, 2 * Math.PI);
        else if (ad === 'line') {
          p.moveTo(n('x1'), n('y1'));
          p.lineTo(n('x2'), n('y2'));
        } else if (ad === 'polyline' || ad === 'polygon') {
          const L_ = (e.getAttribute('points') || '')
            .trim()
            .split(/[\s,]+/)
            .map(Number);
          for (let i = 0; i + 1 < L_.length; i += 2) i ? p.lineTo(L_[i], L_[i + 1]) : p.moveTo(L_[i], L_[i + 1]);
          if (ad === 'polygon') p.closePath();
        } else return;
      }
      const o = {
        p,
        dolgu: e.getAttribute('fill'),
        cizgi: e.getAttribute('stroke'),
        kal: +(e.getAttribute('stroke-width') || 0),
        op: e.getAttribute('opacity') == null ? 1 : n('opacity'),
        uc: e.getAttribute('stroke-linecap') || ''
      };
      if (/^url/.test(o.dolgu || '')) o.bb = e.getBBox();
      P.push(o);
    });
  } catch (_) {}
  svg.remove();
  return (TV.S[id] = { vb, P });
}
// Köşeleri yuvarlak dikdörtgen (eski tarayıcılarda roundRect yoktur)
function tvKose(p, x, y, w, h, r) {
  r = Math.min(r || 0, w / 2, h / 2);
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
}
// SVG renk geçişini (#ug-…) verilen sınırlara uyan tuval geçişine çevirir
function tvGecis(g, url, bb) {
  const e = document.getElementById((/#([^)"']+)/.exec(url) || [])[1]);
  if (!e) return '#888';
  const o = (a, v) => (e.getAttribute(a) == null ? v : +e.getAttribute(a)),
    x1 = o('x1', 0),
    x2 = o('x2', 1),
    y1 = o('y1', 0),
    y2 = o('y2', 0),
    l = g.createLinearGradient(bb.x + x1 * bb.width, bb.y + y1 * bb.height, bb.x + x2 * bb.width, bb.y + y2 * bb.height);
  [...e.children].forEach(s => l.addColorStop(+(s.getAttribute('offset') || 0), s.getAttribute('stop-color') || '#888'));
  return l;
}
/* Simgeyi çizer: orta noktası (x, y), boy (yükseklik). o: {renk: çizgi simgenin rengi, kal: çizgi kalınlığı (simge ölçüsünde), don: dönüş
   (derece, saat yönünde), golge: gölge rengi}. Simge yoksa false */
function tvCiz(g, id, x, y, boy, o) {
  o = o || {};
  const res = /^u-/.test(id) && ARES.u[id.slice(2)]; // aracın inmiş resmi (622)
  if (res && res.r) {
    const en = (boy * 40) / 72;
    g.save();
    g.translate(x, y);
    if (o.don) g.rotate((o.don * Math.PI) / 180);
    g.drawImage(res.r, -en / 2, -boy / 2, en, boy);
    g.restore();
    return true;
  }
  const s = tvSimge(id);
  if (!s) return false;
  const [vx, vy, vw, vh] = s.vb,
    k = boy / vh,
    ust = !id.startsWith('i-'); // kendi renkleri olan simge (araç, hava)
  g.save();
  g.translate(x, y);
  if (o.don) g.rotate((o.don * Math.PI) / 180);
  g.scale(k, k);
  g.translate(-vx - vw / 2, -vy - vh / 2);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  s.P.forEach(p => {
    g.globalAlpha = p.op;
    const d = p.dolgu === 'currentColor' ? o.renk || '#fff' : p.dolgu,
      c = p.cizgi === 'currentColor' ? o.renk || '#fff' : p.cizgi;
    if (ust ? d !== 'none' : d && d !== 'none') {
      g.fillStyle = p.bb ? tvGecis(g, d, p.bb) : d || '#000';
      g.fill(p.p);
    }
    if (ust ? c : c !== 'none') {
      if (ust) g.lineCap = p.uc || 'butt';
      g.strokeStyle = c || o.renk || '#fff';
      g.lineWidth = p.kal || o.kal || (ust ? 1 : 2);
      g.stroke(p.p);
    }
  });
  g.restore();
  return true;
}
// Yazıyı en çok w genişliğe sığdırır (sığmazsa sonu "…")
function tvKisalt(g, t, w) {
  t = String(t || '');
  if (g.measureText(t).width <= w) return t;
  while (t.length > 1 && g.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
/* Yazı: o = {b: boy, k: kalınlık, r: renk, w: en çok genişlik, en: küçülebileceği boy, h: 'left'|'center'|'right', a: harf arası}.
   Sığana kadar küçülür (en'e dek), sonra sonu kesilir. Yazılan genişliği döndürür */
function tvYaz(g, t, x, y, o) {
  t = String(t == null ? '' : t);
  let b = o.b;
  const kur = () => (g.font = (o.k || 600) + ' ' + b + 'px ' + TV.F);
  kur();
  if ('letterSpacing' in g) g.letterSpacing = (o.a || 0) + 'px';
  if (o.w) {
    while (o.en && b > o.en && g.measureText(t).width > o.w) {
      b -= 1;
      kur();
    }
    t = tvKisalt(g, t, o.w);
  }
  g.textAlign = o.h || 'left';
  g.fillStyle = o.r || '#fff';
  g.fillText(t, x, y);
  const w = g.measureText(t).width;
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.textAlign = 'left';
  return w;
}
// Kutu: yuvarlak köşeli, ince kenarlı zemin
function tvKutu(g, x, y, w, h, r, dolgu, kenar) {
  g.beginPath();
  tvKose(g, x, y, w, h, r);
  if (dolgu) {
    g.fillStyle = dolgu;
    g.fill();
  }
  if (kenar) {
    g.strokeStyle = kenar;
    g.lineWidth = 2;
    g.stroke();
  }
}
/* Türkiye'nin noktalı haritası: ilçe merkezleri (484) birer nokta; üstünde güzergâh. Harita verisi istemez, her yerde çizilir */
function tvTurkiye(g, x, y, w, L_, renk) {
  const cos = Math.cos((39 * Math.PI) / 180),
    k = w / ((44.9 - 25.6) * cos),
    yer = ll => [x + (ll[1] - 25.6) * cos * k, y + (42.2 - ll[0]) * k];
  g.save();
  g.fillStyle = renk || 'rgba(168,192,220,.5)';
  try {
    ilceListe().forEach(i => {
      const [a, b] = yer([i.la, i.lo]);
      g.beginPath();
      g.arc(a, b, i.il ? 3 : 2, 0, 7);
      g.fill();
    });
  } catch (_) {}
  if (L_ && L_.length > 1) {
    const st = Math.max(1, Math.floor(L_.length / 300)),
      P = L_.filter((_, i) => i % st === 0)
        .concat([L_[L_.length - 1]])
        .map(yer);
    g.lineJoin = g.lineCap = 'round';
    [
      ['rgba(8,14,24,.9)', 11],
      ['#ffc94a', 5]
    ].forEach(([c, kal]) => {
      g.strokeStyle = c;
      g.lineWidth = kal;
      g.beginPath();
      P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.stroke();
    });
    [P[0], P[P.length - 1]].forEach((p, i) => {
      g.beginPath();
      g.arc(p[0], p[1], 7, 0, 7);
      g.fillStyle = i ? '#ff5d5d' : '#4fd68b';
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = 2.5;
      g.stroke();
    });
  }
  g.restore();
  return (42.2 - 35.8) * k; // haritanın yüksekliği
}
/* Eş yükselti çizgileri: sürüş bandındaki doku (css --kontur, 400×170) bilgi notu ve intikal kartında da aynıdır. Alan kırpılarak doldurulur */
function tvKontur(g, x, y, w, h, renk, saydam, ters) {
  const m = /path d='([^']+)'/.exec(getComputedStyle(document.documentElement).getPropertyValue('--kontur'));
  if (!m) return;
  const o = Math.max(w / 400, h / 170);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x + (w - 400 * o) / 2, y + (h - 170 * o) / 2);
  g.scale(o, o);
  if (ters) g.transform(1, 0, 0, -1, 0, 170); // alt alta döşenince çizgiler ek yerinde sürsün
  g.globalAlpha = saydam;
  g.strokeStyle = renk;
  g.lineWidth = 1;
  g.stroke(new Path2D(m[1]));
  g.restore();
}
// Renkli hava resmi: ad = havaSimge'nin (240) verdiği simge adı; orta noktası (x, y), boyu s
function tvHava(g, ad, x, y, s) {
  if (!tvCiz(g, 'h-' + ad, x, y, s)) tvCiz(g, 'i-' + ad, x, y, s * 0.6, { renk: '#d2d0c0' });
}
