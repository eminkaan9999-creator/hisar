// Bozuk veri testi (sürüm 51): telefonda kayıtlı ayarlar ya da oturumlar bozulmuşsa (yarım yazılmış, elle değiştirilmiş,
// başka bir sürümden kalmış, bozuk bir yedekten gelmiş) uygulama yine açılmalı, bütün ekranlar çizilmeli, ekranda
// "NaN / undefined" gibi yazılar çıkmamalı. Sağlam veri ise yüklenirken hiç değişmemeli.
//  1) Bilinen bozulmalar tek tek (nesne yerine null, dizi yerine yazı, boş atıcı listesi, bozuk atış ...).
//  2) Tohumlu rastgele bozulmalar (her çalıştırmada aynı 40 deneme).
//  3) Sağlam veri: ayarlar ve oturumlar yüklenince aynı kalır.
//  4) Bozuk yedek dosyası içe aktarılınca uygulama bozulmaz.
'use strict';
const { serve, check, section, finish, tarayici, fs, path, sleep } = require('./ortak');
const os = require('os');
const PORT = 8847;
const V28 = JSON.parse(fs.readFileSync(path.join(__dirname, 'veri', 'v28_kayit.json'), 'utf8'));
const META_K = Object.keys(V28.depo).find(k => /\.meta$/.test(k)), SES_K = Object.keys(V28.depo).filter(k => /\.s\./.test(k));

// tohumlu rastgele sayı (her çalıştırmada aynı dizi)
let tohum = 51 >>> 0; const rnd = () => { tohum |= 0; tohum = tohum + 0x6D2B79F5 | 0; let t = Math.imul(tohum ^ tohum >>> 15, 1 | tohum); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sec = a => a[Math.floor(rnd() * a.length)];
const KOTU = [null, '', 0, -1, 1e9, 'abc', [], {}, [null], [1, 2], { a: 1 }, true, false, '<b>x</b>', '9'.repeat(40), [[]], { id: null }, 'null'];
function boz(o, derin = 0) {
  if (o === null || typeof o !== 'object') return sec(KOTU);
  const ks = Object.keys(o); if (!ks.length || rnd() < 0.08) return sec(KOTU);
  const k = sec(ks), r = rnd();
  if (r < 0.25) delete o[k]; else if (r < 0.7 || derin > 3) o[k] = sec(KOTU); else o[k] = boz(o[k], derin + 1);
  return o;
}
const kopya = () => JSON.parse(JSON.stringify(V28.depo));
const ayarla = f => { const d = kopya(), m = JSON.parse(d[META_K]); f(m.settings, m); d[META_K] = JSON.stringify(m); return d; };
const oturumla = f => { const d = kopya(), k = SES_K[0], o = JSON.parse(d[k]); const y = f(o); d[k] = JSON.stringify(y === undefined ? o : y); return d; };

// Sayfa içinde: bütün ekranları gezer; çizilmeyen, hata veren ya da bozuk yazı gösteren yerleri döndürür
const GEZ = async () => { const h = window.__hisar, o = []; const uyu = ms => new Promise(r => setTimeout(r, ms));
  try { h.hideSplash(); } catch (e) { o.push('açılış:' + e.message); }
  for (const v of ['merkez', 'alistirma', 'gecmis', 'cihaz', 'kamera', 'menu', 'ayarlar', 'sensor']) { try { h.showView(v); await uyu(50); const el = document.getElementById('v-' + v); if (!el || el.hidden || !(el.innerText || '').trim()) o.push(v + ':boş'); } catch (e) { o.push(v + ':' + e.message.slice(0, 100)); } }
  for (const p of ['gorunum', 'veri', 'uygulama', 'program', 'ses', 'silah', 'profil', 'gelismis', 'algilama', 'montaj', 'lazer', 'hesap']) { try { h.closePages(); h.showView('ayarlar'); h.openSetPage(p); await uyu(30); } catch (e) { o.push('sayfa ' + p + ':' + e.message.slice(0, 100)); } }
  try { h.closePages(); h.showView('gecmis'); h.openGroups(); await uyu(30); h.closePages(); h.showView('alistirma'); h.tkKur(); await uyu(30); h.closePages(); h.showView('alistirma'); } catch (e) { o.push('grup/takım:' + e.message.slice(0, 100)); }
  for (const id of ['serbest', 'par', 'ritim', 'rehine', 'surpriz', 'zamankiyas', 'dayaniklilik', 'komut', 'degerlendirme', 'karar', 'kilif']) { try { h.closePages(); h.showView('alistirma'); h.openDrillSettings(id); await uyu(20); h.closePages(); h.openDrill(id); await uyu(30); h.showView('alistirma'); } catch (e) { o.push('alıştırma ' + id + ':' + e.message.slice(0, 100)); } }
  try { for (const x of h.sessions.filter(x => !x.sample).slice(0, 3)) { h.openReview(x); await uyu(50); for (const t of ['ozet', 'skor', 'grafik', 'iz']) { h.setSub(t); await uyu(40); } } h.showView('merkez'); } catch (e) { o.push('inceleme:' + e.message.slice(0, 100)); }
  try { h.openDrill('serbest'); await uyu(60); h.selectSource('demo', true); h.startRun(); await uyu(400); h.stopRun(false); await uyu(900); h.showView('merkez'); } catch (e) { o.push('oturum:' + e.message.slice(0, 100)); }
  const kotu = (document.body.innerText || '').match(/\b(undefined|NaN)\b|\[object Object\]|Invalid Date/g);
  if (kotu) o.push('yazı:' + [...new Set(kotu)].join(','));
  return o.join(' | '); };

async function dene(browser, depo, sonra) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(st => { try { if (!sessionStorage.getItem('__kuruldu')) { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); sessionStorage.setItem('__kuruldu', '1'); } } catch (e) {} }, depo);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  let gez = '', ek = null;
  try { await page.goto(`http://localhost:${PORT}/tetik/`); await page.waitForFunction(() => !!window.__hisar, null, { timeout: 8000 });
    if (sonra) ek = await sonra(page);
    gez = await page.evaluate(GEZ); }
  catch (e) { gez = 'AÇILMADI: ' + String(e.message || e).slice(0, 140); }
  await sleep(100); await ctx.close();
  return { tamam: !gez && !errs.length, gez, errs: [...new Set(errs)].slice(0, 2), ek };
}

// işleri dörder dörder yürütür (her deneme kendi tarayıcı bağlamında)
async function havuz(isler, n = 4) { const sonuc = new Array(isler.length); let sira = 0;
  await Promise.all(Array.from({ length: n }, async () => { for (;;) { const i = sira++; if (i >= isler.length) return; sonuc[i] = await isler[i](); } }));
  return sonuc; }

(async () => {
  const srv = await serve(PORT); const browser = await tarayici.launch();
  const DURUM = () => { const h = window.__hisar, S = h.S; return { prof: S.prof, atici: S.profiles.map(p => p.id + ':' + p.ad), grup: Array.isArray(S.groups) ? S.groups.length : typeof S.groups, mod: S.mode, el: S.hand, silah: S.weapon, ses: S.sound, mesafe: S.dist,
    montaj: !!(S.mount && S.mount.sensor && S.mount.phone), B: S.mount.sensor.B, lazer: !!(S.lazer && typeof S.lazer === 'object'), plan: S.plan, takim: S.takim.length, oturum: h.sessions.filter(s => !s.sample).map(s => s.shots.length) }; };

  section('1) Bilinen bozulmalar: uygulama açılıyor, değer onarılıyor');
  {
    const VAKA = [
      ['Montaj ayarı null', ayarla(s => { s.mount = null; }), d => d.montaj],
      ['Sensör montajı yazı', ayarla(s => { s.mount.sensor = 'bozuk'; }), d => d.montaj],
      ['Montaj yönü (B) yazı', ayarla(s => { s.mount.sensor.B = 'x'; }), d => d.B === null],
      ['Gruplar yazı', ayarla(s => { s.groups = 'abc'; }), d => d.grup === 0],
      ['Gruplarda bozuk kayıt', ayarla(s => { s.groups = [null, 5, { id: 'g1' }, { id: 'g2', ad: 7, uyeler: 'x' }]; }), d => d.grup === 2],
      ['Atıcı listesi boş', ayarla(s => { s.profiles = []; }), d => d.atici.join() === 'p1:Atıcı' && d.prof === 'p1'],
      ['Atıcı listesi null, seçili atıcı yok', ayarla(s => { s.profiles = null; s.prof = 'yok'; }), d => d.atici.length === 1 && d.prof === 'p1'],
      ['Atıcılarda bozuk kayıt ve aynı kimlik', ayarla(s => { s.profiles = [{ id: 'p1', ad: '' }, null, { id: 'p1', ad: 'İkinci' }, { ad: 'Kimliksiz' }, { id: 'pa', ad: 42 }]; s.prof = 'pa'; }), d => d.atici.join() === 'p1:Atıcı,pa:Atıcı' && d.prof === 'pa'],
      ['Atış tipi bilinmiyor', ayarla(s => { s.mode = 'lazerli'; }), d => d.mod === 'kuru'],
      ['El, silah ve ses bilinmiyor', ayarla(s => { s.hand = 5; s.weapon = null; s.sound = 'yüksek'; }), d => d.el === 'R' && d.silah === 'pistol' && d.ses === 'bip'],
      ['Mesafe yazı ve aşırı', ayarla(s => { s.dist = '99999'; }), d => d.mesafe === 1000],
      ['Mesafe sayı değil', ayarla(s => { s.dist = 'uzak'; }), d => d.mesafe === 25],
      ['Lazer ayarı null', ayarla(s => { s.lazer = null; }), d => d.lazer],
      ['Eğitim programı bozuk', ayarla(s => { s.plan = { days: 'hergün', goal: 'çok' }; }), d => Array.isArray(d.plan.days) && d.plan.days.length === 0 && d.plan.goal === 50],
      ['Takım kayıtları bozuk', ayarla(s => { s.takim = [null, 'x', { id: 't1', sira: 'x' }, { id: 't2', sira: ['p1'], son: { p1: { n: 'beş', avg: null } }, bitti: true }, { id: 't3', sira: ['p1', 'pa'], son: {} }, { id: 't4', sira: ['p1'], son: {} }]; }), d => d.takim === 1],
      ['Ayarların tamamı dizi', ayarla((s, m) => { m.settings = [1, 2, 3]; }), d => d.atici.length === 1 && d.mod === 'kuru'],
      ['Kayıt (meta) geçersiz yazı', Object.assign(kopya(), { [META_K]: '{' }), d => d.atici.length === 1],
      ['Kayıt (meta) dizi', Object.assign(kopya(), { [META_K]: '[]' }), d => d.oturum.length === 0],
      ['Oturum listesi (ids) sayı', ayarla((s, m) => { m.ids = 5; }), d => d.oturum.length === 0],
      ['Oturum listesinde bozuk ve yinelenen kimlik', ayarla((s, m) => { m.ids = [null, 7, m.ids[0], m.ids[0], 'yok']; }), d => d.oturum.length === 1],
      ['Oturumda bozuk atışlar', oturumla(o => { const iyi = o.shots[0]; o.shots = [null, 'x', { sc: 'on' }, {}, iyi, Object.assign({}, iyi, { tr: 'çok', ho: null, h: 99, c: 'x', x: 5, tz: 7 })]; }), d => d.oturum.includes(2)],
      ['Oturumun atışları dizi değil', oturumla(o => { o.shots = 'yok'; }), d => d.oturum.length === SES_K.length - 1],
      ['Oturum kaydı geçersiz yazı', Object.assign(kopya(), { [SES_K[0]]: '{"id":' }), d => d.oturum.length === SES_K.length - 1],
      ['Oturumda tarih ve süre bozuk', oturumla(o => { o.date = 'dün'; o.dur = -5; o.mode = 9; o.extra = 'x'; o.notes = null; }), d => d.oturum.length === SES_K.length],
    ];
    const kotu = []; let onarilan = 0;
    const rs = await havuz(VAKA.map(([ad, depo]) => () => dene(browser, depo, page => page.evaluate(DURUM))));
    VAKA.forEach(([ad, depo, onay], i) => { const r = rs[i]; let on = false; try { on = !!(r.ek && onay(r.ek)); } catch (e) {}
      if (!r.tamam || !on) kotu.push({ ad, gez: r.gez, errs: r.errs, ek: r.ek }); else onarilan++; });
    check(!kotu.length, `${VAKA.length} bozulmanın hepsinde uygulama açıldı, bütün ekranlar çizildi, değer onarıldı`, kotu.slice(0, 3));
    check(onarilan === VAKA.length, `Onarılan: ${onarilan}/${VAKA.length}`, kotu.map(k => k.ad));
  }

  section('2) Rastgele bozulmalar (tohumlu, 40 deneme)');
  {
    const kotu = [], isler = [];
    for (let i = 0; i < 40; i++) { const depo = kopya(), meta = JSON.parse(depo[META_K]), tur = i % 4; let ne = '';
      if (tur === 0) { const kac = 1 + Math.floor(rnd() * 3); for (let k = 0; k < kac; k++) boz(meta.settings); depo[META_K] = JSON.stringify(meta); ne = 'ayar (derin)'; }
      else if (tur === 1) { const a = sec(Object.keys(meta.settings)); meta.settings[a] = sec(KOTU); depo[META_K] = JSON.stringify(meta); ne = 'ayar.' + a + '=' + JSON.stringify(meta.settings[a]); }
      else if (tur === 2) { const k = sec(SES_K), o = JSON.parse(depo[k]); const kac = 1 + Math.floor(rnd() * 4); for (let j = 0; j < kac; j++) boz(o); depo[k] = JSON.stringify(o); ne = 'oturum'; }
      else { const k = sec(SES_K), o = JSON.parse(depo[k]); if (Array.isArray(o.shots) && o.shots.length) { const q = sec(o.shots); const kac = 1 + Math.floor(rnd() * 3); for (let j = 0; j < kac; j++) boz(q); } depo[k] = JSON.stringify(o); ne = 'atış'; }
      isler.push(async () => { const r = await dene(browser, depo); if (!r.tamam) kotu.push({ i, ne: ne.slice(0, 60), gez: r.gez.slice(0, 200), errs: r.errs }); }); }
    await havuz(isler);
    check(!kotu.length, '40 rastgele bozulmanın hepsinde uygulama açıldı ve bütün ekranlar çizildi', kotu.slice(0, 3));
  }

  section('3) Sağlam veri yüklenirken değişmiyor');
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(st => { try { for (const [k, v] of Object.entries(st)) localStorage.setItem(k, v); } catch (e) {} }, V28.depo);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.goto(`http://localhost:${PORT}/tetik/`); await page.waitForFunction(() => !!window.__hisar, null, { timeout: 8000 });
    const kayitli = JSON.parse(V28.depo[META_K]).settings;
    const d = await page.evaluate(kayitli => { const h = window.__hisar, S = JSON.parse(JSON.stringify(h.S)), fark = [];
      const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const bak = (k, a, b, yol) => { if (a && typeof a === 'object' && !Array.isArray(a) && b && typeof b === 'object' && !Array.isArray(b)) { for (const x in a) bak(x, a[x], b[x], yol + '.' + x); } else if (!esit(a, b)) fark.push(yol + ': ' + JSON.stringify(a) + ' → ' + JSON.stringify(b)); };
      for (const k in kayitli) bak(k, kayitli[k], S[k], k);
      return { fark, oturum: h.sessions.filter(s => !s.sample).map(s => ({ id: s.id, n: s.shots.length, sc: s.shots.map(q => q.sc), tr: s.shots.map(q => q.tr), dx: s.shots.map(q => q.dx), date: s.date, drill: s.drill, mode: s.mode, hand: s.hand })) }; }, kayitli);
    check(d.fark.length === 0, 'Kayıtlı ayarların hepsi olduğu gibi yüklendi (onarım sağlam veriye dokunmuyor)', d.fark.slice(0, 5));
    const beklenen = SES_K.map(k => JSON.parse(V28.depo[k])).filter(s => s.src !== 'demo').map(s => ({ id: s.id, n: s.shots.length, sc: s.shots.map(q => q.sc), tr: s.shots.map(q => q.tr), dx: s.shots.map(q => q.dx), date: s.date, drill: s.drill, mode: s.mode, hand: s.hand }));
    const sirala = a => a.slice().sort((x, y) => x.id < y.id ? -1 : 1);
    check(JSON.stringify(sirala(d.oturum)) === JSON.stringify(sirala(beklenen)) && beklenen.length >= 2, `Kayıtlı ${beklenen.length} oturum atışlarıyla birlikte aynen yüklendi`, { yuklenen: d.oturum.length, beklenen: beklenen.length });
    check(!errs.length, 'Sayfa hatası yok', errs.slice(0, 3));
    await ctx.close();
  }

  section('4) Bozuk yedek dosyası');
  {
    const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'tetik-bozuk-'));
    const iyi = JSON.parse(V28.depo[SES_K[0]]);
    const yedek = { app: 'hisar-tetik', v: 2, exported: Date.now(),
      settings: { profiles: [null, { id: 'pz', ad: 'Yedekten' }, { id: 5 }], groups: 'x', takim: 'x', weapons: [null, { ad: 5 }], dset: 'x', plan: 'x', hand: 9, dist: 'x', hiddenDrills: 'x', mainDrills: 'x', prof: {} },
      sessions: [null, 5, 'x', { id: 'a1' }, { id: 'a2', shots: 'x' }, { id: 7, shots: [] }, { id: 'a3', shots: [null, { sc: 'x' }], who: 'pz' },
        Object.assign({}, iyi, { id: 'a4', who: 'pz', shots: [iyi.shots[0], null, Object.assign({}, iyi.shots[0], { sc: 55, tr: 'x', c: 5, x: null })] }), Object.assign({}, iyi, { id: 'a5', date: 'x', mode: 5, extra: 7 })] };
    const dosya = path.join(klasor, 'bozuk-yedek.json'); fs.writeFileSync(dosya, JSON.stringify(yedek));
    const r = await dene(browser, {}, async page => { await page.evaluate(() => { const h = window.__hisar; h.hideSplash(); h.showView('ayarlar'); h.openSetPage('veri'); }); await sleep(250);
      await page.setInputFiles('#dImp', dosya); await sleep(700);
      return page.evaluate(() => { const h = window.__hisar; return { oturum: h.sessions.filter(s => !s.sample).map(s => s.id + ':' + s.shots.length).sort().join(), atici: h.S.profiles.map(p => p.id).join(), grup: Array.isArray(h.S.groups) && h.S.groups.length, toast: h.toastSon().slice(-1)[0] }; }); });
    check(r.tamam, 'Bozuk yedek içe aktarıldıktan sonra uygulama çalışıyor, bütün ekranlar çiziliyor', { gez: r.gez, errs: r.errs });
    check(r.ek && r.ek.oturum === 'a4:2,a5:' + iyi.shots.length && /pz/.test(r.ek.atici) && r.ek.grup === 0, 'Yedekten yalnız geçerli oturumlar ve atışlar alındı (bozuk atışlar atıldı)', r.ek);
    try { fs.rmSync(klasor, { recursive: true, force: true }); } catch (e) {}
  }

  await browser.close(); srv.close();
  process.exit(finish('Bozuk veri testi') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
