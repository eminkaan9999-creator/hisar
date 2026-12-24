/*
 * Geçmiş testler, yedek dosyası ve barajlar. sayfa.js kurar: window.SayimGecmisKur(api).
 * Yedek: bu cihazdaki testler ve değiştirilen barajlar tek dosyaya yazılır; başka telefonda ya da bilgisayarda "Yedekten yükle" ile açılır. Dosya kullanıcının elinde kalır, hiçbir yere gönderilmez.
 */
(function () {
  'use strict';
  window.SayimGecmisKur = function (api) {
    const T = window.SayimTest, B = window.SayimBaraj, Z = window.SayimCizim, { h, koy, dugme, secim } = window.SayimOge, { $, ortam, test } = api;
    const kap = (ad) => $(`[data-ks-ekran="${ad}"]`), BICIM = 'sayim-yedek-1';

    // ── Geçmiş testler ──
    function listeCiz(bilgi = '') {
      const l = [...test.gecmis()].sort((a, b) => b.tarih.localeCompare(a.tarih) || b.bitti - a.bitti), dosya = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Yedek dosyası seç', data: { ksYedekSec: '' }, on: { change: () => { const f = dosya.files[0]; dosya.value = ''; if (f) yukle(f); } } });
      const satir = (x) => { const z = T.ozet(test.D, x); return h('li', {}, h('button', { type: 'button', data: { ksKayit: x.id }, on: { click: () => test.bak(x.id) } }, h('span', {}, h('b', {}, T.tarihYaz(x.tarih)), h('small', {}, `${x.tur}, ${z.katilan} kişi. ${x.branslar.map((a) => T.BRANS[a].kisa).join(', ')}`), h('small', {}, test.mansetYaz(z))), Z.simge('ileri'))); };
      koy(kap('gecmis'), l.length ? h('ul', { class: 'ks-gecmis-liste' }, l.map(satir)) : h('p', { class: 'ks-bos' }, 'Bitirilen testler burada durur. Henüz kayıtlı test yok.'),
        h('section', { class: 'ks-bolum' }, h('h3', {}, 'Yedek'), h('p', { class: 'ks-kucuk' }, 'Kayıtlar yalnız bu cihazda durur. Uzun süre açılmazsa tarayıcı silebilir, yedek alın.'),
          h('div', { class: 'ks-yan-yana' }, l.length ? dugme('Yedek dosyası al', yedekAl, '', { data: { ksYedekAl: '' } }) : null, dugme('Yedekten yükle', () => dosya.click(), '', { data: { ksYedekYukle: '' } })), h('p', { class: 'ks-kucuk', role: 'status', data: { ksYedekDurum: '' } }, bilgi), dosya),
        l.length ? dugme('Bütün geçmişi sil', async () => { if (!await ortam.sor(`Bu cihazdaki ${l.length} test silinsin mi? Geri alınamaz.`, { evet: 'Hepsini sil', sil: true })) return; test.gecmisVer([]); listeCiz('Bütün testler silindi.'); }, 'ks-metin ks-silme', { data: { ksGecmisSil: '' } }) : null);
    }
    async function yedekAl() {
      const t = new Date(), ad = `${ortam.AD.toLocaleLowerCase('tr')}-yedek-${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}.json`;
      const s = await ortam.dosyaVer(new File([JSON.stringify({ bicim: BICIM, testler: test.gecmis(), baraj: test.D.ozel })], ad, { type: 'application/json' })), d = $('[data-ks-yedek-durum]', kap('gecmis')); if (d) d.textContent = s === 'verildi' ? 'Yedek dosyası hazır.' : s === 'olmadi' ? 'Bu tarayıcıda dosya indirilemiyor.' : '';
    }
    /** Yedekteki testler eklenir; aynı test iki kez girmez, cihazdakiler silinmez. */
    async function yukle(f) {
      let y = null; try { if (f.size < 2e7) y = JSON.parse(await f.text()); } catch { /* okunamadı */ }
      const l = /-yedek-1$/.test(y?.bicim) && Array.isArray(y.testler) ? y.testler.map(T.ac).filter((x) => x?.bitti) : null; if (!l) { listeCiz('Bu dosya bu uygulamanın yedeği değil.'); return; }
      const var_ = new Set(test.gecmis().map((x) => x.id)), yeni = l.filter((x) => !var_.has(x.id) && var_.add(x.id)), ozel = B.ozelOku(y.baraj); if (yeni.length && !test.gecmisVer([...test.gecmis(), ...yeni])) return;
      let ek = ''; if (Object.keys(ozel).length && JSON.stringify(ozel) !== JSON.stringify(test.D.ozel) && await ortam.sor('Yedekte değiştirilmiş barajlar da var. Onlar da alınsın mı?', { evet: 'Al', hayir: 'Alma' })) { test.barajVer(ozel); ek = ' Barajlar da alındı.'; }
      listeCiz((yeni.length ? `${yeni.length} test eklendi.` : 'Yedekteki bütün testler zaten bu cihazda.') + ek);
    }

    // ── Barajlar ──
    let bransi = 'pushups';
    function barajCiz() {
      const k = kap('baraj'), kosu = T.BRANS[bransi].kosu, sn = bransi === 'sprint_seconds', durum = h('p', { class: 'ks-kucuk', role: 'status' }), sifirla = dugme('Bütün barajları ilk hâline döndür', async () => { if (await ortam.sor('Değiştirdiğiniz barajlar silinip ilk hâline dönsün mü?', { evet: 'İlk hâline döndür', sil: true })) { test.barajVer({}); barajCiz(); } }, 'ks-metin', { data: { ksBarajSifirla: '' } });
      const alan = (cins, yas) => {
        const n = B.anahtar(bransi, cins, yas), ilk = B.SINIR[bransi][cins][yas], simdiki = () => { const e = B.esik(bransi, { yas, cins }, test.D.ozel).esik; return e == null ? '' : T.degerYaz(bransi, e); };
        const i = h('input', { type: 'text', inputMode: kosu && !sn ? 'text' : 'decimal', autocomplete: 'off', value: simdiki(), placeholder: 'Yok', name: `baraj-${n}`, 'aria-label': `${B.YASLAR[yas]} yaş, ${B.CINS[cins].toLocaleLowerCase('tr')}`, data: { degisti: n in test.D.ozel ? '1' : '0' } });
        i.addEventListener('change', () => {
          const m = i.value.trim(), v = m ? T.degerOku(bransi, m) : null; if (m && (v == null || T.olasiDegil(bransi, v))) { durum.textContent = v == null ? (kosu ? (sn ? 'Saniye yazın, ör. 18,4.' : 'Dakika ve saniye yazın, ör. 15:30.') : 'Tekrar sayısını yazın.') : `${T.olasiDegil(bransi, v)}.`; durum.dataset.durum = 'uyari'; i.value = simdiki(); return; }
          const o = { ...test.D.ozel }; if (v === ilk) delete o[n]; else o[n] = v; test.barajVer(o); i.value = simdiki(); i.dataset.degisti = n in test.D.ozel ? '1' : '0'; durum.dataset.durum = ''; durum.textContent = 'Kaydedildi.'; sifirla.hidden = !Object.keys(test.D.ozel).length;
        }); return i;
      };
      sifirla.hidden = !Object.keys(test.D.ozel).length;
      koy(k, h('p', { class: 'ks-kucuk' }, `${kosu ? 'Geçmek için en çok bu süre.' : 'Geçmek için en az bu kadar tekrar.'} Boş kutuda baraj aranmaz. Değişiklik, bundan sonra biten testlerde geçerlidir.`),
        secim('barajBrans', 'Branş', T.BRANSLAR.map((b) => [b.anahtar, b.kisa]), bransi, (v) => { bransi = v; barajCiz(); }),
        h('table', { class: 'ks-baraj-tablo' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Yaş'), h('th', { scope: 'col' }, 'Erkek'), h('th', { scope: 'col' }, 'Kadın'))), h('tbody', {}, B.YASLAR.map((y, i) => h('tr', {}, h('th', { scope: 'row' }, i === B.YASLAR.length - 1 ? '50+' : y), h('td', {}, alan('E', i)), h('td', {}, alan('K', i)))))), durum, sifirla);
    }
    return { listeCiz, barajCiz };
  };
})();
