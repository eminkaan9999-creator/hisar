/*
 * Grup yerleşimi ekranı. Kamera açılınca görüntüdeki herkesi arar, bulduklarını görüntüde işaretler, yelek
 * numarasını okur; kişiler yerini alınca her birine ayrılacak bölgeyi sayfaya verir. Mantık: yerlesim.js; yelek okuma: yelek.js.
 *
 * Hakem görüntüde bir kişiye dokunursa o kişi sayılmaz (yeniden dokununca geri gelir); boş bir yere dokunursa bulunamayan kişi elle eklenir.
 * Görüntü yalnız bellekte işlenir. sayfa.js window.SayimGrupKur(api) ile kurar.
 */
(function () {
  'use strict';
  const Y = window.SayimYerlesim, C = window.SayimCekirdek, K = window.SayimKosu, N = window.SayimYelek;
  const EN_COK_PIKSEL = 1920, KARO = 640, YELEK_BOY = 160, OKUMA = 3, VIDEO_TUR = 9, TUR_MS = 900; // canlıda bir arama turu en çok bu kadar sürsün (ms): o sırada görüntüye giren beklemesin. Bir turda en çok OKUMA kişinin yeleği okunur; videoda herkes bulunsa da en az VIDEO_TUR kez bakılır (bölge, görülen konumlardan çıkar)
  const RENK = { hazir: '#3be282', bekleyen: '#ffb11a', haric: 'rgba(255,255,255,.5)' };

  window.SayimGrupKur = function ({ video, tuval, goruntu, Z, resim = () => video }) {
    const cx = tuval.getContext('2d'), kareT = document.createElement('canvas'), kareCx = kareT.getContext('2d', { willReadFrequently: true });
    const yelekT = document.createElement('canvas'), yelekCx = yelekT.getContext('2d', { willReadFrequently: true });
    /** is: { yer, motor, numaralar, tur, degisti(k), hata(e), son } ya da null. */
    let is = null;

    /** O anki kareyi dondurur: bir turun bütün karoları aynı andan kesilir. */
    function kareAl() {
      const w = video.videoWidth, h = video.videoHeight, k = Math.min(1, EN_COK_PIKSEL / Math.max(w, h)); if (kareT.width !== Math.round(w * k) || kareT.height !== Math.round(h * k)) { kareT.width = Math.round(w * k); kareT.height = Math.round(h * k); }
      kareCx.drawImage(resim(), 0, 0, kareT.width, kareT.height); // loş ışıkta aydınlatılmış hâli
    }
    /** Karoyu hedef tuvale çizer (uzun kenar en çok 640 piksel). */
    function kes(hedef, r) {
      const w = kareT.width * r.w, h = kareT.height * r.h, k = Math.min(1, KARO / Math.max(w, h)); hedef.width = Math.max(1, Math.round(w * k)); hedef.height = Math.max(1, Math.round(h * k));
      const x = hedef.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(kareT, kareT.width * r.x, kareT.height * r.y, w, h, 0, 0, hedef.width, hedef.height); return hedef;
    }
    /** Ayakta duran kişinin yelek numarası (yalnız gruptaki numaralar kabul edilir). */
    function yelekOku(z) {
      const g = K.govdeKutusu(z.lm); if (!g || g.h * kareT.height < 40 || g.w * kareT.width < 16) return;
      const h = YELEK_BOY, w = Math.max(24, Math.min(320, Math.round(g.w * kareT.width / (g.h * kareT.height) * h))); yelekT.width = w; yelekT.height = h;
      yelekCx.drawImage(kareT, g.x * kareT.width, g.y * kareT.height, g.w * kareT.width, g.h * kareT.height, 0, 0, w, h);
      const r = N.numaraOku(K.griYap(yelekCx.getImageData(0, 0, w, h).data), w, h, is.liste); if (r) is.yer.oyVer(z.id, r.no, r.guven);
    }
    async function tur(t) {
      const I = is, bas = performance.now(); kareAl(); const karo = I.yer.karolar(I.karoMs && TUR_MS / I.karoMs), r = await I.motor.ara(karo.map((k) => (hedef) => kes(hedef, k))); if (is !== I) return null;
      if (I.canli) { const ms = (performance.now() - bas) / karo.length; I.karoMs = I.karoMs ? I.karoMs * 0.7 + ms * 0.3 : ms; }
      I.yer.isle(r.flatMap((l, i) => l.map((lm) => ({ karo: karo[i], lm: C.bolmedenCikar(lm, karo[i]) }))), t);
      if (I.liste) for (const z of I.yer.izler.filter((q) => I.yer.okunur(q)).sort((a, b) => (a.okuma || 0) - (b.okuma || 0)).slice(0, OKUMA)) { z.okuma = (z.okuma || 0) + 1; try { yelekOku(z); } catch (e) { console.warn('Kamerayla sayaç: yelek okunamadı', e); } }
      I.turSayisi++; return I;
    }
    const ayna = () => goruntu.dataset.ayna === '1';
    /** Son durumu yeniden hesaplayıp sayfaya bildirir ve çizer. */
    function guncelle(t, zorla = false) { const k = is.yer.karar(t, { ayna: ayna(), zorla }); is.son = k; ciz(); if (!zorla) is.degisti(k); return k; }

    /**
     * Aramayı başlatır. o: { tur, sayi (gruptaki kişi ya da null), enCok, numaralar (gruptaki yelek numaraları ya da null), motor: { ara(l) }, degisti(karar), hata(e) }.
     * Durana kadar sürer; karar.secili doluysa sayfa bolgeler() ile bölgeleri alır.
     */
    function basla(o) {
      is = { ...o, liste: o.numaralar ? new Set(o.numaralar) : null, yer: new Y.Yerlesim(o.tur, { en: video.videoWidth / video.videoHeight, sayi: o.sayi, enCok: o.enCok }), son: null, turSayisi: 0, canli: true }; const I = is;
      (async () => {
        while (is === I) {
          if (video.readyState < 2 || !video.videoWidth) { await new Promise((c) => setTimeout(c, 60)); continue; }
          const t = performance.now() / 1000; let k = null;
          try { k = await tur(t); } catch (e) { if (is === I) { is = null; I.hata(e); } return; }
          if (!k) return; guncelle(performance.now() / 1000); await new Promise((c) => setTimeout(c, 0));
        }
      })();
    }
    /** Videonun verilen anlarında arar (videodan sayma). git(t): videoyu o ana götürür. */
    async function videoda(o, anlar, git) {
      is = { ...o, liste: o.numaralar ? new Set(o.numaralar) : null, yer: new Y.Yerlesim(o.tur, { en: video.videoWidth / video.videoHeight, sayi: o.sayi, enCok: o.enCok, hareketli: true }), son: null, turSayisi: 0 }; const I = is;
      for (const t of anlar) { await git(t); if (is !== I) return null; if (!(await tur(t))) return null; const k = guncelle(t); if (k.secili && I.turSayisi >= VIDEO_TUR) return k; }
      return is === I ? guncelle(anlar[anlar.length - 1] ?? 0, true) : null;
    }
    function dur() { is = null; }

    /** Sayılacak kişiler → [{ z, okundu, bolge, no }]. Grup testinde gruptaki sıraya göre (kişi bulunamadıysa z ve bolge null), serbest sayımda ekrandaki sıraya göre. */
    function bolgeler(secili) {
      const K = is.yer.kisiler(), l = is.numaralar ? Y.Yerlesim.eslestir(secili, is.numaralar) : secili.map((z) => ({ z, okundu: false }));
      return l.map(({ z, okundu }) => ({ z, okundu, bolge: z ? is.yer.bolge(z, K) : null }));
    }

    /** Görüntüye dokunuldu. Döner: 'cikti' | 'girdi' | 'eklendi' | 'silindi' ya da '' (görüntünün dışına). */
    function dokun(e) {
      if (!is) return ''; const r = tuval.getBoundingClientRect(), en = video.videoWidth / video.videoHeight, k = Math.min(r.width / en, r.height), w = k * en, h = k;
      let x = (e.clientX - r.left - (r.width - w) / 2) / w; const y = (e.clientY - r.top - (r.height - h) / 2) / h; if (x < 0 || x > 1 || y < 0 || y > 1) return ''; if (ayna()) x = 1 - x;
      const s = is.yer.dokun(x, y); guncelle(performance.now() / 1000); return s;
    }

    /** Bulunan kişiler: köşe işaretleri ve sıra numarası (ayna görüntüde yazı ters çıkmaz). */
    function ciz() {
      const W = video.videoWidth, H = video.videoHeight; if (tuval.width !== W || tuval.height !== H) { tuval.width = W; tuval.height = H; } cx.clearRect(0, 0, W, H);
      const { kisiler } = is.son, sira = is.yer.sirala(kisiler.filter((k) => k.hazir).map((k) => k.z), ayna());
      const e = is.numaralar ? Y.Yerlesim.eslestir(sira.slice(0, is.numaralar.length), is.numaralar) : null;
      for (const z of is.yer.kisiler().filter((q) => q.haric)) Z.cerceve(cx, z.kutu, { W, H, renk: RENK.haric, ayna: ayna(), metin: 'Sayılmaz', kesik: true });
      for (const { z, hazir } of kisiler) {
        const i = e ? e.findIndex((q) => q.z === z) : sira.indexOf(z), no = i >= 0 ? (e ? is.numaralar[i] : i + 1) : null;
        Z.cerceve(cx, z.kutu, { W, H, renk: hazir ? RENK.hazir : RENK.bekleyen, ayna: ayna(), metin: no != null ? String(no) : '', kesik: !hazir });
      }
    }
    return { basla, videoda, dur, dokun, bolgeler, zorla: () => (is && is.son ? guncelle(performance.now() / 1000, true) : null), acik: () => !!is, son: () => is?.son || null, kes, yer: () => is?.yer || null };
  };
})();
