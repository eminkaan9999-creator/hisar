/* HİSAR UÇAN GÖZ — menüler: görev listesi, ayarlar, duraklatma, sonuç */
(function () {
  'use strict';
  const UG = window.UG, U = UG.util;
  const $ = (id) => document.getElementById(id);
  const MEDAL_AD = { altin: 'ALTIN', gumus: 'GÜMÜŞ', bronz: 'BRONZ', tamam: 'TAMAM' };
  const MODE_HELP = {
    kolay: 'Çubuğu bırakınca drone kendi durur, irtifayı kendi tutar. Başlamak için en rahatı.',
    spor: 'Daha hızlı ve daha yatık uçar, bırakınca süzülmeye devam eder. İrtifayı yine kendi tutar.',
    denge: 'Çubuğu bırakınca drone düzelir ama gaz tamamen sende. Akroya geçmeden önceki adım.',
    akro: 'Hiçbir yardım yok: denge ve gaz tamamen sende. Takla atılabilir. Deneyimli pilotlar için.',
  };

  const HANGAR = {
    hepsi: ['Uçuş takımı', 'Katlanır kollu kameralı keşif dronu ve ekranlı kumandası. Gerçek ölçüleriyle modellendi.'],
    drone: ['Keşif dronu', 'Katlanır kollar, dört motor, iki kanatlı pervaneler. Burnun altında geniş açı ve termal mercekli, ufku düz tutan askılı kamera.'],
    kumanda: ['Ekranlı kumanda', 'Ortada kamera görüntüsü, iki yanda çubuklar. Üstte tekerlekler ve açılır antenler.'],
  };

  class UI {
    constructor(game, settings) {
      this.game = game;
      this.s = settings;
      const st = U.store.load();
      this.cat = st.cat || 'egitim';
      this.sel = st.sel || 'e1';
      if (!UG.MISSIONS.find((m) => m.id === this.sel)) this.sel = 'e1';
      this.m = UG.MISSIONS.find((m) => m.id === this.sel);
      this.cat = this.m.cat;
      this.secimler = [];       // görev kartındaki seçim düğmeleri (araç, hava, yardım)
      this.pencereler = [];
      this.sekmeler = {};       // listesini kendi çizen menü sekmeleri: {liste(el), kart(), basla()}
      this.kartSecim({ id: 'secYardim', ad: 'Yardım', deger: () => UG.MODES[this.m.mod || this.s.mode].ad, tikla: () => this.openSettings(), gorunur: (m) => !m.mod });
      this._tabs();
      this._list();
      this._card();
      this._settings();
      this._wire();
      game.onFinish = (r) => this.showResult(r);
      game.preview(this.m);
    }

    _tabs() {
      const el = $('tabs');
      el.innerHTML = '';
      for (const c of UG.CATS) {
        const b = document.createElement('button');
        b.setAttribute('role', 'tab');
        b.textContent = c.ad;
        b.dataset.cat = c.id;
        b.setAttribute('aria-selected', c.id === this.cat ? 'true' : 'false');
        b.addEventListener('click', () => {
          if (this.cat === c.id) return;
          this.cat = c.id;
          const first = UG.MISSIONS.find((m) => m.cat === c.id);
          if (this.sekmeler[c.id]) { this._list(); this._card(); if (this.sekmeler[c.id].ac) this.sekmeler[c.id].ac(); }
          else this.select(first.id);
          this._tabs();
        });
        el.appendChild(b);
      }
    }

    _meta(m) {
      const gates = m.steps.filter((s) => s.t === 'gate').length, tags = m.steps.filter((s) => s.t === 'tag').length, lands = m.steps.filter((s) => s.t === 'land').length;
      const at = UG.ATMO[m.atmo].ad;
      if (m.free) return at;
      if (m.cat === 'egitim') return m.steps.length + ' adım';
      if (tags) return tags + ' hedef · ' + at;
      if (!gates && lands) return lands + ' iniş · ' + at;
      return gates + ' kapı' + ((m.laps || 1) > 1 ? ' · ' + m.laps + ' tur' : '') + ' · ' + at;
    }

    _list() {
      const el = $('mList'), best = U.store.load().best || {};
      el.innerHTML = '';
      if (this.sekmeler[this.cat]) { this.sekmeler[this.cat].liste(el); return; }
      let i = 0, bolum = '';
      for (const m of UG.MISSIONS) {
        if (m.cat !== this.cat) continue;
        i++;
        if (m.bolum && m.bolum !== bolum) {                          // bölüm başlığı
          bolum = m.bolum;
          const h = document.createElement('li');
          h.className = 'bolum'; h.textContent = bolum;
          el.appendChild(h);
        }
        const li = document.createElement('li'), b = document.createElement('button');
        b.className = 'row';
        b.setAttribute('aria-current', m.id === this.sel ? 'true' : 'false');
        const r = best[m.id];
        let stat = '';
        if (r) stat = '<span class="dot ' + r.medal + '"></span>' + (m.cat === 'egitim' ? 'Tamam' : U.fmtTime(r.t));
        b.innerHTML = '<span class="n">' + i + '</span><span><span class="nm"></span><span class="meta"></span></span><span class="st">' + stat + '</span>';
        b.querySelector('.nm').textContent = m.ad;
        b.querySelector('.meta').textContent = this._meta(m);
        b.addEventListener('click', () => this.select(m.id));
        li.appendChild(b);
        el.appendChild(li);
      }
    }

    // büyük düğmenin yazısı ve simgesi. Her kartta baştan yazılır; kendi yazısı olan sekme bunu kart() içinde verir
    basYaz(metin, yol) {
      const b = $('btnStart');
      b.querySelector('path').setAttribute('d', yol || 'M7 4l13 8-13 8z');
      b.lastChild.nodeValue = metin || 'Uçuşa başla';
    }
    _card() {
      this._secimCiz(); this.basYaz();
      if (this.sekmeler[this.cat] && this.sekmeler[this.cat].kart() === true) return;     // sekme kartı kendi doldurdu
      const m = this.m, best = (U.store.load().best || {})[m.id], md = UG.MEDALS[m.id];
      $('cName').textContent = m.ad;
      $('cDesc').textContent = m.acik;
      const out = [];
      const add = (k, v) => out.push('<span>' + k + ' <b>' + v + '</b></span>');
      const gates = m.steps.filter((s) => s.t === 'gate').length;
      if (gates) add('Kapı', gates);
      if ((m.laps || 1) > 1) add('Tur', m.laps);
      add('Hava', UG.havaAd ? UG.havaAd(m) : UG.ATMO[m.atmo].ad);
      if (m.battery) add('Pil', U.fmtTime(m.battery).replace(/\.\d+$/, ''));
      if (best && !m.free) add('En iyi', U.fmtTime(best.t));
      if (md) out.push('<span><i class="dot altin"></i><b>' + U.fmtTime(md[0]).replace(/\.\d+$/, '') + '</b></span><span><i class="dot gumus"></i><b>' + U.fmtTime(md[1]).replace(/\.\d+$/, '') + '</b></span><span><i class="dot bronz"></i><b>' + U.fmtTime(md[2]).replace(/\.\d+$/, '') + '</b></span>');
      $('cStats').innerHTML = out.join('');
    }

    /* ---------- bölümlerin menüye eklendiği yerler ---------- */
    // görev kartına seçim düğmesi: {id, ad, deger(): metin, tikla(), gorunur(görev): evet/hayır}
    kartSecim(o) {
      const b = document.createElement('button');
      b.className = 'sec'; b.id = o.id;
      b.innerHTML = '<small></small><b></b>';
      b.firstChild.textContent = o.ad;
      b.addEventListener('click', () => o.tikla());
      $('cSec').appendChild(b);
      o.el = b;
      this.secimler.push(o);
      if (this.sekmeler) this._secimCiz();
      return o;
    }
    _secimCiz() {
      let n = 0;
      for (const o of this.secimler) {
        const g = !o.gorunur || o.gorunur(this.m) !== false;
        o.el.hidden = !g;
        if (g) { n++; o.el.lastChild.textContent = o.deger(); }
      }
      $('cSec').hidden = !n;
    }
    // menünün altına düğme: {id, ad, simge (svg içi), tikla()}
    altDugme(o) { return this._ekDugme(o, 'ghost', $('mFoot')); }
    // duraklatma penceresine düğme: {id, ad, tikla()}
    duraklatDugme(o) { $('pEk').hidden = false; return this._ekDugme(o, 'btn', $('pEk')); }
    // sonuç penceresine düğme: {id, ad, tikla()}
    sonucDugme(o) { $('rEk').hidden = false; return this._ekDugme(o, 'btn', $('rEk')); }
    _ekDugme(o, sinif, yer) {
      const b = document.createElement('button');
      b.className = sinif; b.id = o.id;
      if (o.simge) b.innerHTML = '<svg viewBox="0 0 24 24">' + o.simge + '</svg>';
      b.appendChild(document.createTextNode(o.ad));
      b.addEventListener('click', () => o.tikla());
      yer.appendChild(b);
      return b;
    }
    // Ayarlar penceresine seçenek çubuğu: {ad, anahtar, sec: [[değer, yazı], …], yardim, sonra()}; değer UG.settings'e yazılır ve saklanır
    ayarSec(o) {
      const d = document.createElement('div');
      d.className = 'set';
      d.innerHTML = '<span class="lb"></span><div class="seg"></div>' + (o.yardim ? '<small></small>' : '');
      d.firstChild.textContent = o.ad;
      if (o.yardim) d.lastChild.textContent = o.yardim;
      const seg = d.children[1];
      const boya = () => { for (const b of seg.children) b.setAttribute('aria-pressed', b._v === this.s[o.anahtar] ? 'true' : 'false'); };
      for (const [v, ad] of o.sec) {
        const b = document.createElement('button');
        b._v = v; b.textContent = ad;
        b.addEventListener('click', () => { this.s[o.anahtar] = v; boya(); this._save(); if (o.sonra) o.sonra(v); });
        seg.appendChild(b);
      }
      boya();
      $('setGrid').appendChild(d);
      return { el: d, boya };
    }
    // açılır pencere: {id, baslik, genis, acilinca(), kapaninca()} → {kok, govde, ac(), kapat(), acik}
    pencere(o) {
      const s = document.createElement('section');
      s.className = 'sheet'; s.id = o.id; s.hidden = true; s.setAttribute('aria-label', o.baslik);
      s.innerHTML = '<div class="box' + (o.genis ? ' genis' : '') + '"><div class="box-head"><h2></h2><button class="x" aria-label="Kapat"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="govde"></div></div>';
      s.querySelector('h2').textContent = o.baslik;
      const P = {
        kok: s, govde: s.querySelector('.govde'), baslik: s.querySelector('h2'),
        get acik() { return !s.hidden; },
        ac: () => { s.hidden = false; s.firstChild.scrollTop = 0; if (o.acilinca) o.acilinca(); },
        kapat: () => { if (s.hidden) return; s.hidden = true; if (o.kapaninca) o.kapaninca(); },
      };
      s.querySelector('.x').addEventListener('click', P.kapat);
      s.addEventListener('pointerdown', (e) => { if (e.target === s) P.kapat(); });
      $('settings').parentNode.insertBefore(s, $('confirm'));
      this.pencereler.push(P);
      return P;
    }
    // evet/hayır sorusu: {baslik, metin, evet (düğme yazısı), tamam()}
    sor(o) {
      $('cfTitle').textContent = o.baslik; $('cfText').textContent = o.metin; $('cfYes').textContent = o.evet || 'Evet';
      this._onay = o.tamam;
      $('confirm').hidden = false;
    }

    select(id) {
      const m = UG.MISSIONS.find((x) => x.id === id);
      if (!m) return;
      this.sel = id; this.m = m;
      if (!m.gecici) this.cat = m.cat;
      if (m.gecici) { this._list(); this._card(); this.game.preview(m); return; }          // gerçek harita uçuşları: kendi sekmesi yönetir
      const st = U.store.load();
      st.sel = id; st.cat = m.cat;
      U.store.save();
      this._list();
      this._card();
      this.game.preview(m);
    }

    /* ---------- ayarlar ---------- */
    _seg(id, key, parse, after) {
      const el = $(id);
      const paint = () => { for (const b of el.children) b.setAttribute('aria-pressed', String(parse(b.dataset.v)) === String(this.s[key]) ? 'true' : 'false'); };
      for (const b of el.children) b.addEventListener('click', () => { this.s[key] = parse(b.dataset.v); paint(); this._save(); if (after) after(); });
      paint();
      return paint;
    }
    _settings() {
      const str = (v) => v, num = (v) => +v;
      this._seg('segMode', 'mode', str, () => { $('modeHelp').textContent = MODE_HELP[this.s.mode]; this._secimCiz(); });
      this._seg('segCam', 'cam', str, () => { if (this.game.state !== 'menu') { this.game.view = this.s.cam; this.game.camSnap = true; } });
      this._seg('segStick', 'stick', num, () => this._stickHelp());
      this._seg('segSound', 'sound', num);
      this._seg('segFrame', 'frame', num, () => { window.dispatchEvent(new Event('resize')); });
      this._seg('segGfx', 'gfx', str, () => { if (UG.applyGfx) UG.applyGfx(); });
      this._seg('segFloat', 'float', num);
      $('modeHelp').textContent = MODE_HELP[this.s.mode];
      const r = $('rngSens');
      r.value = this.s.sens;
      r.addEventListener('input', () => { this.s.sens = +r.value; this._save(); });
      this._stickHelp();
    }
    _stickHelp() {
      $('stickHelp').textContent = this.s.stick === 1
        ? 'Mod 1: sol çubuk ileri-geri ve dönüş, sağ çubuk irtifa ve yana kayma.'
        : 'Mod 2: sol çubuk irtifa ve dönüş, sağ çubuk ileri-geri ve yana kayma.';
    }
    _save() {
      const st = U.store.load();
      st.settings = this.s;
      U.store.save();
      this.game.applySettings();
    }

    /* ---------- düğmeler ---------- */
    _wire() {
      const g = this.game;
      const on = (id, fn) => $(id).addEventListener('click', fn);
      on('btnStart', () => this.startFlight());
      on('btnSet', () => this.openSettings());
      on('btnHangar', () => this.openHangar());
      on('hgBack', () => this.closeHangar());
      for (const b of $('hgTabs').children) b.addEventListener('click', () => this._hangarFocus(b.dataset.f));
      this._hangarGestures();
      // kumanda tekerleri: sürükledikçe döner
      const wheel = (id, fn) => {
        const el = $(id);
        let pid = null, y = 0, acc = 0;
        el.addEventListener('pointerdown', (e) => { pid = e.pointerId; y = e.clientY; try { el.setPointerCapture(pid); } catch (err) { /* yoksay */ } e.preventDefault(); e.stopPropagation(); });
        el.addEventListener('pointermove', (e) => {
          if (e.pointerId !== pid) return;
          const dy = e.clientY - y; y = e.clientY;
          fn(dy);
          acc = (acc + dy) % 7;
          el.style.setProperty('--wy', acc.toFixed(1) + 'px');
        });
        const end = (e) => { if (e.pointerId === pid) pid = null; };
        el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      };
      wheel('whG', (dy) => g.gimbalDrag(dy));
      wheel('whZ', (dy) => g.zoomDrag(dy));
      on('setClose', () => this.closeSettings());
      on('btnPause', () => this.pause());
      on('btnCam', () => g.toggleView());
      on('btnGim', () => g.cycleGimbal());
      on('btnTherm', () => g.setThermal(!g.thermal));
      on('btnReset', () => g.manualReset());
      on('btnHome', () => g.toggleHome());
      $('map').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); g.cycleMap(); });
      on('pResume', () => this.resume());
      on('pRestart', () => { $('pause').hidden = true; g.sound.unlock(); g.restart(); });
      on('pSet', () => this.openSettings());
      on('pMenu', () => this.toMenu());
      on('rRetry', () => { $('result').hidden = true; g.sound.unlock(); g.restart(); });
      on('rMenu', () => this.toMenu());
      on('rNext', () => {
        $('result').hidden = true;
        const n = this.nextOf(this.m);
        if (n) { this.select(n.id); this._tabs(); g.sound.unlock(); g.start(n); } else this.toMenu();
      });
      on('btnWipe', () => this.sor({
        baslik: 'Kayıtlar silinsin mi?', evet: 'Sil',
        metin: 'En iyi süreler, madalyalar ve tamamlanan dersler silinir. Ayarların kalır. Bu işlem geri alınamaz.',
        tamam: () => { U.store.load().best = {}; U.store.save(); this._list(); this._card(); },
      }));
      on('cfNo', () => { $('confirm').hidden = true; this._onay = null; });
      on('cfYes', () => { const f = this._onay; $('confirm').hidden = true; this._onay = null; if (f) f(); });
      // pencere dışına dokununca kapat
      $('settings').addEventListener('pointerdown', (e) => { if (e.target === $('settings')) this.closeSettings(); });
      g.input.onKey = (e) => {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          const p = this.pencereler.filter((q) => q.acik).pop();
          if (!$('confirm').hidden) $('cfNo').click();
          else if (p) p.kapat();
          else if (g.hangarOn) this.closeHangar();
          else if (!$('settings').hidden) this.closeSettings();
          else if (g.state === 'pause') this.resume();
          else this.pause();
        } else if (e.code === 'Enter' && g.state === 'menu' && $('settings').hidden && !g.hangarOn && !g.menuKamera && !this.pencereler.some((q) => q.acik)) this.startFlight();
        else if (e.code === 'KeyC' && g.state === 'fly') g.toggleView();
        else if (e.code === 'KeyR' && g.state === 'fly') g.manualReset();
        else if (e.code === 'KeyT' && g.state === 'fly' && !$('btnTherm').hidden) g.setThermal(!g.thermal);
        else if (e.code === 'KeyG' && g.state === 'fly') g.cycleGimbal();
        else if (e.code === 'KeyH' && g.state === 'fly') g.toggleHome();
        else if (e.code === 'KeyM' && g.state === 'fly') g.cycleMap();
      };
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    }

    /* ---------- hangar ---------- */
    openHangar() {
      const g = this.game;
      if (g.state !== 'menu') return;
      g.hangar(true, 'hepsi');
      g.app.classList.add('is-hangar');
      $('hangar').hidden = false;
      $('hgHint').classList.remove('gone');
      this._hangarFocus('hepsi');
    }
    closeHangar() {
      const g = this.game;
      if (!g.hangarOn) return;
      g.hangar(false);
      g.app.classList.remove('is-hangar');
      $('hangar').hidden = true;
      g.preview(this.m);
    }
    _hangarFocus(f) {
      const g = this.game, T = HANGAR[f] || HANGAR.hepsi;
      if (g.hg) { g.hg.f = f; g.hg.elT = g.hg.pts[f].el; g.hg.zoom = 1; }
      $('hgName').textContent = T[0];
      $('hgDesc').textContent = T[1];
      for (const b of $('hgTabs').children) b.setAttribute('aria-pressed', b.dataset.f === f ? 'true' : 'false');
    }
    _hangarGestures() {
      const g = this.game, cv = $('view'), pts = new Map();
      let pinch = 0;
      const dist = () => { const a = Array.from(pts.values()); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
      cv.addEventListener('pointerdown', (e) => {
        if (!g.hangarOn) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2) pinch = dist();
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* yoksay */ }
        $('hgHint').classList.add('gone');
      });
      cv.addEventListener('pointermove', (e) => {
        const p = pts.get(e.pointerId);
        if (!p || !g.hangarOn) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;
        if (pts.size === 1) g.hangarDrag(dx, dy);
        else if (pts.size === 2) { const d = dist(); if (pinch > 0 && d > 0) g.hangarZoom(pinch / d); pinch = d; }
      });
      const end = (e) => { pts.delete(e.pointerId); pinch = 0; };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      cv.addEventListener('wheel', (e) => { if (g.hangarOn) { e.preventDefault(); g.hangarZoom(e.deltaY > 0 ? 1.08 : 0.92); } }, { passive: false });
    }

    nextOf(m) {
      const n = m.gecici ? null : UG.MISSIONS[UG.MISSIONS.indexOf(m) + 1];
      return n && !n.free && !n.gecici ? n : null;
    }

    startFlight() {
      const sk = this.sekmeler[this.cat];
      if (sk && sk.basla && sk.basla() === true) return;                                    // sekme uçuşu kendi başlatır (ör. harita daha kuruluyor)
      $('menu').hidden = true;
      this.game.sound.unlock();
      this.game.applySettings();
      this.game.start(this.m);
    }
    pause() {
      if (this.game.pause()) $('pause').hidden = false;
    }
    resume() {
      $('pause').hidden = true;
      $('settings').hidden = true;
      this.game.sound.unlock();
      this.game.resume();
    }
    toMenu() {
      $('pause').hidden = true; $('result').hidden = true; $('settings').hidden = true;
      $('menu').hidden = false;
      for (const p of this.pencereler) p.kapat();
      this._list(); this._card();
      this.game.toMenu();
    }
    openSettings() { $('settings').hidden = false; }
    closeSettings() { $('settings').hidden = true; this._card(); }

    showResult(r) {
      const m = this.m, md = UG.MEDALS[m.id];
      const title = r.ok ? (m.cat === 'egitim' ? 'Ders tamamlandı' : m.cat === 'parkur' ? 'Parkur tamamlandı' : 'Görev tamamlandı') : 'Görev tamamlanamadı';
      $('rTitle').textContent = title;
      const med = $('rMedal');
      med.className = 'medal ' + (r.ok ? r.medal : 'yok');
      med.textContent = r.ok ? MEDAL_AD[r.medal] : '—';
      $('rTime').textContent = U.fmtTime(r.t);
      let sub = '';
      if (!r.ok) sub = r.why + '. Bir daha dene.';
      else if (r.record) sub = '<b>Yeni rekor.</b> Önceki ' + U.fmtTime(r.prev);
      else if (r.prev != null && r.prev < r.t) sub = 'En iyi süren ' + U.fmtTime(r.prev);
      else if (r.prev == null) sub = 'İlk süren kaydedildi';
      $('rSub').innerHTML = sub;
      const out = [];
      out.push('<span>Çarpışma <b>' + r.crashes + '</b></span>');
      if (r.bat != null) out.push('<span>Kalan pil <b>%' + Math.round(r.bat * 100) + '</b></span>');
      if (r.ok && md) {
        if (r.medal === 'gumus') out.push('<span><i class="dot altin"></i>Altın için <b>' + U.fmtTime(md[0]) + '</b></span>');
        else if (r.medal === 'bronz') out.push('<span><i class="dot gumus"></i>Gümüş için <b>' + U.fmtTime(md[1]) + '</b></span>');
        else if (r.medal === 'tamam') out.push('<span><i class="dot bronz"></i>Bronz için <b>' + U.fmtTime(md[2]) + '</b></span>');
      }
      $('rStats').innerHTML = out.join('');
      const n = this.nextOf(m);
      $('rNext').hidden = !n || !r.ok;
      $('rRetry').className = r.ok ? 'btn' : 'btn go';
      $('rBilgi').textContent = '';
      UG.cagir('sonuc', r, $('rBilgi'));                                                    // karne gibi bölümler sonuç penceresine satır ekler
      $('rBilgi').hidden = !$('rBilgi').childNodes.length;
      $('result').hidden = false;
    }
  }

  UG.UI = UI;
})();
