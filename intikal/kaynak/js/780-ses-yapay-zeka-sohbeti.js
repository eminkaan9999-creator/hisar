/* ===== Yapay zekâ sohbeti: kural dışı her soru sunucudaki yapay zekâya gider; yoksa yerel sohbet ===== */
const YZ = { var: null, t: 0, gecmis: [] };
async function yzDurum() {
  if (YZ.var != null && Date.now() - YZ.t < 3600e3) return YZ.var;
  try {
    const r = await fetch(SB + '/functions/v1/asistan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ islem: 'durum' })
    });
    const j = await r.json();
    YZ.var = !!j.var;
  } catch (_) {
    YZ.var = false;
  }
  YZ.t = Date.now();
  return YZ.var;
}
function yzHitap() {
  try {
    const h = store.get('it_hesap') || {},
      p = h.profil || {};
    const sub = /(Tğm|Ütğm|Yzb|Bnb|Yb|Alb|Tuğg|Tümg|Korg|Org|Astsb)/i.test((p.rutbe || '') + ' ' + (h.ad || ''));
    return sub
      ? 'Komutanım'
      : p.adi ||
          String(h.ad || '')
            .split(' ')
            .slice(-2, -1)[0] ||
          '';
  } catch (_) {
    return '';
  }
}
function yzBaglam() {
  /* yapay zekâya yalnız isimsiz durum sayıları gider: isim, plaka, yer adı ve güzergâh GÖNDERİLMEZ */
  const b = {
    saat: new Date().toLocaleString('tr-TR', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'long' }),
    hitap: yzHitap()
  };
  try {
    b.hiz_kmsa = Math.round(+($('nhV') && $('nhV').textContent) || 0);
  } catch (_) {}
  try {
    if (asIntikalVar()) {
      const n = nextIdx();
      b.intikal = { kalan_km: Math.round((WPD[WPD.length - 1] - prog) / 1000), tahmini_varis: hm(eta(ORD.length - 1)) };
      if (n >= 0) b.intikal.siradaki = { kalan_km: Math.round((WPD[n] - prog) / 1000), saat: hm(eta(n)) };
      const ym = yolMola();
      if (ym) b.intikal.mola_dk = Math.round((Date.now() - ym.ts) / 60000);
    } else b.intikal = 'aktif intikal yok';
  } catch (_) {}
  try {
    const L_ = ((AR && AR.L) || []).filter(o => o.tur !== 'kisi');
    if (L_.length)
      b.konvoy = L_.slice(0, 40).map(o => ({
        hiz: o.sp != null ? Math.round(o.sp * 3.6) : null,
        son_dk: o.t ? Math.round((Date.now() - o.t) / 60000) : null
      }));
  } catch (_) {}
  try {
    const hv = $('hava');
    if (hv && hv.textContent.trim())
      b.hava = String(hv.dataset.metin || hv.textContent)
        .split('\n')[0]
        .trim()
        .slice(0, 140);
  } catch (_) {}
  return b;
}
function yerelSohbet(ham) {
  const s = asKatla(ham),
    h = yzHitap(),
    saat = new Date().getHours(),
    sel = h ? h + ', ' : '';
  let durum = '';
  try {
    if (asIntikalVar()) {
      const n = nextIdx();
      if (n >= 0) durum = ' Konvoy yolda; sıradaki nokta ' + ad(n) + ', ' + asKm(Math.max(0, WPD[n] - prog)) + ' kaldı.';
    }
  } catch (_) {}
  if (/gunaydin/.test(s)) return 'Günaydın ' + (h || '') + '. Hayırlı bir gün olsun.' + durum;
  if (/iyi aksamlar|iyi geceler/.test(s)) return 'İyi akşamlar ' + (h || '') + '.' + durum;
  if (/tesekkur|sag ol|eyvallah/.test(s)) return 'Rica ederim ' + (h || '') + ', her zaman buradayım.';
  if (/kimsin|adin ne/.test(s)) return 'Ben HİSAR Asistan. Konvoyu takip eder, sorularınızı cevaplar, mesaj ve bildirimlerinizi iletirim.';
  if (/saka|fikra/.test(s)) return 'Konvoyda en hızlı haber, telsizden önce kantine ulaşır derler. Ben ikisinden de önce size ulaşırım.';
  if (/ne haber|naber|nbr|nasilsin|nasil gidiyor|merhaba|selam|sohbet|konusalim|canim sikildi/.test(s))
    return (
      (saat >= 5 && saat < 11 ? 'Günaydın ' : '') +
      sel +
      'iyiyim, teşekkür ederim. Siz nasılsınız?' +
      (durum || ' Şu an aktif bir intikal görünmüyor; isterseniz hızlı konvoy kurabilirim.')
    );
  return null;
}
async function asYZ(ham) {
  const yerel = yerelSohbet(ham);
  if (!(await yzDurum())) {
    asDurum('', null, null, true);
    return asKonus(yerel || 'Bunu anlayamadım. Örneğin "sıradaki nokta", "en yakın benzinlik" ya da "ne zaman varırız" diyebilirsiniz.', 8);
  }
  asDurum('konusuyor', null, 'Düşünüyorum…');
  try {
    const k = await pushKimlik(),
      h = store.get('it_hesap') || {};
    const ac = new AbortController(),
      zt = setTimeout(() => ac.abort(), 11000);
    let j;
    try {
      const r = await fetch(SB + '/functions/v1/asistan', {
        method: 'POST',
        signal: ac.signal,
        headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
        body: JSON.stringify({
          kanal: k && k.kanal,
          jeton: k && k.jeton,
          c: h.c,
          oturum: store.get('it_oturum'),
          mesaj: ham,
          gecmis: YZ.gecmis.slice(-8),
          baglam: yzBaglam()
        })
      });
      j = await r.json();
    } finally {
      clearTimeout(zt);
    }
    if (!j || !j.cevap) throw 0;
    YZ.gecmis.push({ r: 'k', t: ham }, { r: 'a', t: j.cevap });
    if (YZ.gecmis.length > 16) YZ.gecmis.splice(0, YZ.gecmis.length - 16);
    asKonus(j.cevap);
    if (j.komut) {
      const k2 = asistanAnla(j.komut);
      if (k2 && !['bilinmiyor', 'sohbet', 'bos'].includes(k2.tip))
        setTimeout(
          () => {
            Promise.resolve(asistanYap(k2, j.komut)).catch(() => {});
          },
          Math.min(6500, 700 + j.cevap.length * 60)
        );
    }
  } catch (_) {
    asDurum('', null, null, true);
    asKonus(yerel || 'Şu an yapay zekâya ulaşamadım. Komutları yine kullanabilirsiniz.', 6);
  }
}
async function asistanYap(k, ham) {
  const yok = 'Aktif bir intikal yok.';
  switch (k.tip) {
    case 'sonraki': {
      if (!asIntikalVar()) return asKonus(yok);
      const n = nextIdx();
      if (n < 0) return asKonus('Geçilecek kontrol noktası kalmadı.');
      const km = Math.max(0, WPD[n] - prog);
      return asKonus('Sıradaki nokta ' + kod(n) + ' ' + ad(n) + '. ' + asKm(km) + ' kaldı, tahmini varış saat ' + hm(eta(n)) + '.');
    }
    case 'kalan': {
      if (!asIntikalVar()) return asKonus(yok);
      const km = Math.max(0, WPD[last()] - prog);
      return asKonus(ad(last()) + ' varış noktasına ' + asKm(km) + ' yol kaldı. Tahmini varış saat ' + hm(eta(last())) + '.');
    }
    case 'varis': {
      if (!asIntikalVar()) return asKonus(yok);
      const kal = eta(last()) - Date.now(),
        sa = Math.floor(kal / 3600e3),
        dk = Math.round((kal % 3600e3) / 60000);
      return asKonus(
        'Tahmini varış saat ' +
          hm(eta(last())) +
          '. Yaklaşık ' +
          (sa ? sa + ' saat ' : '') +
          (dk || !sa ? dk + ' dakika' : '') +
          ' sonra ' +
          ad(last()) +
          '.'
      );
    }
    case 'hiz': {
      const v = parseInt(($('nhV') || {}).textContent) || parseInt(($('kHiz') || {}).textContent) || 0;
      return asKonus(watchId == null && !CS.izle ? 'Takip açık değil.' : 'Hızınız saatte ' + v + ' kilometre.');
    }
    case 'hava': {
      if (!HAVA || !HAVA.l || !HAVA.l[0]) return asKonus('Hava bilgisi henüz alınamadı.');
      let t = 'Bulunduğunuz yerde ' + havaCumle(HAVA.l[0]) + '.';
      const r = (HZC.L || []).find(x => x.risk);
      if (r)
        t +=
          ' Yolda dikkat: saat ' +
          hm(r.ts) +
          ' civarı ' +
          ad(r.k) +
          ' bölgesinde ' +
          r.risk.toLocaleLowerCase('tr-TR') +
          ', ' +
          Math.round(r.t) +
          ' derece.';
      else if (HZC.L && HZC.L.length) {
        const s = HZC.L[HZC.L.length - 1];
        t +=
          ' Varışta ' + ad(s.k) + ' için ' + (WMO[s.c] || '').toLocaleLowerCase('tr-TR') + ', ' + Math.round(s.t) + ' derece bekleniyor.';
      }
      return asKonus(t);
    }
    case 'molaVer': {
      if (watchId == null) return asKonus('Mola vermek için intikal takibinin açık olması gerekir.');
      if (yolMola()) return asKonus('Zaten moladasınız.');
      await asOnaysiz(yolMolaBaslat);
      return asKonus(yolMola() ? 'Mola başlatıldı, saat ' + hm(yolMola().ts) + '. Bilgi notuna eklendi.' : 'Mola başlatılamadı.');
    }
    case 'molaBit': {
      if (!yolMola()) return asKonus('Şu an molada değilsiniz.');
      await asOnaysiz(noktaBas);
      return asKonus(yolMola() ? 'Mola bitirilemedi.' : 'Mola sona erdi, saat ' + hm(Date.now()) + '. İyi yolculuklar.');
    }
    case 'mesaj': {
      if (!hesapVar()) return asKonus('Mesaj için hesabınızla giriş yapın.');
      if (!k.metin) return asKonus('Mesajı da söyleyin. Örneğin: konvoya mesaj, mola yerine geçiyoruz.');
      asKonus('Konvoya gönderiyorum: ' + k.metin, 0);
      asBekleBaslat('Mesaj 3 sn içinde gönderilecek', 3, async () => {
        const ok = await msjGonder(k.metin, '');
        asKonus(ok ? 'Mesaj konvoya gönderildi.' : 'Mesaj gönderilemedi.', 3);
      });
      return;
    }
    case 'bildir': {
      if (!hesapVar()) return asKonus('Bildirim için hesabınızla giriş yapın.');
      const btn = [...$('bdIzgara').querySelectorAll('button')].find(b => b.textContent.includes(k.etiket));
      if (!btn) return asKonus('Bildirim türü bulunamadı.');
      asKonus(k.etiket + ' bildirimi konumunuzla birlikte gönderilecek. İptal için dokunun.', 0);
      asBekleBaslat(k.ikon + ' ' + k.etiket + ' · 5 sn içinde gönderilecek', 5, async () => {
        btn.click();
        asKonus(k.etiket + ' bildirimi komutana ve konvoya iletildi.', 4);
      });
      return;
    }
    case 'yer': {
      const i = KAT.findIndex(x => x[1] === k.kat);
      if (i < 0) return asKonus('Bulunamadı.');
      KS.sek = 'yakin';
      asKonus('En yakın ' + k.kat.toLocaleLowerCase('tr-TR') + ' aranıyor…', 0);
      await katAc(i, '');
      const L_ = katVeri().sort((a, b) => a.uz - b.uz);
      const p = L_[0];
      if (!p) return asKonus('Yakında kayıtlı ' + k.kat.toLocaleLowerCase('tr-TR') + ' bulunamadı.');
      return asKonus(
        'En yakın ' +
          k.kat.toLocaleLowerCase('tr-TR') +
          ': ' +
          (p.ad || p.marka || k.kat) +
          ', ' +
          asKm(p.uz) +
          ' uzakta. Listeyi ekranda açtım.'
      );
    }
    case 'konvoy': {
      const L = (typeof AR !== 'undefined' && AR.L) || [];
      if (!L.length && !asIntikalVar()) return asKonus('Takip edilen konvoy yok.');
      try {
        kdAc();
      } catch (_) {}
      const kayip = L.filter(o => o.t && Date.now() - o.t > 10 * 60000).length;
      return asKonus(
        'Konvoyda ' +
          (L.length + (asIntikalVar() ? 1 : 0)) +
          ' araç var.' +
          (kayip ? ' ' + kayip + ' araçtan on dakikadır konum gelmiyor.' : ' Tüm araçlardan konum geliyor.') +
          ' Ayrıntılar ekranda.'
      );
    }
    case 'oneri': {
      const x = (() => {
        try {
          return onerHesap()[0];
        } catch (_) {
          return null;
        }
      })();
      return asKonus(x ? 'Önerim: ' + x.m + '.' : 'Şu an için bir önerim yok, her şey yolunda görünüyor.');
    }
    case 'hatirlat': {
      const t = k.abs || (k.dk ? Date.now() + k.dk * 60000 : 0);
      if (!t) return asKonus('Ne zaman hatırlatayım? Örneğin: on dakika sonra hatırlat, yakıt al.');
      const L_ = store.get('it_hatirlat') || [];
      L_.push({ t, metin: k.metin || '' });
      store.set('it_hatirlat', L_.slice(-20));
      try {
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
      } catch (_) {}
      return asKonus('Tamam, saat ' + hm(t) + ' için hatırlatma kuruldu' + (k.metin ? ': ' + k.metin : '') + '.');
    }
    case 'notHazirla': {
      try {
        notAc();
      } catch (_) {}
      let m = '';
      try {
        m = notMetni();
      } catch (_) {}
      const n = (m.match(/^\s*\d+\./gm) || []).length;
      return asKonus(
        'Bilgi notu hazır' +
          (n ? ', ' + n + ' madde var' : '') +
          '. Ekranda açtım; paylaşmak için "bilgi notunu gönder" diyebilir ya da Paylaş düğmesine dokunabilirsiniz.'
      );
    }
    case 'notOku': {
      let m = '';
      try {
        m = notMetni();
      } catch (_) {}
      if (!m) return asKonus('Bilgi notu henüz oluşmadı.');
      const bosV = /\.{6,}/.test(m);
      m = m.replace(/\.{4,}(’de)?/g, ' ');
      const oz = (m.split(/OLAY ÖZETİ:?/i)[1] || m)
        .replace(/Arz ederim\.?/i, '')
        .replace(/^[\s;:,.-]+/, '')
        .trim();
      const t = oz
        .split('\n')
        .map(x => x.trim())
        .filter(Boolean)
        .slice(0, 6)
        .join(' ');
      return asKonus(
        (bosV ? 'Notta doldurulmamış yerler var. ' : '') + (t.length > 700 ? t.slice(0, 700) + '…' : t),
        Math.min(40, 6 + t.length / 13)
      );
    }
    case 'notGonder': {
      let m = '';
      try {
        m = notMetni();
      } catch (_) {}
      if (!m) return asKonus('Bilgi notu henüz oluşmadı.');
      try {
        if (navigator.share) {
          await navigator.share({ text: m });
          return asKonus('Bilgi notu paylaşıldı.', 3);
        }
      } catch (_) {}
      try {
        notAc();
      } catch (_) {}
      return asKonus('Bilgi notunu ekranda açtım. Göndermek için Paylaş düğmesine dokunun.');
    }
    case 'brifing': {
      if (!R.length) return asKonus('Kayıtlı intikal yok.');
      let z;
      try {
        z = intikalOzet();
      } catch (_) {
        return asKonus('Özet hazırlanamadı.');
      }
      const km_ = z.gid > 1000 ? Math.round(z.gid / 1000) + ' kilometre yol' : 'henüz yol kaydı yok',
        ml = z.mlN ? z.mlN + ' mola, toplam ' + gunKalan(z.mt).replace('sa', 'saat').replace('dk', 'dakika') : 'mola verilmedi';
      if (k.alt === 'mola') return asKonus(z.mlN ? 'Bugüne kadar ' + ml + '.' : 'Henüz mola verilmedi.');
      if (k.alt === 'km') return asKonus(z.gid > 1000 ? 'Şu ana kadar ' + km_ + ' yapıldı.' : 'Henüz yol kaydı yok.');
      let t = 'Günlük özet: ' + km_ + ', ' + ml + (z.oh ? ', ortalama hız saatte ' + z.oh + ' kilometre' : '') + '.';
      try {
        if (asIntikalVar()) {
          const n = nextIdx();
          if (n >= 0)
            t +=
              ' Sıradaki nokta ' +
              kod(n) +
              ' ' +
              ad(n) +
              ', ' +
              asKm(Math.max(0, WPD[n] - prog)) +
              '. Tahmini varış saat ' +
              hm(eta(last())) +
              '.';
        }
      } catch (_) {}
      try {
        const L_ = AR.L || [],
          kp = L_.filter(o => o.t && Date.now() - o.t > 10 * 60000).length;
        if (L_.length) t += ' Konvoyda ' + L_.length + ' araç izleniyor' + (kp ? ', ' + kp + ' araçtan konum gelmiyor.' : '.');
      } catch (_) {}
      return asKonus(t, Math.min(30, 6 + t.length / 13));
    }
    case 'sesliMesaj': {
      if (!hesapVar()) return asKonus('Sesli mesaj için hesabınızla giriş yapın.');
      let th = '';
      if (k.hedef) {
        try {
          if (!MS.kisi || !Object.keys(MS.kisi).length) await kisiYenile();
        } catch (_) {}
        const h = asKisiBul(k.hedef);
        if (!h) return asKonus(k.hedef + ' rehberde bulunamadı.');
        th = h.c;
      }
      asKapat();
      try {
        await msjAc();
        if (th) konusmaAc(th);
        else konusmaAc('');
      } catch (_) {}
      setTimeout(() => {
        try {
          sesKayitBasla();
        } catch (_) {}
      }, 600);
      return;
    }
    case 'mesajOku': {
      try {
        if (!MS.L || !MS.L.length) await msjOku();
      } catch (_) {}
      const benC = kimBilgi().c;
      const L_ = (MS.L || [])
        .filter(m => !(m.kim && m.kim.c === benC) && (m.txt || m.ses || m.foto || m.ek))
        .sort((a, b) => b.t - a.t)
        .slice(0, 3)
        .reverse();
      if (!L_.length) return asKonus('Yeni mesaj yok.');
      const t = L_.map(
        m =>
          (adDuzelt(m.kim && m.kim.ad) || 'Biri') +
          (m.to ? ' size' : '') +
          ': ' +
          (m.txt ? String(m.txt).slice(0, 160) : m.ses ? 'sesli mesaj' : m.foto ? 'fotoğraf' : 'ek')
      ).join('. ');
      return asKonus('Son mesajlar. ' + t + '.', Math.min(30, 6 + t.length / 13));
    }
    case 'kisiMesaj': {
      if (!hesapVar()) return asKonus('Mesaj için hesabınızla giriş yapın.');
      try {
        if (!MS.kisi || !Object.keys(MS.kisi).length) await kisiYenile();
      } catch (_) {}
      const h = asKisiBul(k.hedef);
      if (!h) return asKonus(k.hedef + ' rehberde bulunamadı. Konvoya göndermek için "konvoya mesaj" deyin.');
      if (!k.metin) return asKonus(adDuzelt(h.ad) + ' için mesajı da söyleyin.');
      asKonus(adDuzelt(h.ad) + ' kişisine gönderiyorum: ' + k.metin, 0);
      asBekleBaslat('Mesaj 3 sn içinde gönderilecek', 3, async () => {
        const ok = await msjGonder(k.metin, h.c);
        asKonus(ok ? 'Mesaj ' + adDuzelt(h.ad) + ' kişisine gönderildi.' : 'Mesaj gönderilemedi.', 3);
      });
      return;
    }
    case 'gecildi': {
      if (watchId == null) return asKonus('Geçiş için intikal takibinin açık olması gerekir.');
      if (yolMola()) return asKonus('Şu an moladasınız. Önce "mola bitti" deyin.');
      const h = noktaHedef();
      if (!h) return asKonus('İşaretlenecek kontrol noktası kalmadı.');
      const ad_ = kod(h.k) + ' ' + ad(h.k);
      await asOnaysiz(noktaBas);
      return asKonus(
        gecilen.has(h.k)
          ? ad_ + ' geçildi olarak işaretlendi, saat ' + hm(Date.now()) + '. Bilgi notuna eklendi.'
          : ad_ + ' işaretlenemedi.'
      );
    }
    case 'harita': {
      try {
        if (k.is === 'yak') map.zoomIn(2);
        else if (k.is === 'uzak') map.zoomOut(2);
        else {
          const ll = asBenLL();
          if (!ll) return asKonus('Konumunuz henüz alınamadı.');
          navOrtala(ll, Math.max(map.getZoom(), 13));
        }
      } catch (_) {}
      return asKonus(k.is === 'yak' ? 'Yakınlaştırdım.' : k.is === 'uzak' ? 'Uzaklaştırdım.' : 'Haritayı konumunuza ortaladım.', 2.5);
    }
    case 'katman': {
      try {
        store.set('it_altlikElle', Date.now());
        altlikSec(k.a);
      } catch (_) {}
      return asKonus(k.a === 'gece' ? 'Gece haritası açıldı.' : k.a === 'uydu' ? 'Uydu haritası açıldı.' : 'Sokak haritası açıldı.', 2.5);
    }
    case 'geride': {
      const L_ = ((typeof AR !== 'undefined' && AR.L) || []).filter(o => o.tur !== 'bagimsiz' && o.tur !== 'kisi');
      if (!L_.length) return asKonus('Takip edilen araç yok.');
      const g = L_.map(o => ({ o, g: asGoreli(o), kp: o.t && Date.now() - o.t > 10 * 60000 }))
        .filter(x => x.kp || (x.g != null && x.g < -2000))
        .sort((a, b) => (a.g || 0) - (b.g || 0));
      if (!g.length) return asKonus('Geride kalan araç yok, konvoy toplu ilerliyor.');
      try {
        const x = g[0];
        if (x.o.ll) navOrtala(x.o.ll, 12);
      } catch (_) {}
      return asKonus(
        g
          .map(x => (x.o.plaka || x.o.ad || 'Bir araç') + (x.kp ? ' sinyal vermiyor' : ' ' + Math.round(-x.g / 1000) + ' kilometre geride'))
          .join(', ') + '.'
      );
    }
    case 'konvoyNerede': {
      const ll = asBenLL();
      if (!ll) return asKonus('Konvoyun konumu henüz bilinmiyor.');
      let yer = '';
      try {
        yer = ($('gpsYer') || {}).textContent || '';
      } catch (_) {}
      if (!yer || /alınıyor|^Konumunuz$/.test(yer)) {
        try {
          const y = await yerAdiBul(ll);
          yer =
            y && y.kisa && !/^Konum /.test(y.kisa)
              ? y.kisa + (y.uzun && !/bulunamadı|Kontrol noktası/.test(y.uzun) ? ', ' + y.uzun.split(' · ')[0] : '')
              : '';
        } catch (_) {}
      }
      if (/^Konumunuz$/.test(yer || '')) yer = '';
      let t = 'Konvoy şu an ' + (yer && !/alınıyor/.test(yer) ? yer + ' civarında' : 'haritada gösterilen konumda') + '.';
      try {
        if (asIntikalVar()) {
          const n = nextIdx();
          if (n >= 0) t += ' Sıradaki nokta ' + kod(n) + ' ' + ad(n) + ', ' + asKm(Math.max(0, WPD[n] - prog)) + ' ileride.';
        }
      } catch (_) {}
      try {
        navOrtala(ll, Math.max(map.getZoom(), 12));
      } catch (_) {}
      return asKonus(t);
    }
    case 'aracNerede': {
      const o = asAracBul(k.hedef);
      if (!o) return asKonus(k.hedef + ' bulunamadı. Plakayı ya da araç komutanının adını söyleyin.');
      if (!o.ll) return asKonus((o.plaka || o.ad) + ' için konum yok.');
      try {
        navOrtala(o.ll, 13);
      } catch (_) {}
      const g = asGoreli(o),
        yas = o.t ? Date.now() - o.t : 0;
      let t = (o.plaka || o.ad) + ' ';
      t +=
        g == null
          ? 'haritada gösterildi'
          : Math.abs(g) < 1000
            ? 'konvoyla birlikte'
            : g < 0
              ? Math.round(-g / 1000) + ' kilometre geride'
              : Math.round(g / 1000) + ' kilometre ileride';
      if (yas > 10 * 60000) t += ', ancak ' + Math.round(yas / 60000) + ' dakikadır konum gelmiyor';
      else if (o.sp != null) t += ', hızı saatte ' + Math.round(o.sp * 3.6) + ' kilometre';
      return asKonus(t + '.');
    }
    case 'yolTarifi': {
      asKonus(k.hedef + ' aranıyor…', 0);
      const y = await asYerBul(k.hedef);
      if (!y) return asKonus(k.hedef + ' bulunamadı.');
      asKapat();
      try {
        ytAc({ ad: y.ad, ll: y.ll });
      } catch (_) {}
      const b = asBenLL();
      if (b) {
        const d = hav(b, y.ll);
        setTimeout(() => asKonus(y.ad + ' için yol tarifi hesaplanıyor. Kuş uçuşu ' + asKm(d) + '.', 6), 300);
      }
      return;
    }
    case 'uzaklik': {
      asKonus(k.hedef + ' aranıyor…', 0);
      const y = await asYerBul(k.hedef);
      if (!y) return asKonus(k.hedef + ' bulunamadı.');
      const b = asBenLL();
      if (!b) return asKonus('Konumunuz henüz alınamadı.');
      try {
        map.fitBounds([b, y.ll], { padding: [60, 60] });
      } catch (_) {}
      return asKonus(y.ad + ' kuş uçuşu ' + asKm(hav(b, y.ll)) + ' uzakta. Yol tarifi için "' + y.ad + ' yol tarifi" deyin.');
    }
    case 'yardim':
      asDurum('', null, null, true);
      return asKonus(
        'Şunları söyleyebilirsiniz: sıradaki nokta, ne zaman varırız, hava nasıl, mola ver, özet ver, kim geride kaldı, konvoya mesaj, isimle mesaj, son mesajları oku, bilgi notunu oku, on dakika sonra hatırlat, bir yere yol tarifi, geçildi işaretle.',
        14
      );
    case 'sohbet':
      return asYZ(ham);
    default:
      return asYZ(ham);
  }
}
const AS_DEVAM = new Set([
  'sohbet',
  'sonraki',
  'kalan',
  'varis',
  'hiz',
  'hava',
  'konvoy',
  'konvoyNerede',
  'geride',
  'aracNerede',
  'brifing',
  'mesajOku',
  'oneri',
  'yer',
  'uzaklik',
  'notOku',
  'yardim',
  'bilinmiyor'
]);
/* sohbet modu: cevap bittikten sonra en fazla 2 kez daha dinler; sessizlikte kapanır */
function asDevamPlanla(k, cevapUz) {
  clearTimeout(AS.devT);
  if (!AS_DEVAM.has(k.tip) || AS.bas || (AS.tur || 0) >= 2) return;
  const bekle = Math.min(30000, 1500 + ((cevapUz || 60) / 13) * 1000);
  clearTimeout(AS.kapT);
  AS.devT = setTimeout(() => {
    const p = $('asPanel');
    if (!p || !p.classList.contains('on') || AS.dinle || AS.bekle || document.hidden) return;
    AS.tur = (AS.tur || 0) + 1;
    asistanBaslat({ devam: true });
  }, bekle);
}
function asistanBaslat(op) {
  op = op && op.type ? {} : op || {};
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  if (AS.dinle) {
    try {
      AS.r.stop();
    } catch (_) {}
    return;
  }
  if (!op.devam) {
    AS.tur = 0;
    clearTimeout(AS.devT);
  }
  AS.bas = !!op.bas;
  if (AS.bekle) return;
  try {
    speechSynthesis.cancel();
  } catch (_) {}
  try {
    sesAc();
  } catch (_) {}
  const r = new SR();
  AS.r = r;
  r.lang = 'tr-TR';
  r.interimResults = true;
  r.continuous = !!op.bas;
  r.maxAlternatives = 3;
  let son = '',
    sonAlt = [],
    bitti = false;
  AS.dinle = true;
  $('fAsist').classList.add('dinle');
  asDurum(
    'dinliyor',
    '',
    op.devam
      ? 'Başka bir şey? (dinliyorum)'
      : op.bas
        ? 'Konuşun, bırakınca gönderilir'
        : '“Sıradaki nokta”, “Özet ver”, “Kim geride kaldı” …',
    false
  );
  try {
    navigator.vibrate && navigator.vibrate(15);
  } catch (_) {}
  r.onresult = e => {
    let t = '';
    sonAlt = [];
    for (let i = op.bas ? 0 : e.resultIndex; i < e.results.length; i++) {
      t += e.results[i][0].transcript;
      if (e.results[i].isFinal) for (let j = 0; j < e.results[i].length; j++) sonAlt.push(e.results[i][j].transcript);
    }
    son = t.trim();
    asDurum('dinliyor', son, '', false);
  };
  r.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      bitti = true;
      AS.dinle = false;
      $('fAsist').classList.remove('dinle');
      asKonus('Mikrofon izni verilmedi. Ayarlardan mikrofon iznini açın.', 6);
    }
  };
  r.onend = () => {
    AS.dinle = false;
    $('fAsist').classList.remove('dinle');
    if (bitti) return;
    bitti = true;
    if (!son) {
      if (op.devam) {
        asKapat();
        return;
      }
      asDurum('', null, 'Ses algılanamadı. Tekrar dokunup konuşun.', true);
      AS.kapT = setTimeout(asKapat, 6000);
      return;
    }
    let k = asistanAnla(son);
    if (k.tip === 'bilinmiyor')
      for (const a of sonAlt) {
        const x = asistanAnla(a);
        if (x.tip !== 'bilinmiyor') {
          k = x;
          son = a;
          break;
        }
      }
    asDurum('', son, null, false);
    Promise.resolve(asistanYap(k, son))
      .then(() => {
        const c = ($('asPanel') && $('asPanel').querySelector('.asCevap').textContent) || '';
        asDevamPlanla(k, c.length);
      })
      .catch(() => {});
  };
  try {
    r.start();
  } catch (e) {
    AS.dinle = false;
    $('fAsist').classList.remove('dinle');
    if (op.devam) {
      asKapat();
      return;
    }
    asKonus('Dinleme başlatılamadı.', 4);
  }
}
(function () {
  const b = document.createElement('button');
  b.id = 'fAsist';
  b.setAttribute('aria-label', 'HİSAR Asistan – sesli komut');
  b.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) b.hidden = true;
  /* dokun = bir kez dinle; basılı tut = bas-konuş (bırakınca gönderir) */
  let bt = null,
    uzun = false;
  b.addEventListener('pointerdown', e => {
    e.stopPropagation();
    uzun = false;
    clearTimeout(bt);
    if (AS.dinle) return;
    bt = setTimeout(() => {
      uzun = true;
      asistanBaslat({ bas: true });
    }, 350);
  });
  const birak = e => {
    clearTimeout(bt);
    if (uzun && AS.dinle && AS.bas) {
      try {
        AS.r.stop();
      } catch (_) {}
    }
  };
  b.addEventListener('pointerup', birak);
  b.addEventListener('pointercancel', birak);
  b.addEventListener('pointerleave', birak);
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.onclick = e => {
    if (uzun) {
      uzun = false;
      e.preventDefault();
      return;
    }
    asistanBaslat();
  };
  const f = $('navFab');
  if (f) f.prepend(b);
  else {
    const m = $('mapw');
    if (m) m.appendChild(b);
  }
})();
