/*
 * Grup testinin ekranları: hazırlık, sıradaki grup, grup onayı, sonuçlar ve çıktılar.
 * Çekirdek: test.js, baraj.js. Sayım: sayfa.js (plan ile). Koşu: kosu-sayfa.js (plan ile). Geçmiş ve barajlar: gecmis-sayfa.js. sayfa.js kurar: window.SayimTestKur(api).
 *
 * Kişiler adsızdır: yelek numarası, yaş grubu ve cinsiyet. Süren test ve geçmiş testler yalnız bu cihazda durur (ortam.js); görüntü ve eklem kaydı yazılmaz, ağa hiçbir şey çıkmaz.
 */
(function () {
  'use strict';
  window.SayimTestKur = function (api) {
    const T = window.SayimTest, B = window.SayimBaraj, Z = window.SayimCizim, K = window.SayimKart, C = window.SayimCekirdek, KT = window.SayimTeknik, { h, koy, dugme, secim, acilir, adim } = window.SayimOge, { $, ortam } = api;
    const D = { B, ozel: B.ozelOku(ortam.oku('baraj')) }, kap = (ad) => $(`[data-ks-ekran="${ad}"]`), pencere = $('[data-ks-kisi-pencere]'), videoG = $('[data-ks-video-sec]');

    const anlar = new Map(); // test:kişi:branş → karnede çizilecek tekrar anları (eklem noktaları); yalnız bellekte, cihaza yazılmaz
    /** o: ekrandaki test. suren: sürmekte olan test. gecmis: kapatılmış testler. bakilan: geçmişten açılan testin kimliği ('' ise süren test ekrandadır). */
    let gecmis = (Array.isArray(ortam.oku('gecmis')) ? ortam.oku('gecmis') : []).map(T.ac).filter((x) => x?.bitti), suren = T.ac(ortam.oku('test')), o = suren, bakilan = '';
    let onayKaynak = null, aktif = null, onay = null, kur = null, hataMetni = '';
    const bul = (id) => T.kisi(o, id), ad = T.kisiAdi, once = () => T.onceler(gecmis, o), anKey = (id, a) => `${o.id}:${id}:${a}`;
    const bugun = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
    /** Geçmişi yazar. Cihazda yer kalmadıysa en eski testlerin tekrar dökümleri atılır; sonuçlar kalır. */
    function gecmisYaz() {
      if (ortam.yaz('gecmis', gecmis.length ? gecmis : null)) return true;
      for (const x of [...gecmis].sort((p, q) => p.bitti - q.bitti)) { for (const s of Object.values(x.sonuc)) for (const v of Object.values(s)) delete v.h; if (ortam.yaz('gecmis', gecmis)) return true; }
      ortam.bildir('Bu cihazda kayıt için yer kalmadı ya da tarayıcı kayda izin vermiyor. Sonuçların Excel dosyasını alın.'); return false;
    }
    const sakla = () => { if (bakilan) gecmisYaz(); else ortam.yaz('test', suren); };
    const surene = () => { bakilan = ''; o = suren; };

    // ── Ekranlar arası ──
    function ac(hedef, odak) {
      if (hedef === 'kayitli') { const x = gecmis.find((q) => q.id === bakilan); if (!x) { surene(); api.git('gecmis', { degistir: true, odak }); return; } o = x; } else surene();
      if (['test', 'dokum'].includes(hedef) && !o) { api.git('kur', { degistir: true, odak }); return; }
      api.goster(hedef, { odak, baslik: hedef === 'kayitli' ? T.tarihYaz(o.tarih) : null }); if (o && !bakilan) kosuBagla();
      ({ kur: kurCiz, test: testCiz, dokum: dokumCiz, kayitli: dokumCiz, gecmis: () => api.gecmis.listeCiz(), baraj: () => api.gecmis.barajCiz() })[hedef](); api.tahtaYay();
    }
    async function kurAc(grup = null) {
      if (suren && !await ortam.sor('Yarım kalan bir test var. Yeni test başlatırsanız o testin sonuçları silinir.', { evet: 'Sil, yeni test başlat', sil: true })) return;
      suren = null; surene(); kur = null; ortam.yaz('test', null); kurHazirla(grup); yarimYaz(); api.git('kur');
    }
    /** Ana ekran: yarım kalan test ve geçmiş düğmesi. */
    function yarimYaz() {
      const y = $('[data-ks-yarim]'), g = $('[data-ks-gecmis-ac]'); g.hidden = !gecmis.length; g.querySelector('small').textContent = `${gecmis.length} test`; y.hidden = !suren; if (!suren) { y.replaceChildren(); return; }
      const i = T.ilerleme(suren), biten = i.reduce((t, x) => t + x.biten, 0), top = i.reduce((t, x) => t + x.toplam, 0);
      y.replaceChildren(h('div', { class: 'ks-yarim-kart' }, h('p', {}, h('b', {}, `${suren.tur}, ${T.tarihYaz(suren.tarih)}`), h('span', { class: 'ks-kucuk' }, `${suren.kisiler.length} kişi, ${top} ölçümden ${biten} tamam.`)), dugme(biten === top ? 'Sonuçlara git' : 'Teste devam et', () => api.git(biten === top ? 'dokum' : 'test'), 'ks-ana', { data: { ksDevam: '' } })));
    }

    /** Aynı anda sayılabilecek kişi seçenekleri: telefonda 4'e, bilgisayarda 20'ye kadar. */
    const boylar = (secili) => [...new Set([1, 2, 3, 4, 6, 8, 10, 15, 20].filter((n) => n <= api.enCokKisi()).concat(secili))].sort((a, b) => a - b);

    // ── Hazırlık ──
    /** Son kurulan testin seçimleri hazır gelir. grup: önceki testin kişileriyle (aynı yelek numaraları) yeni test. */
    function kurHazirla(grup = null) {
      const e = ortam.oku('kur') || {}, br = (Array.isArray(e.branslar) ? e.branslar : []).filter((a) => T.BRANS[a]), sat = (Array.isArray(e.satirlar) ? e.satirlar : []).filter((x) => x && Number.isInteger(x.n) && x.n > 0 && x.n <= T.EN_COK).slice(0, 14).map((x) => ({ yas: B.YASLAR[x.yas] ? x.yas : null, cins: x.cins === 'K' ? 'K' : 'E', n: x.n }));
      kur = { tarih: bugun(), tur: grup?.tur || (T.TURLER.includes(e.tur) ? e.tur : T.TURLER[0]), branslar: new Set(grup?.branslar || (br.length ? br : ['pushups', 'situps', 'run_seconds'])), satirlar: sat.length ? sat : [{ yas: 0, cins: 'E', n: 10 }], grup,
        serit: Math.min(Number.isInteger(e.serit) && e.serit > 0 ? e.serit : api.enCokKisi() > 4 ? 10 : 1, api.enCokKisi()), sure: (grup?.sure || e.sure) === 60 ? 60 : 120, turSayi: Math.max(1, Math.min(30, Number(grup?.turSayi || e.turSayi) || 1)) };
    }
    const YAS_SEC = [...B.YASLAR.map((m, i) => [i, `${m} yaş`]), ['', 'Yaş yok, yalnız say']], CINS_SEC = Object.entries(B.CINS), yasOku = (v) => (v === '' ? null : Number(v));
    const araligi = (a, b) => (b > a ? `${a}–${b}` : String(a));
    function kurCiz() {
      if (!kur) kurHazirla(); const k = kap('kur'), kimler = h('section', { class: 'ks-bolum' }), hata = h('p', { class: 'ks-hata', role: 'alert', hidden: true }), toplam = () => (kur.grup ? kur.grup.kisiler.length : kur.satirlar.reduce((t, x) => t + x.n, 0));
      const turAlan = h('div', { class: 'ks-alanlar' }, h('label', {}, '3000 m koşusu kaç tur', h('input', { type: 'number', min: '1', max: '30', step: '1', inputMode: 'numeric', value: String(kur.turSayi), name: 'testTur', on: { change: (e) => { kur.turSayi = Math.max(1, Math.min(30, Math.round(Number(e.target.value)) || 1)); e.target.value = String(kur.turSayi); } } }))), turGorun = () => { turAlan.hidden = !kur.branslar.has('run_seconds'); };
      /** Kimler: yaş grubu, cinsiyet ve kaç kişi. Yelek numaraları satır sırasıyla verilir. */
      function kimlerCiz() {
        if (kur.grup) { koy(kimler, h('h3', {}, 'Kimler'), h('p', {}, `${kur.grup.kisiler.length} kişi, ${T.tarihYaz(kur.grup.tarih)} testindeki yelek numaralarıyla. Sonuçlar o testle karşılaştırılır.`), dugme('Başka grup kur', () => { kur.grup = null; kimlerCiz(); }, 'ks-metin')); return; }
        const yelek = [], sayac = h('p', { class: 'ks-yelek-toplam', role: 'status' }), yaz = () => { let n = 0; kur.satirlar.forEach((x, i) => { yelek[i].textContent = x.n ? `Yelek ${araligi(n + 1, n + x.n)}` : 'Kişi yok'; n += x.n; }); sayac.textContent = `Toplam ${n} kişi`; };
        koy(kimler, h('h3', {}, 'Kimler'), h('p', { class: 'ks-kucuk' }, 'Yelekleri bu sırayla dağıtın. Ad yazılmaz.'),
          h('div', { class: 'ks-yas-liste' }, kur.satirlar.map((x, i) => h('div', { class: 'ks-yas-satir', data: { ksYasSatir: String(i) } }, yelek[i] = h('b', {}),
            acilir('yas', YAS_SEC, x.yas ?? '', (v) => { x.yas = yasOku(v); }, { 'aria-label': 'Yaş grubu' }), acilir('cins', CINS_SEC, x.cins, (v) => { x.cins = v; }, { 'aria-label': 'Cinsiyet' }),
            adim({ ad: 'kisiSayi', etiket: 'Kişi sayısı', deger: x.n, enAz: 0, enCok: T.EN_COK, degisti: (n) => { x.n = n; yaz(); } }), kur.satirlar.length > 1 ? dugme('', () => { kur.satirlar.splice(i, 1); kimlerCiz(); }, 'ks-ikon', { 'aria-label': 'Bu yaş grubunu çıkar' }) : null))),
          h('div', { class: 'ks-yas-alt' }, sayac, kur.satirlar.length < 14 ? dugme('Yaş grubu ekle', () => { const son = kur.satirlar.at(-1); kur.satirlar.push({ yas: son.yas == null ? 0 : Math.min(B.YASLAR.length - 1, son.yas + 1), cins: son.cins, n: 1 }); kimlerCiz(); }, '', { data: { ksYasEkle: '' } }) : null));
        for (const b of kimler.querySelectorAll('.ks-yas-satir > .ks-ikon')) b.append(Z.simge('kapat')); yaz();
      }
      function baslat() {
        const n = toplam(), neden = !/^\d{4}-\d{2}-\d{2}$/.test(kur.tarih) ? 'Test tarihini girin.' : !kur.branslar.size ? 'En az bir branş seçin.' : !n ? 'En az bir kişi girin.' : n > T.EN_COK ? `Bir testte en çok ${T.EN_COK} kişi olabilir.` : '';
        hata.textContent = neden; hata.hidden = !neden; if (neden) { hata.scrollIntoView({ block: 'center' }); return; }
        ortam.yaz('kur', { tur: kur.tur, branslar: [...kur.branslar], satirlar: kur.satirlar.filter((x) => x.n), serit: kur.serit, sure: kur.sure, turSayi: kur.turSayi });
        const kisiler = kur.grup ? kur.grup.kisiler.map((x) => ({ ...x })) : kur.satirlar.flatMap((x) => Array.from({ length: x.n }, () => ({ yas: x.yas, cins: x.cins })));
        suren = T.yeni({ id: Date.now().toString(36), g: kur.grup?.g, tarih: kur.tarih, tur: kur.tur, branslar: [...kur.branslar], kisiler, serit: kur.serit, sure: kur.sure, turSayi: kur.turSayi }); surene(); aktif = null; kur = null; sakla(); api.git('test', { degistir: true });
      }
      koy(k,
        secim('testTuru', 'Test', T.TURLER.map((t) => [t, t]), kur.tur, (v) => { kur.tur = v; }),
        kimler,
        h('fieldset', { class: 'ks-brans-sec ks-besli' }, h('legend', {}, 'Branşlar'), T.BRANSLAR.map((b) => h('label', {}, h('input', { type: 'checkbox', name: 'testBrans', value: b.anahtar, checked: kur.branslar.has(b.anahtar), on: { change: (e) => { if (e.target.checked) kur.branslar.add(b.anahtar); else kur.branslar.delete(b.anahtar); turGorun(); } } }), h('span', {}, Z.simge(b.anahtar === 'sprint_seconds' ? 'surat' : b.tur, 'ks-pikto'), b.kisa)))),
        secim('testKisi', 'Aynı anda kaç kişi sayılsın', boylar(kur.serit).map((n) => [n, String(n)]), kur.serit, (v) => { kur.serit = v; }),
        secim('testSure', 'Şınav ve mekik süresi', [[60, '1 dakika'], [120, '2 dakika']], kur.sure, (v) => { kur.sure = v; }), turAlan,
        h('div', { class: 'ks-alanlar' }, h('label', {}, 'Tarih', h('input', { type: 'date', value: kur.tarih, required: true, name: 'testTarih', on: { change: (e) => { kur.tarih = e.target.value; } } }))),
        dugme('Barajları gör ve değiştir', () => api.git('baraj'), 'ks-metin', { data: { ksBarajAc: '' } }), h('p', { class: 'ks-kucuk' }, 'Başlamadan önce kişilere kamerayla ölçüleceklerini söyleyin. Kararı siz verirsiniz: ilk testte birkaç kişiyi elle de sayıp karşılaştırın.'), hata, h('div', { class: 'ks-alt-cubuk' }, dugme('Testi başlat', baslat, 'ks-ana', { data: { ksTestBasla: '' } })));
      kimlerCiz(); turGorun();
    }

    // ── Sıradaki grup ve çizelge ──
    const barajMetni = (id, a) => { const b = T.baraj(D, o, bul(id), a); return b.esik == null ? 'Baraj yok' : `Baraj ${T.degerYaz(a, b.esik)}`; };
    const onceki = (id, a) => T.onceki(once(), id, a);
    /** iyi: + daha iyi. "7 fazla", "5 dk 58 sn hızlı". */
    const yonlu = (a, iyi) => `${T.farkYaz(a, iyi)} ${T.BRANS[a].kosu ? (iyi > 0 ? 'hızlı' : 'yavaş') : iyi > 0 ? 'fazla' : 'eksik'}`, farkMetni = (a, d, e) => { const f = T.BRANS[a].kosu ? e - d : d - e; return f ? yonlu(a, f) : 'aynı'; };
    function yargi(id, a, d) {
      const r = T.durum(D, o, bul(id), a, d), e = onceki(id, a), l = [];
      if (r.durum !== 'olcutyok') l.push(`Baraj ${T.degerYaz(a, r.esik)}, ${r.sapma ? yonlu(a, r.sapma) : 'tam barajda'}`); else l.push(r.neden || 'Baraj hesaplanamadı');
      if (r.puan != null) l.push(`FYDT puanı ${r.puan}`); else if (r.puanUstu) l.push('Puan çizelgesinin üstünde'); if (e) l.push(`Önceki test ${T.degerYaz(a, e.d)} (${farkMetni(a, d, e.d)})`);
      return { durum: r.durum, etiket: { gecti: 'Geçti', sinirda: 'Sınırda geçti', kaldi: 'Kaldı', olcutyok: 'Baraj yok' }[r.durum], metin: l.join('. ') + '.' };
    }
    function planYap(a, s) {
      const b = T.BRANS[a];
      return { tur: b.tur, sure: a === 'pullups' ? 120 : o.sure || 120, grup: s.grup.length > 6 ? `${s.grup.length} kişi` : `${s.grup.map((k) => k.no).join(', ')} numara`,
        seritler: s.grup.map((k) => ({ id: k.id, no: k.no, ad: s.grup.length > 1 ? '' : ad(k), baraj: T.baraj(D, o, k, a).esik ?? null })), bitti: (sonuclar, bilgi) => onayAc(a, s, sonuclar, bilgi), vazgec: () => ac('test', true),
        azalt: (n) => { o.serit = n; sakla(); const y = T.siradaki(o, a); api.goster('test'); testCiz(); if (y) api.sayimAc(planYap(a, y)); } };
    }
    function kosuPlani(a) { const s = T.siradaki(o, a); return { anahtar: `${o.id}:${a}`, ad: T.BRANS[a].ad, tur: a === 'run_seconds' ? o.turSayi || 1 : 1, kisiler: (s?.grup || T.sirali(o)).map((k) => ({ no: k.no, ad: '' })), bitti: (l) => kosuOnay(a, l), vazgec: () => ac('test', true) }; }
    /** Sayfa yenilendiğinde süren koşu varsa numaraları ve onay yolunu geri bağlar. */
    function kosuBagla() { const b = api.kosu?.planBekler(); if (!b || !suren) return; const [id, a] = b.split(':'); if (id === suren.id && T.BRANS[a]) api.kosu.planVer({ ...kosuPlani(a), kisiler: T.sirali(suren).map((k) => ({ no: k.no, ad: '' })) }); }
    if (suren && api.kosu) setTimeout(() => { if (api.kosu.planBekler()) { surene(); kosuBagla(); } }, 50);
    let baslatiyor = false;
    async function olc(a, s) {
      if (baslatiyor) return; baslatiyor = true; hataYaz(''); const d = kap('test').querySelector('[data-ks-olc]'), m = d?.textContent, model = $('[data-ks-model]');
      const yaz = () => { if (d) { d.disabled = true; d.textContent = model.dataset.ksModel === 'iniyor' && model.textContent ? model.textContent : 'Kamera açılıyor…'; } }, z = setInterval(yaz, 300); yaz();
      try { if (T.BRANS[a].kosu) api.kosu.ac(kosuPlani(a)); else await api.sayimAc(planYap(a, s)); } finally { clearInterval(z); baslatiyor = false; if (d?.isConnected) { d.disabled = false; d.textContent = m; } }
    }
    function hataYaz(m) { hataMetni = m; const e = kap('test').querySelector('[data-ks-test-hata]'); if (e) { e.textContent = m; e.hidden = !m; } }

    function testCiz() {
      const k = kap('test'), i = T.ilerleme(o); if (!aktif || !o.branslar.includes(aktif)) aktif = T.siradaki(o)?.anahtar || o.branslar[0];
      const s = T.siradaki(o, aktif), b = T.BRANS[aktif], tamam = !T.siradaki(o), sonraki = T.siradaki(o)?.anahtar;
      const bekleyen = o.onay ? h('section', { class: 'ks-yarim-kart', data: { ksOnayBekler: '' } }, h('p', {}, h('b', {}, `Onay bekleyen ${T.BRANS[o.onay.a].cumle} sonucu`), h('span', { class: 'ks-kucuk' }, o.onay.l.map((x) => `${ad(bul(x.id))} ${x.k}`).join(', ') + '.')), h('div', { class: 'ks-yan-yana' }, dugme('Onaya geç', onayYeniden, 'ks-ana'), dugme('Sil, yeniden ölç', async () => { if (!await ortam.sor('Bu grubun sonucu silinsin mi?', { evet: 'Sil', sil: true })) return; onay = onayKaynak = null; delete o.onay; sakla(); testCiz(); }))) : null;
      const kart = bekleyen ? null : s ? h('section', { class: 'ks-siradaki', data: { ksSiradaki: aktif } },
        h('h2', {}, `${b.ad}`, h('small', {}, b.kosu ? `${s.bekleyen} kişi koşacak${aktif === 'run_seconds' && (o.turSayi || 1) > 1 ? `, ${o.turSayi} tur` : ''}` : s.kalanGrup > 1 ? `Sıradaki grup, geriye ${s.kalanGrup} grup kaldı` : 'Son grup')),
        h('ol', {}, s.grup.slice(0, b.kosu ? 6 : 20).map((p) => h('li', {}, h('span', { class: 'ks-no' }, String(p.no)), h('span', {}, B.kisiYaz(p)), h('small', {}, barajMetni(p.id, aktif)))), b.kosu && s.grup.length > 6 ? h('li', {}, h('span', {}), h('span', {}, `ve ${s.grup.length - 6} kişi daha`)) : null),
        h('p', { class: 'ks-hata', role: 'alert', hidden: !hataMetni, data: { ksTestHata: '' } }, hataMetni),
        h('div', { class: 'ks-yan-yana' }, dugme(b.kosu ? 'Bitiş kamerasını aç' : 'Kamerayı aç', () => olc(aktif, s), 'ks-ana', { data: { ksOlc: '' } }), dugme('Videodan ölç', () => { if (b.kosu) api.kosu.videoSec(kosuPlani(aktif)); else { videoG.plan = planYap(aktif, s); videoG.click(); } }, '', { data: { ksOlcVideo: '' } })),
        b.kosu ? h('p', { class: 'ks-kucuk' }, 'Kamerayı bitişe, koşanları karşıdan görecek yere koyun.') : h('div', { class: 'ks-yer' }, Z.yerlesim(b.tur, s.grup.length), h('p', { class: 'ks-kucuk' }, C.yerMetni(b.tur, s.grup.length)), s.grup.length < 2 ? null : h('p', { class: 'ks-kucuk' }, 'Yeleği okunamayanlar bu sırayla, ekranda soldan sağa ve yukarıdan aşağıya eşlenir.')),
        b.kosu ? null : dugme('Kameranın yerini dene', async (e) => { const d = e.currentTarget, m = d.textContent; d.disabled = true; d.textContent = 'Kamera açılıyor…'; hataYaz(''); try { await api.yerDene({ tur: b.tur, sayi: o.serit, don: () => ac('test', true) }); } finally { if (d.isConnected) { d.disabled = false; d.textContent = m; } } }, 'ks-metin', { data: { ksYerDene: '' } }), K.kural(b.tur))
        : h('section', { class: 'ks-siradaki' }, h('h2', {}, tamam ? 'Bütün ölçümler tamam' : `${b.ad} tamam`, h('small', {}, tamam ? 'Sonuçları gözden geçirip testi bitirebilirsiniz.' : `Sıradaki branş: ${T.BRANS[sonraki].ad}`)), dugme(tamam ? 'Sonuçlara geç' : `${T.BRANS[sonraki].ad} ölçümüne geç`, () => { if (tamam) api.git('dokum'); else { aktif = sonraki; testCiz(); } }, 'ks-ana', { data: { ksSonraki: '' } }));
      const serit = h('nav', { class: 'ks-brans-serit', 'aria-label': 'Branşlar' }, i.map((x) => h('button', { type: 'button', 'aria-current': x.anahtar === aktif ? 'true' : null, data: { bitti: x.biten === x.toplam ? '1' : '0', brans: x.anahtar }, on: { click: () => { aktif = x.anahtar; hataMetni = ''; testCiz(); } } }, Z.simge(x.anahtar === 'sprint_seconds' ? 'surat' : T.BRANS[x.anahtar].tur, 'ks-pikto'), T.BRANS[x.anahtar].kisa, h('small', {}, `${x.biten}/${x.toplam}`))));
      const grupAlan = h('div', { class: 'ks-alanlar' }, h('label', {}, 'Aynı anda sayılacak kişi', acilir('grupBoy', boylar(o.serit).map((n) => [n, String(n)]), o.serit, (v) => { o.serit = Number(v); sakla(); testCiz(); })));
      koy(k, h('p', { class: 'ks-kucuk' }, `${o.tur}, ${T.tarihYaz(o.tarih)}. ${o.kisiler.length} kişi.`), serit, h('div', { class: 'ks-iki-sutun' }, h('div', { class: 'ks-bolum' }, bekleyen, kart, !b.kosu && !bekleyen ? grupAlan : null),
        h('section', { class: 'ks-bolum' }, h('h3', {}, 'Çizelge'), h('p', { class: 'ks-kucuk' }, 'Elle yazmak ya da düzeltmek için kişiye dokunun.'), tablo(), dugme('Kişi ekle', kisiEkle, 'ks-metin', { data: { ksKisiEkle: '' } }))),
      h('div', { class: 'ks-yan-yana' }, ortam.yazdirilir ? dugme('Yelek numaralarını yazdır', () => api.kosu.numaraYazdir(o.kisiler.map((x) => x.no))) : null, ortam.ikinciPencere && matchMedia('(min-width: 700px)').matches ? dugme('Skor tahtasını aç', tahtaAc, '', { data: { ksTahtaAc: '' } }) : null),
      h('div', { class: 'ks-alt-cubuk' }, dugme('Sonuçlar', () => api.git('dokum'), tamam ? 'ks-ana' : '', { data: { ksDokum: '' } })));
    }
    const tahtaAc = () => { window.open(location.pathname + location.search + '#tahta', 'sayim-tahta', 'popup,width=1280,height=720'); };
    function deger(x, a) { const d = x.d[a]; return h('span', { class: 'ks-d', data: { durum: d.deger == null ? 'bos' : d.durum } }, d.deger == null ? (d.gecildi ? 'Yok' : '–') : T.degerYaz(a, d.deger)); }
    const kisiHucre = (x) => [h('td', {}, h('span', { class: 'ks-no' }, String(x.no))), h('td', {}, h('button', { type: 'button', class: 'ks-ad-dugme', 'aria-label': `${ad(x.kisi)}, ${B.kisiYaz(x.kisi)}`, on: { click: () => kisiAc(x.id) } }, x.kisi.yas == null ? 'Yaş yok' : B.YASLAR[x.kisi.yas], h('small', {}, x.kisi.yas == null ? 'yalnız sayılır' : B.CINS[x.kisi.cins])))];
    function tablo() {
      return h('div', { class: 'ks-tablo-kap', tabIndex: 0, role: 'group', 'aria-label': 'Kişilerin sonuçları' }, h('table', { class: 'ks-tablo', data: { ksTablo: '' } }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Yelek'), h('th', { scope: 'col' }, 'Yaş'), o.branslar.map((a) => h('th', { scope: 'col' }, T.BRANS[a].kisa)))),
        h('tbody', {}, T.satirlar(D, o).map((x) => h('tr', { data: { id: x.id } }, kisiHucre(x), o.branslar.map((a) => h('td', {}, deger(x, a))))))));
    }

    // ── Kişi penceresi: elle değer, katılmadı, yaş grubu, yelek numarası ──
    function kisiEkle() { const son = T.sirali(o).at(-1), k = T.kisiEkle(o, { yas: son?.yas ?? 0, cins: son?.cins }); if (!k) { ortam.bildir(`Bir testte en çok ${T.EN_COK} kişi olabilir.`); return; } sakla(); yenile(); kisiAc(k.id); }
    function kisiAc(id) {
      const k = bul(id), hata = h('p', { class: 'ks-hata', role: 'alert', hidden: true }), alanlar = {}, yok = {}, yazlar = [];
      const no = h('input', { type: 'number', min: '1', max: '9999', step: '1', inputMode: 'numeric', value: String(k.no), name: 'kisiNo' }), eskiYas = k.yas, eskiCins = k.cins;
      const satir = o.branslar.map((a) => { const b = T.BRANS[a], d = T.deger(o, id, a), i = alanlar[a] = h('input', { type: 'text', inputMode: b.kosu ? 'text' : 'numeric', autocomplete: 'off', value: d == null ? '' : T.degerYaz(a, d), placeholder: b.kosu ? (a === 'sprint_seconds' ? '18,4' : '15:30') : 'Tekrar', name: 'deger-' + a }), g = yok[a] = h('input', { type: 'checkbox', checked: T.gecildi(o, id, a), name: 'yok-' + a });
        const alt = h('small', { class: 'ks-kucuk' }), yaz = () => { const v = T.degerOku(a, i.value), e = onceki(id, a); alt.textContent = i.value.trim() && v == null ? 'Geçersiz değer' : v != null && T.olasiDegil(a, v) ? T.olasiDegil(a, v) : v != null ? `${yargi(id, a, v).etiket}. ${yargi(id, a, v).metin}` : `${barajMetni(id, a)}.${e ? ` Önceki test ${T.degerYaz(a, e.d)}.` : ''}`; };
        i.addEventListener('input', () => { if (i.value.trim()) g.checked = false; yaz(); }); g.addEventListener('change', () => { if (g.checked) { i.value = ''; yaz(); } }); yazlar.push(yaz); yaz();
        return h('div', { class: 'ks-deger-satir' }, h('label', { class: 'ks-deger' }, h('span', {}, b.ad), i), h('label', { class: 'ks-yok-sec' }, g, h('span', {}, 'Katılmadı')), alt); });
      const kaydet = () => {
        const n = T.numaraVer(o, id, Number(no.value)); if (n) { hata.textContent = n; hata.hidden = false; return; }
        for (const a of o.branslar) { const m = alanlar[a].value.trim(), v = T.degerOku(a, m), e = T.deger(o, id, a); if (m && v == null) { hata.textContent = `${T.BRANS[a].ad} değeri geçersiz. ${T.BRANS[a].kosu ? (a === 'sprint_seconds' ? 'Saniye yazın, ör. 18,4.' : 'Dakika ve saniye yazın, ör. 15:30.') : 'Tekrar sayısını yazın.'}`; hata.hidden = false; alanlar[a].focus(); return; }
          if (v != null && v !== e && T.olasiDegil(a, v)) { hata.textContent = `${T.BRANS[a].ad}: ${T.olasiDegil(a, v)}.`; hata.hidden = false; alanlar[a].focus(); return; }
          if (v !== e) T.yaz(o, id, a, v, v == null ? {} : { ...(o.sonuc[id]?.[a]?.k != null ? { k: o.sonuc[id][a].k, h: o.sonuc[id][a].h } : {}), e: 1 }); T.gec(o, id, a, yok[a].checked && v == null); }
        tamam = true; sakla(); pencere.close(); yenile();
      };
      let tamam = false; const degis = () => yazlar.forEach((f) => f()); pencere.onclose = () => { if (!tamam) { k.yas = eskiYas; k.cins = eskiCins; } pencere.onclose = null; };
      const cikar = async () => { if (!await ortam.sor(`${ad(k)} testten çıkarılsın mı? Sonuçları da silinir.`, { evet: 'Çıkar', sil: true })) return; tamam = true; T.kisiCikar(o, id); sakla(); pencere.close(); yenile(); };
      pencere.replaceChildren(h('form', { method: 'dialog', on: { submit: (e) => { e.preventDefault(); kaydet(); } } }, h('header', {}, h('h2', { id: 'ksKisiBaslik' }, ad(k)), h('button', { type: 'button', class: 'ks-ikon', 'aria-label': 'Pencereyi kapat', on: { click: () => pencere.close() } }, Z.simge('kapat'))),
        h('div', { class: 'ks-alanlar' }, h('label', {}, 'Yaş grubu', acilir('kisiYas', YAS_SEC, k.yas ?? '', (v) => { k.yas = yasOku(v); degis(); })), h('label', {}, 'Cinsiyet', acilir('kisiCins', CINS_SEC, k.cins, (v) => { k.cins = v; degis(); }))),
        h('div', { class: 'ks-degerler' }, satir, h('label', { class: 'ks-deger' }, h('span', {}, 'Yelek numarası'), no)), hata, h('button', { type: 'submit', class: 'ks-ana ks-tam' }, 'Kaydet'), !bakilan && o.branslar.some((a) => T.BRANS[a].kosu) ? dugme(T.teknik(o, id) ? 'Koşu tekniğini yeniden incele' : 'Koşu tekniğini incele', () => { pencere.close(); api.teknikAc(id); }, 'ks-metin', { data: { ksTeknik: '' } }) : null,
        ortam.yazdirilir && (T.teknik(o, id) || (o.sonuc[id] && Object.keys(o.sonuc[id]).length)) ? dugme('Kişi karnesini yazdır (A4)', () => karneYazdir([id]), 'ks-metin', { data: { ksKarne: '' } }) : null, !bakilan && o.kisiler.length > 1 ? dugme('Kişiyi testten çıkar', cikar, 'ks-metin ks-silme', { data: { ksKisiCikar: '' } }) : null));
      pencere.showModal();
    }
    const yenile = () => { const e = api.ekran(); if (e === 'test') testCiz(); else if (e === 'dokum' || e === 'kayitli') dokumCiz(); api.tahtaYay(); };

    // ── Grup onayı ──
    const koy2 = (k, ...l) => k.append(...l.filter(Boolean));
    /** Dört kişiden çoksa: solda herkesin satırı, seçilen kişinin kartı yanında (dar ekranda satırın altında). */
    function cokluOnay(a, s, kartYap, satirYaz, acik) {
      const yan = h('div', { class: 'ks-onay-kart' });
      const satirlar = s.grup.map((k, i) => {
        const sayi = h('strong'), rozet = h('span', { class: 'ks-rozet' }), alt = h('span', { class: 'ks-onay-ad' }), b = h('button', { type: 'button', 'aria-label': ad(k), data: { ksOnaySatir: String(k.no) }, on: { click: () => sec(i) } }, h('span', { class: 'ks-no' }, String(k.no)), alt, rozet, sayi);
        satirYaz[i] = () => { const x = onay[i], y = yargi(k.id, a, x.d); Z.led(sayi, x.d); sayi.dataset.gecti = /gecti|sinirda/.test(y.durum) ? '1' : '0'; rozet.dataset.durum = y.durum; rozet.textContent = y.etiket; alt.textContent = [!x.al ? 'Yeniden ölçülecek' : '', x.e ? `Hakem düzeltti (kamera ${x.k})` : '', x.y ? `${x.y} tekrar sayılmadı` : ''].filter(Boolean).join(', ') || barajMetni(k.id, a); b.dataset.alinmaz = x.al ? '0' : '1'; }; satirYaz[i](); return b;
      });
      function sec(i) { satirlar.forEach((b, j) => b.setAttribute('aria-current', String(j === i))); yan.replaceChildren(kartYap(i)); }
      sec(Math.max(0, acik)); return h('div', { class: 'ks-onay-iki' }, h('div', { class: 'ks-onay-liste', role: 'group', 'aria-label': 'Gruptaki kişiler' }, satirlar), yan);
    }
    function onayAc(a, s, sonuclar, bilgi, acik = 0) {
      const eskiOnay = onayKaynak?.sonuclar === sonuclar ? onay : null, sayilmayan = (z) => z.yarim + z.acilmadi + z.gecersiz + z.iptal; onayKaynak = { a, s, sonuclar, bilgi }; const dokum = sonuclar.map((x) => T.dokumYap(x.ozet, x.gecen)); o.onay = { a, l: s.grup.map((k, i) => ({ id: k.id, k: sonuclar[i].sayi, y: sayilmayan(sonuclar[i].ozet), h: dokum[i] })) }; sakla(); // onaylanana dek cihazda durur
      onay = s.grup.map((k, i) => ({ id: k.id, h: dokum[i], d: sonuclar[i].sayi, k: sonuclar[i].sayi, e: false, al: eskiOnay ? eskiOnay[i].al : true, y: sayilmayan(sonuclar[i].ozet) }));
      const satirYaz = [], kartYap = (i) => {
        const k = s.grup[i], st = onay[i], kart = K.kart({ sonuc: sonuclar[i], tur: T.BRANS[a].tur, sira: i + 1, no: k.no, ad: ad(k), alt: B.kisiYaz(k), baraj: T.baraj(D, o, k, a).esik ?? null, duzelt: true, yargi: (d) => yargi(k.id, a, d), degisti: (d, e) => { st.d = d; st.e = e; satirYaz[i]?.(); } });
        // Kişiler yanlış eşlendiyse (yelek okunamadı, sıra karıştı) iki kişinin sonucu yer değiştirir.
        const degis = s.grup.length > 1 ? h('label', { class: 'ks-kimin' }, h('span', {}, 'Bu sonuç kimin'), acilir('kimin', s.grup.map((x) => [x.id, ad(x)]), k.id, (v) => { const j = s.grup.findIndex((x) => String(x.id) === v); [sonuclar[i], sonuclar[j]] = [sonuclar[j], sonuclar[i]]; onayAc(a, s, sonuclar, bilgi, j); }, { data: { ksKimin: String(k.no) } })) : null;
        const al = h('label', { class: 'ks-anahtar' }, h('input', { type: 'checkbox', checked: !st.al, on: { change: (e) => { st.al = !e.target.checked; kart.toggleAttribute('data-alinmaz', e.target.checked); satirYaz[i]?.(); } } }), h('span', {}, 'Bu kişiyi yeniden ölç')); kart.toggleAttribute('data-alinmaz', !st.al); koy2(kart, degis, al); return kart;
      };
      const govde = s.grup.length <= 4 ? h('div', { class: 'ks-kartlar' }, s.grup.map((_, i) => kartYap(i))) : cokluOnay(a, s, kartYap, satirYaz, acik);
      onayGoster(a, `${T.BRANS[a].ad} sonucu`, bilgi.not, govde, onayKabul(a), () => { const y = { ...s }; ac('test', false); olc(a, y); });
    }
    /** Onaylanmamış grup: tekrar kayıtları bellekteyse kartlarla, sayfa yenilendiyse yalnız sayılarla açılır. */
    function onayYeniden() {
      const b = o.onay; if (!b) return; if (onayKaynak && onayKaynak.a === b.a) { const k = onayKaynak; onayAc(k.a, k.s, k.sonuclar, k.bilgi); return; }
      onay = b.l.map((x) => ({ id: x.id, d: x.k, k: x.k, e: false, al: true, y: x.y, h: x.h }));
      const satir = onay.map((x) => { const alt = h('small', { class: 'ks-kucuk' }), i = h('input', { type: 'text', inputMode: 'numeric', value: String(x.k), name: 'onay-' + x.id }), yaz = () => { const v = T.degerOku(b.a, i.value); if (v != null) { x.d = v; x.e = v !== x.k; } const y = yargi(x.id, b.a, x.d); alt.textContent = v == null ? 'Geçersiz değer' : `${y.etiket}. ${y.metin}`; }; i.addEventListener('input', yaz); yaz(); return h('div', { class: 'ks-deger-satir' }, h('label', { class: 'ks-deger' }, h('span', {}, ad(bul(x.id))), i), h('span', {}), alt); });
      onayGoster(b.a, `${T.BRANS[b.a].ad} sonucu`, 'Sayfa yenilendiği için tekrarlar izlenemiyor; kameranın sayıları duruyor.', h('div', { class: 'ks-degerler' }, satir), onayKabul(b.a), () => { ac('test', true); });
    }
    const onayKabul = (a) => () => onay.forEach((x, i) => { if (!x.al) return; T.yaz(o, x.id, a, x.d, { k: x.k, y: x.y || null, e: x.e ? 1 : null, h: x.h }); anlar.set(anKey(x.id, a), onayKaynak ? K.anlar(onayKaynak.sonuclar[i], T.BRANS[a].tur) : []); });
    function kosuOnay(a, l) {
      surene(); const kes = 10 ** T.BRANS[a].kesir, m = new Map(o.kisiler.map((k) => [k.no, k])), hepsi = l.filter((x) => m.has(x.no)).map((x) => ({ id: m.get(x.no).id, no: x.no, d: Math.round(x.sure * kes) / kes, ham: x.sure }));
      const satir = hepsi.filter((x) => !T.olasiDegil(a, x.d)), olmaz = hepsi.length - satir.length, eksik = (T.siradaki(o, a)?.grup || []).filter((k) => !satir.some((x) => x.id === k.id));
      const govde = h('div', { class: 'ks-tablo-kap' }, h('table', { class: 'ks-tablo' }, h('thead', {}, h('tr', {}, ['Yelek', 'Yaş', 'Derece', 'Durum'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, satir.map((x) => { const y = yargi(x.id, a, x.d); return h('tr', {}, h('td', {}, h('span', { class: 'ks-no' }, String(x.no))), h('td', {}, B.kisiYaz(bul(x.id))), h('td', {}, h('b', {}, T.degerYaz(a, x.d))), h('td', {}, h('span', { class: 'ks-rozet', data: { durum: y.durum } }, y.etiket))); }))));
      onayGoster(a, `${T.BRANS[a].ad} dereceleri`, (olmaz ? `${olmaz} derece olası değil, alınmadı. ` : '') + (eksik.length ? `${eksik.length} kişinin derecesi yok: ${eksik.slice(0, 6).map((k) => k.no).join(', ')}${eksik.length > 6 ? ' ve diğerleri' : ''}. Çizelgeden elle yazabilir ya da yeniden koşturabilirsiniz.` : ''), satir.length ? govde : h('p', { class: 'ks-bos' }, 'Bitiren kimse yok.'), () => { for (const x of satir) T.yaz(o, x.id, a, x.d, { k: Math.round(x.ham * 10) / 10 }); }, null);
    }
    function onayGoster(a, baslik, not, govde, kabul, yeniden) {
      koy(kap('onay'), h('h2', { tabIndex: -1 }, baslik), not ? h('p', { class: 'ks-uyari' }, not) : null, govde,
        h('div', { class: 'ks-alt-cubuk' }, dugme('Onayla', () => { kabul(); onay = onayKaynak = null; delete o.onay; sakla(); aktif = T.siradaki(o, a) ? a : null; hataMetni = ''; ac('test', true); }, 'ks-ana', { data: { ksOnayla: '' } }), yeniden ? dugme('Yeniden ölç', async () => { if (await ortam.sor('Bu grubun sonucu silinip yeniden ölçülsün mü?', { evet: 'Sil, yeniden ölç', sil: true })) { onay = onayKaynak = null; delete o.onay; sakla(); yeniden(); } }) : dugme('Alma', async () => { if (await ortam.sor('Bu dereceler alınmadan teste dönülsün mü?', { evet: 'Almadan dön', sil: true })) ac('test', true); })));
      api.goster('onay', { baslik: 'Hakem onayı' }); kap('onay').querySelector('h2').focus({ preventScroll: true });
    }

    // ── Sonuçlar ve çıktılar ──
    const mansetYaz = (z) => (!z.katilan ? 'Henüz sonuç yok' : !z.tam ? `${z.katilan} kişinin ölçümü var` : z.basarili === z.tam ? (z.tam === 1 ? 'Tamamlayan 1 kişi bütün barajları geçti' : `Tamamlayan ${z.tam} kişinin hepsi barajları geçti`) : z.basarili ? `${z.tam} kişiden ${z.basarili} kişi bütün barajları geçti` : `Tamamlayan ${z.tam} kişi arasında bütün barajları geçen yok`);
    function dokumCiz() {
      const k = kap(bakilan ? 'kayitli' : 'dokum'), z = T.ozet(D, o), l = once(), bekleyen = o.kisiler.length * o.branslar.length - T.ilerleme(o).reduce((t, x) => t + x.biten, 0);
      const aciklik = (...q) => h('p', { class: 'ks-aciklik', 'aria-hidden': 'true' }, q.map((m, i) => h('span', {}, h('i', { class: ['p-gecti', 'p-kaldi', 'p-yok'][i] }), m)));
      /** Payları gösteren satır: iyi, kötü, öteki. */
      const paySatir = (ad2, metin, etiket, [iyi, kotu, oteki]) => {
        const n = iyi + kotu + oteki, c = h('div', { class: 'ks-pay-cubuk', role: 'img', 'aria-label': `${ad2}: ${etiket}` });
        for (const [s, v] of [['p-gecti', iyi], ['p-kaldi', kotu], ['p-yok', oteki]]) if (v) { const e = h('i', { class: s }); e.style.width = `calc(${v / n * 100}% - 2px)`; c.append(e); }
        return h('div', { class: 'ks-pay-satir' }, h('p', {}, h('b', {}, ad2), h('span', {}, metin)), c);
      };
      const kisiListe = (ozet2, l2, data) => h('details', { class: 'ks-ayrinti', data }, h('summary', {}, ozet2), h('ul', { class: 'ks-kayit-liste' }, l2.map(([k2, m]) => h('li', {}, h('span', {}, ad(k2)), h('small', {}, m)))));
      const kalan = z.satirlar.map((x) => [x.kisi, o.branslar.filter((a) => x.d[a].durum === 'kaldi').map((a) => `${T.BRANS[a].kisa} ${yonlu(a, x.d[a].sapma)}`).join(', ')]).filter(([, m]) => m);
      const pay = h('section', { class: 'ks-kart ks-pay' }, h('h3', {}, 'Baraj durumu'), aciklik('Geçti', 'Kaldı', 'Ölçülmedi ya da barajı yok'), z.brans.map((b) => {
        const yok = o.kisiler.length - b.gecen - b.kalan; return paySatir(b.ad, b.katilan ? `${b.gecen} geçti${b.kalan ? `, ${b.kalan} kaldı` : ''}. Ortalama ${T.ortYaz(b.anahtar, b.ortalama)}` : 'Ölçülmedi', `${b.gecen} kişi geçti, ${b.kalan} kişi kaldı, ${yok} kişinin barajı yok ya da ölçülmedi`, [b.gecen, b.kalan, yok]);
      }), kalan.length ? kisiListe(`Barajı geçemeyen ${kalan.length} kişi`, kalan, { ksKalan: '' }) : null);
      // Aynı grubun önceki testine göre: kimin ne kadar ilerlediği ya da gerilediği
      const G = T.gelisim(o, l), ortFark = (a, v) => { const f = Math.round(v * 10) / 10; return !f ? 'Ortalama değişmedi' : `Ortalama ${T.BRANS[a].kosu ? T.farkYaz(a, f) : `${String(Math.abs(f)).replace('.', ',')} tekrar`} ${yonlu(a, f).split(' ').pop()}`; };
      const kisiG = [...new Set(G.flatMap((g) => g.l.map((x) => x.id)))].map((id) => [bul(id), G.map((g) => { const x = g.l.find((q) => q.id === id); return x && `${T.BRANS[g.anahtar].kisa} ${T.degerYaz(g.anahtar, x.yeni)} (${x.iyi ? yonlu(g.anahtar, x.iyi) : 'aynı'})`; }).filter(Boolean).join(', ')]);
      const gelisimK = G.length ? h('section', { class: 'ks-kart ks-pay', data: { ksGelisim: '' } }, h('h3', {}, 'Önceki teste göre'), aciklik('Gelişti', 'Geriledi', 'Aynı kaldı'), G.map((g) => paySatir(g.ad, `${[g.artan && `${g.artan} gelişti`, g.azalan && `${g.azalan} geriledi`, !g.artan && !g.azalan && `${g.ayni} aynı`].filter(Boolean).join(', ')}. ${ortFark(g.anahtar, g.ort)}`, `${g.artan} kişi gelişti, ${g.azalan} kişi geriledi, ${g.ayni} kişi aynı kaldı`, [g.artan, g.azalan, g.ayni])), kisiListe('Kişi kişi göster', kisiG)) : null;
      const not = z.katilan && !z.tam ? 'Bütün branşları bitiren kimse yok.' : '';
      koy(k, h('header', { class: 'ks-manset' }, h('h2', {}, mansetYaz(z)), h('p', { class: 'ks-kucuk' }, [`${o.tur}, ${T.tarihYaz(o.tarih)}.`, not, bekleyen && !bakilan ? `Bekleyen ${bekleyen} ölçüm var.` : ''].filter(Boolean).join(' '))),
        h('div', { class: 'ks-iki-sutun' }, h('div', { class: 'ks-bolum' }, pay, gelisimK), h('section', { class: 'ks-bolum' }, h('h3', {}, 'Kişiler'), siralama(z))),
        h('section', { class: 'ks-bolum' }, h('h3', {}, 'Çıktılar'), h('div', { class: 'ks-yan-yana' }, ortam.yazdirilir ? dugme('Çizelgeyi yazdır (A4)', yazdir, '', { data: { ksYazdir: '' }, disabled: !z.katilan }) : null, ortam.yazdirilir ? dugme('Kişi karnelerini yazdır (A4)', () => karneYazdir(), '', { data: { ksKarneler: '' }, disabled: !z.katilan }) : null, dugme('Excel dosyası', excel, '', { data: { ksExcel: '' }, disabled: !z.katilan }), dugme('Özet metni', ozetAc, '', { data: { ksOzet: '' }, disabled: !z.katilan })),
          h('p', { class: 'ks-kucuk' }, 'Çizelgede ad sütunu boş gelir; adları kâğıtta ya da kendi dosyanızda doldurun.'), h('div', { data: { ksOzetKap: '' } })),
        bakilan ? h('div', { class: 'ks-alt-cubuk' }, dugme('Aynı grupla yeni test', () => kurAc(o), 'ks-ana', { data: { ksAyniGrup: '' } }), dugme('Bu testi sil', kayitSil, 'ks-silme', { data: { ksKayitSil: '' } }))
          : h('div', { class: 'ks-alt-cubuk' }, dugme('Testi bitir', bitir, z.katilan ? 'ks-ana' : '', { data: { ksTestBitir: '' } })));
    }
    function siralama(z) {
      const notlu = Object.keys(T.PUANLI).every((a) => o.branslar.includes(a)), sira = { basarili: 0, eksik: 1, olcutyok: 1, basarisiz: 2 }, s = z.satirlar.filter((x) => x.olculen).sort((a, b) => sira[a.genel] - sira[b.genel] || (b.not ?? -1) - (a.not ?? -1) || a.no - b.no);
      if (!s.length) return h('p', { class: 'ks-bos' }, 'Ölçülen kişi yok.');
      return h('div', { class: 'ks-bolum' }, h('div', { class: 'ks-tablo-kap', tabIndex: 0, role: 'group', 'aria-label': 'Kişilerin sonuçları' }, h('table', { class: 'ks-tablo', data: { ksSiralama: '' } }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Yelek'), h('th', { scope: 'col' }, 'Yaş'), o.branslar.map((a) => h('th', { scope: 'col' }, T.BRANS[a].kisa)), notlu ? h('th', { scope: 'col' }, 'Not') : null)),
        h('tbody', {}, s.map((x) => h('tr', { data: { id: x.id } }, kisiHucre(x), o.branslar.map((a) => h('td', {}, deger(x, a), x.d[a].puan != null ? h('small', { class: 'ks-genis-metin' }, `${x.d[a].puan} puan`) : null)), notlu ? h('td', {}, h('b', {}, x.not == null ? '–' : String(x.not).replace('.', ','))) : null))))),
        notlu ? h('p', { class: 'ks-kucuk' }, 'Not: FYDT notunun şınav, mekik ve koşudan gelen bölümü, en çok 80. Beden ölçüsü puanı bunun dışındadır.') : null);
    }
    /** Test kapanır, geçmişe geçer. Kapandığı andaki barajlar testle birlikte saklanır; sonradan baraj değişse de sonucu değişmez. */
    async function bitir() {
      if (o.onay) { await ortam.bildir('Onay bekleyen bir grup var. Önce onaylayın ya da silin.'); api.git('test'); return; }
      const z = T.ozet(D, o), eksik = o.kisiler.length * o.branslar.length - T.ilerleme(o).reduce((t, x) => t + x.biten, 0);
      if (!z.katilan) { if (await ortam.sor('Bu testte hiç ölçüm yok. Test silinsin mi?', { evet: 'Sil', sil: true })) { suren = null; surene(); ortam.yaz('test', null); aktif = null; api.git('ana', { degistir: true }); } return; }
      if (eksik && !await ortam.sor(`${eksik} ölçüm eksik. Test böyle bitirilsin mi?`, { evet: 'Bitir' })) return;
      suren.bitti = Date.now(); suren.ozel = { ...D.ozel }; const t = suren; gecmis.push(t); if (!gecmisYaz()) { gecmis.pop(); delete suren.bitti; delete suren.ozel; return; }
      suren = null; aktif = null; ortam.yaz('test', null); bakilan = t.id; o = t; api.git('kayitli', { degistir: true }); api.tahtaYay();
    }
    async function kayitSil() { if (!await ortam.sor(`${T.tarihYaz(o.tarih)} tarihli test silinsin mi? Geri alınamaz.`, { evet: 'Sil', sil: true })) return; const id = o.id; gecmis = gecmis.filter((x) => x.id !== id); gecmisYaz(); surene(); api.git(gecmis.length ? 'gecmis' : 'ana', { degistir: true }); }
    const dosyaAd = (uz) => `${o.tur.replace(/[^\p{L}\d]+/gu, '-')}-${o.tarih}.${uz}`;
    async function excel() { if (await ortam.dosyaVer(new File([T.csv(T.cizelge(D, o))], dosyaAd('csv'), { type: 'text/csv;charset=utf-8' })) === 'olmadi') ortam.bildir('Bu tarayıcıda dosya indirilemiyor. Özet metnini kopyalayabilirsiniz.'); }
    function yazdir() {
      const c = T.cizelge(D, o), z = T.ozet(D, o);
      ortam.yazdir(h('div', { class: 'ks-cizelge-baski' }, h('h1', {}, `${o.tur} sonuç çizelgesi`), h('p', {}, `Tarih: ${T.tarihYaz(o.tarih)}. Katılan ${z.katilan} kişi, bütün barajları geçen ${z.basarili} kişi.`), h('table', {}, h('thead', {}, h('tr', {}, c.baslik.map((x) => h('th', { class: x === 'Adı soyadı' ? 'b-ad' : null }, x)))), h('tbody', {}, c.govde.map((r) => h('tr', {}, r.map((x) => h('td', {}, String(x))))))), h('p', {}, `Ölçümler ${T.olcumYolu(o)} alınmış, sonuçları değerlendiren onaylamıştır.`), h('p', { class: 'ks-imza' }, 'Değerlendiren:')));
    }
    // ── Kişi karnesi (A4, kişi başına bir sayfa): sonuç, gelişim, hareketin dökümü, hatanın olduğu an, çalışılacak noktalar ──
    const KUSUR_ADI = Object.fromEntries(Object.entries({ ...C.KUSUR, ...C.KURULUS }).map(([k, v]) => [k, v.ad]));
    /** kimler: kişi kimlikleri; verilmezse ölçümü olan herkes. */
    function karneYazdir(kimler = null) { const l = T.satirlar(D, o).filter((x) => (x.olculen || T.teknik(o, x.id)) && (!kimler || kimler.includes(x.id))); if (l.length) ortam.yazdir(...l.map(karne)); }
    function karne(x) {
      const p = x.kisi, l = once(), esik = (a) => T.baraj(D, o, p, a).esik ?? null, notlu = x.not != null;
      const tablo2 = h('table', {}, h('thead', {}, h('tr', {}, ['Branş', 'Sonuç', 'Baraj', 'Durum', ...(notlu ? ['Puan'] : []), 'Önceki', 'Fark'].map((m) => h('th', { scope: 'col' }, m)))), h('tbody', {}, o.branslar.map((a) => { const d = x.d[a], e = onceki(x.id, a), v = d.deger; return h('tr', {}, h('th', { scope: 'row' }, T.BRANS[a].ad), h('td', {}, v == null ? (d.gecildi ? 'Katılmadı' : 'Ölçülmedi') : h('b', {}, T.degerYaz(a, v))), h('td', {}, esik(a) == null ? '–' : T.degerYaz(a, esik(a))), h('td', { data: { durum: d.durum } }, v == null ? '' : T.DURUM_ADI[d.durum]), notlu ? h('td', {}, String(d.puan ?? '')) : null, h('td', {}, e ? T.degerYaz(a, e.d) : ''), h('td', {}, e && v != null ? farkMetni(a, v, e.d) : '')); })));
      const gelisim = o.branslar.map((a) => { const g = Z.gelisimCizgisi(T.gecmis(o, l, x.id, a), { baraj: esik(a), ters: T.BRANS[a].kosu, yaz: (v) => T.degerYaz(a, v), ad: T.BRANS[a].ad }); return g && h('figure', {}, h('figcaption', {}, T.BRANS[a].ad), g); }).filter(Boolean);
      const hareket = o.branslar.map((a) => {
        const dk = T.dokum(o, x.id, a); if (!dk || x.d[a].deger == null) return null; const c = h('div', { class: 'kk-isik' }), an = (anlar.get(anKey(x.id, a)) || []).map((q) => { const f = Z.figurSvg(q.lm, { en: q.en, kusur: q.kusur, ad: q.ad }); return f && h('figure', {}, f, h('figcaption', {}, `${K.dakika(q.t)} ${q.ad}`)); }).filter(Boolean);
        Z.isiklar(c, [...dk.s].map((q) => (q === 'x' ? { tur: 'yarim' } : { tur: 'sayildi', kusur: q === 'k' ? 'var' : null })), { baraj: esik(a), enAz: 10 });
        return h('div', { class: 'kk-brans' }, h('div', { class: 'kk-brans-yazi' }, h('h3', {}, T.BRANS[a].ad, h('span', {}, `${T.degerYaz(a, x.d[a].deger)} tekrar${o.sonuc[x.id][a].e && o.sonuc[x.id][a].k != null ? `, hakem düzeltti (kamera ${o.sonuc[x.id][a].k})` : ''}`)), c, T.dokumMetni(dk, a, KUSUR_ADI).map((m) => h('p', {}, m)), Z.tempoCizgisi(dk.t.flatMap((n, i) => Array.from({ length: n }, () => ({ tur: 'sayildi', t: i * 15 + 1 }))), dk.u)), an.length ? h('div', { class: 'kk-anlar' }, an) : null);
      }).filter(Boolean);
      const tk = T.teknik(o, x.id), tkF = (anlar.get(anKey(x.id, 'teknik')) || []).map((q) => Z.figurSvg(q.lm, { en: q.en, kusur: q.kusur, ad: 'Ayağın bastığı an', kosu: true, cekul: q.olcu })).filter(Boolean);
      if (tk) hareket.push(h('div', { class: 'kk-brans kk-teknik' }, h('div', { class: 'kk-brans-yazi' }, h('h3', {}, 'Koşu tekniği', h('span', {}, `${tk.adim} adım`)), h('dl', {}, KT.satirlar(tk).filter((q) => q.deger !== 'ölçülemedi').map((q) => h('div', { data: { durum: q.hata ? 'kaldi' : '' } }, h('dt', {}, q.ad), h('dd', {}, q.deger)))), h('p', {}, tk.hatalar.length ? `${tk.hatalar.map((k) => KT.HATA[k].ad).join('. ')}.` : 'Belirgin bir hata görülmedi.')), tkF.length ? h('div', { class: 'kk-anlar' }, h('figure', {}, tkF, h('figcaption', {}, 'Ayağın bastığı an'))) : null));
      // En çok altı nokta basılır; koşu tekniğininkiler sonda olduğu için ayrıca korunur.
      const butun = T.calisma(D, o, x.id, l), tkN = Math.min(2, tk?.hatalar.length || 0), hedef = butun.length > 6 ? [...butun.slice(0, 6 - tkN), ...butun.slice(butun.length - tkN)] : butun;
      return h('article', { class: 'ks-karne' }, h('header', {}, h('div', {}, h('h1', {}, ad(p)), h('p', {}, B.kisiYaz(p))), h('p', { class: 'kk-test' }, h('b', {}, `${o.tur} kişi karnesi`), T.tarihYaz(o.tarih))),
        h('div', { class: 'kk-govde' }, h('section', {}, h('h2', {}, 'Sonuç'), tablo2, notlu ? h('p', {}, `FYDT notunun şınav, mekik ve koşu bölümü: ${String(x.not).replace('.', ',')} / 80`) : null, h('h2', {}, 'Çalışılacak noktalar'), hedef.length ? h('ol', {}, hedef.map((m) => h('li', {}, m))) : h('p', {}, 'Belirgin bir eksik görülmedi.'), gelisim.length ? h('h2', {}, 'Gelişim') : null, gelisim.length ? h('p', { class: 'kk-ince' }, 'Çizginin yükselmesi gelişmedir; kesik çizgi barajdır.') : null, h('div', { class: 'kk-gelisim' }, gelisim)),
          hareket.length ? h('section', { data: { n: String(hareket.length) } }, h('h2', {}, 'Hareketin dökümü'), h('p', { class: 'kk-ince' }, 'Her çubuk sayılan bir tekrardır; ortası kesik çubukta duruş uyarısı vardır, alttaki nokta sayılmayan tekrardır.'), hareket) : null),
        h('footer', {}, h('p', {}, `Ölçümler ${T.olcumYolu(o)} alınmış, sonuçları değerlendiren onaylamıştır.`), h('p', {}, 'Değerlendiren', h('b', {}, '\u00a0')), h('p', {}, 'Adı soyadı', h('b', {}, '\u00a0'))));
    }
    /** Mesaja ya da yazıya konacak numaralı özet. */
    function ozetAc() {
      const k = kap(bakilan ? 'kayitli' : 'dokum').querySelector('[data-ks-ozet-kap]'), alan = h('textarea', { class: 'ks-not-metin', 'aria-label': 'Özet metni', name: 'ozetMetni', value: T.ozetMetni(D, o, once()) }), durum = h('p', { class: 'ks-kucuk', role: 'status' }), boyla = () => { alan.style.height = 'auto'; alan.style.height = `${alan.scrollHeight + 2}px`; }; alan.addEventListener('input', boyla); // metin bütün görünür, içinde kaydırılmaz
      k.replaceChildren(h('div', { class: 'ks-bolum' }, alan, h('div', { class: 'ks-yan-yana' }, dugme('Metni kopyala', async () => { try { await navigator.clipboard.writeText(alan.value); durum.textContent = 'Kopyalandı.'; } catch { alan.select(); durum.textContent = 'Metin seçildi; kopyalayın.'; } }, 'ks-ana', { data: { ksOzetKopyala: '' } })), durum));
      boyla(); alan.scrollIntoView({ block: 'nearest' });
    }

    yarimYaz();
    return { ac, kurAc, yarimYaz, hata: hataYaz, D, surer: () => !!suren,
      /** Geçmiş ekranı için. */
      gecmis: () => gecmis, gecmisVer(l) { gecmis = l; surene(); return gecmisYaz(); }, bak(id) { bakilan = id; api.git('kayitli'); }, mansetYaz,
      /** Barajlar değişti: süren testin sonuçları yeniden hesaplanır (hesap her çizimde yapılır), geçmiş testler değişmez. */
      barajVer(ozel) { D.ozel = B.ozelOku(ozel); return ortam.yaz('baraj', Object.keys(D.ozel).length ? D.ozel : null); },
      /** Koşu tekniği ekranı için: süren testteki kişiler [{ id, ad }] (test yoksa boş). */
      teknikKisileri: () => (suren ? T.sirali(suren).map((k) => ({ id: k.id, ad: ad(k) })) : []),
      /** Ölçüyü kişinin karnesine koyar; s null ise kaldırır. an: karnede çizilecek basış karesi { lm, en, kusur, olcu } (yalnız bellekte). */
      teknikYaz(id, s, an = null) { surene(); if (!o || !T.teknikYaz(o, id, s)) return false; if (s && an) anlar.set(anKey(id, 'teknik'), [an]); else anlar.delete(anKey(id, 'teknik')); sakla(); return true; },
      tahta() { if (!suren) return null; const s = T.siradaki(suren, suren.branslar.includes(aktif) ? aktif : null); if (!s) return null; return { baslik: `Sıradaki: ${T.BRANS[s.anahtar].ad}`, alt: `${s.bekleyen} kişi bekliyor`, sure: null, seritler: s.grup.slice(0, 8).map((k) => { const b = T.baraj(D, suren, k, s.anahtar).esik; return { no: k.no, ad: '', metin: b == null ? 'Baraj yok' : `Baraj ${T.degerYaz(s.anahtar, b)}`, deger: '' }; }) }; } };
  };
})();
