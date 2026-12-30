/* HİSAR UÇAN GÖZ — ses: dört pervanenin uğultusu, hava hışırtısı, rüzgâr ve işaret sesleri (dosyasız, anında üretilir) */
(function () {
  'use strict';
  const UG = window.UG;
  const LEVEL = [0, 0.2, 0.46];      // kapalı, kısık, açık

  class Sound {
    constructor() {
      this.ctx = null;
      this.vol = 1;
      this.ok = false;
    }
    // ilk dokunuşta çağrılır (tarayıcı sesi ancak o zaman açar)
    unlock() {
      const wake = (c) => { try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* yok say */ } };
      if (this.ctx) { if (this.ctx.state === 'suspended') wake(this.ctx); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = (this.ctx = new AC());
        this.master = c.createGain();
        this.master.gain.value = LEVEL[this.vol];
        // ani yükselmeleri bastır: kulak tırmalamasın
        const cmp = c.createDynamicsCompressor();
        cmp.threshold.value = -20; cmp.knee.value = 18; cmp.ratio.value = 4; cmp.attack.value = 0.01; cmp.release.value = 0.2;
        this.master.connect(cmp); cmp.connect(c.destination);
        // pervaneler: kanat geçiş sesi ve yumuşak armonikleri; dört motor birbirinden azıcık farklı döner
        const N = 10, re = new Float32Array(N), im = new Float32Array(N);
        for (let n = 1; n < N; n++) im[n] = Math.pow(n, -1.5) * (n % 2 ? 1 : 0.75);
        const wave = c.createPeriodicWave(re, im);
        this.mLow = c.createBiquadFilter(); this.mLow.type = 'lowpass'; this.mLow.frequency.value = 900; this.mLow.Q.value = 0.3;
        this.mGain = c.createGain(); this.mGain.gain.value = 0;
        this.mLow.connect(this.mGain); this.mGain.connect(this.master);
        this.rot = [];
        const DET = [1, 1.013, 0.989, 1.021], LFO = [0.31, 0.47, 0.39, 0.57];
        for (let i = 0; i < 4; i++) {
          const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
          o.setPeriodicWave(wave); o.frequency.value = 70 * DET[i];
          g.gain.value = 0.25;
          l.frequency.value = LFO[i]; lg.gain.value = 0.9;                // hafif dalgalanma: sabit, delici bir ton olmasın
          l.connect(lg); lg.connect(o.frequency);
          o.connect(g); g.connect(this.mLow);
          o.start(); l.start();
          this.rot.push({ o, det: DET[i] });
        }
        // hava hışırtısı ve rüzgâr: aynı gürültü kaynağından
        const len = Math.floor(c.sampleRate * 2), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        let b0 = 0;
        for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = b0 * 0.6 + w * 0.4; d[i] = b0; }   // tizleri kırpılmış gürültü
        this.noise = c.createBufferSource(); this.noise.buffer = buf; this.noise.loop = true;
        this.pFilter = c.createBiquadFilter(); this.pFilter.type = 'bandpass'; this.pFilter.frequency.value = 500; this.pFilter.Q.value = 0.5;
        this.pGain = c.createGain(); this.pGain.gain.value = 0;
        this.noise.connect(this.pFilter); this.pFilter.connect(this.pGain); this.pGain.connect(this.master);
        this.wFilter = c.createBiquadFilter(); this.wFilter.type = 'bandpass'; this.wFilter.frequency.value = 400; this.wFilter.Q.value = 0.5;
        this.wGain = c.createGain(); this.wGain.gain.value = 0;
        this.noise.connect(this.wFilter); this.wFilter.connect(this.wGain); this.wGain.connect(this.master);
        this.noise.start();
        this.ok = true;
        if (c.state === 'suspended') wake(c);
      } catch (e) { this.ok = false; }
    }
    // 0: kapalı, 1: kısık, 2: açık
    setVolume(v) {
      this.vol = v === 0 ? 0 : v === 2 ? 2 : 1;
      if (this.ok) this.master.gain.setTargetAtTime(LEVEL[this.vol], this.ctx.currentTime, 0.05);
    }
    setEnabled(b) { this.setVolume(b ? this.vol || 1 : 0); }
    motor(thrust, speed, active) {
      if (!this.ok) return;
      const t = this.ctx.currentTime;
      const f = 62 + thrust * 300;                                         // kanat geçiş frekansı: yerde ~60, havada asılıyken ~175, tam güçte ~360 Hz
      for (const r of this.rot) r.o.frequency.setTargetAtTime(f * r.det, t, 0.07);
      this.mLow.frequency.setTargetAtTime(650 + thrust * 1500, t, 0.08);
      this.mGain.gain.setTargetAtTime(active ? 0.1 + thrust * 0.2 : 0, t, 0.08);
      this.pFilter.frequency.setTargetAtTime(380 + thrust * 800, t, 0.1);
      this.pGain.gain.setTargetAtTime(active ? 0.03 + thrust * 0.16 : 0, t, 0.1);
      this.wFilter.frequency.setTargetAtTime(300 + speed * 26, t, 0.12);
      this.wGain.gain.setTargetAtTime(active ? Math.min(0.3, speed * speed * 0.0009) : 0, t, 0.12);
    }
    tone(freq, dur, type, vol, delay, slide) {
      if (!this.ok || !this.vol) return;
      try {
        const c = this.ctx, t = c.currentTime + (delay || 0);
        const o = c.createOscillator(), g = c.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(freq, t);
        if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + dur + 0.03);
      } catch (e) { /* yok say */ }
    }
    burst(dur, vol, freq) {
      if (!this.ok || !this.vol) return;
      try {
        const c = this.ctx, t = c.currentTime;
        const s = c.createBufferSource(); s.buffer = this.noise.buffer;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq || 1800, t); f.frequency.exponentialRampToValueAtTime(120, t + dur);
        const g = c.createGain(); g.gain.setValueAtTime(vol || 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(this.master);
        s.start(t, Math.random()); s.stop(t + dur + 0.05);
      } catch (e) { /* yok say */ }
    }
    // işaret sesleri: yumuşak, kısa
    count() { this.tone(520, 0.14, 'sine', 0.22); }
    go() { this.tone(780, 0.34, 'sine', 0.24); }
    gate() { this.tone(660, 0.09, 'sine', 0.22); this.tone(990, 0.16, 'sine', 0.2, 0.07); }
    lap() { this.tone(660, 0.1, 'sine', 0.2); this.tone(880, 0.1, 'sine', 0.2, 0.09); this.tone(1100, 0.2, 'sine', 0.2, 0.18); }
    tick() { this.tone(1200, 0.03, 'sine', 0.06); }
    tag() { this.tone(780, 0.08, 'sine', 0.2); this.tone(1040, 0.08, 'sine', 0.2, 0.09); this.tone(1300, 0.18, 'sine', 0.2, 0.18); }
    land() { this.tone(520, 0.12, 'sine', 0.22); this.tone(780, 0.2, 'sine', 0.2, 0.1); }
    warn() { this.tone(440, 0.12, 'triangle', 0.16); this.tone(440, 0.12, 'triangle', 0.16, 0.2); }
    crash() { this.burst(0.5, 1.2, 1500); this.tone(110, 0.35, 'triangle', 0.3, 0, 45); }
    finish() { [660, 830, 990, 1320].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.2, i * 0.11)); }
    fail() { this.tone(330, 0.25, 'triangle', 0.18, 0, 200); this.tone(220, 0.4, 'triangle', 0.18, 0.22, 130); }
  }

  UG.Sound = Sound;
})();
