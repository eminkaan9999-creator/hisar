// ===== Rota dışı uyarısı (askerî araç takibi): güzergahtan eşikten fazla sapan araç herkese bildirilir =====
// Plaka başına sapma durumu: dis (uyarı verildi mi), t0 (sapmanın başladığı an)
const SAP = {};
// Rota dışı eşiği (m); 0 = uyarı kapalı (Güzergah düzenle → Rota dışı uyarısı)
function sapEsik() {
  const v = store.get('it_sapEsik');
  return v == null ? 2000 : +v;
}
// Bu telefonun iletilerde ve kayıtlarda kullanılan plakası: konvoya katılan araçta kendi aracı; ana araçta 531'deki araç, eski biçimli
// notta konvoy komutanı metnindeki "Plaka:" satırı; bilinmiyorsa "Konvoy aracı"
function kendiPlaka() {
  if (watchId == null && (aracRol() || (typeof AR !== 'undefined' && AR.w != null && store.get('it_arac')))) {
    const a = store.get('it_arac');
    return (a && a.plaka) || 'Araç';
  }
  return (anaArac().plaka || (/Plaka(?:sı)?:\s*(.+)/.exec(N().kk || '') || [])[1] || 'Konvoy aracı').trim();
}
// Ana konvoyun simgesi (konvoy durumu, Harekât Merkezi): araç tipi biliniyorsa onun simgesi, değilse konvoy simgesi
function anaAracIk() {
  const t = anaArac().tip;
  return t ? aracTipIk(t) : 'konvoy';
}
// Bu telefon konvoya araç olarak katılmış (bağımsız olmayan) bir araçsa rota dışı denetimini araç konum akışı yapar
function aracSapmaIzliyor() {
  return typeof AR !== 'undefined' && AR.w != null && (store.get('it_arac') || {}).tur !== 'bagimsiz';
}
// Güzergah karayolu verisiyle mi kuruldu: yol servisine ulaşılamayınca noktalar düz çizgiyle birleşir; gerçek yol bu
// çizgiden kilometrelerce açılabildiği için sapma ölçülemez (R2-09). "kısmi"de de bazı bacaklar düz çizgidir
function sapmaYolVar() {
  return !!(ROUTE && ROUTE.G && ROUTE.src === 'yol');
}
// Rota dışı şu an ölçülür mü: yol verisi var, intikal hareket etmiş (ana araç çıkış noktasını geçmiş; araç telefonunda
// bu bilgi ana aracın yayınıyla gelir) ve bitmemiş. Hareketten önce garnizonda, varıştan sonra tesiste "ROTA DIŞI"
// iletisi gitmez; araç listesi ve konvoy durumu da "rota dışında" demez. Varışa 1,5 km kala da ölçülmez: park yeri güzergahın üstünde değildir.
// Yarım kalıp eskiyen güzergaha (155) göre de ölçülmez: bugün katılan araçlar o intikalde değildir
function sapmaOlculur() {
  try {
    return sapmaYolVar() && !gzGecmis() && gecilen.has(0) && !nbBitti() && !(prog > 0 && CUM[CUM.length - 1] - prog < yakinM());
  } catch (_) {
    return false;
  }
}
// Konumu güzergahla karşılaştırır: eşikten fazla sapma 2,5 dakika sürerse (mola ve duruş hariç) bir kez "ROTA DIŞI"
// iletisi gönderilir; eşiğin %60'ına dönünce "güzergaha geri döndü" iletisi gider. kaynak 'arac': araç konum akışından.
// Araç telefonu konvoy takibini de devralmışsa aynı konum iki akıştan gelir; yalnız araç akışı sayılır, yoksa takibin
// yeni başlayan hız doğrulaması ilk konumlarda "duruyor" der ve 2,5 dakikalık sayaç baştan başlar
async function sapmaKontrol(ll, sp, kaynak) {
  const esik = sapEsik();
  if (!esik || !ll || !ROUTE || !ROUTE.G || !hesapVar()) return;
  if (kaynak !== 'arac' && aracSapmaIzliyor()) return;
  if (!sapmaOlculur()) {
    // ölçülemeyen sürede sayaç ve "uyarı verildi" durumu sıfırlanır: sonraki intikal temiz başlar, varıştan sonra
    // tesis çevresinde "güzergaha geri döndü" iletisi de gitmez
    for (const k in SAP) delete SAP[k];
    return;
  }
  const plaka = kendiPlaka(),
    s_ = SAP[plaka] || (SAP[plaka] = { dis: false, t0: 0 });
  let r;
  try {
    r = project(ll);
  } catch (_) {
    return;
  }
  const now = Date.now();
  if (yolMola() || (sp != null && sp < 1.5)) {
    if (!s_.dis) s_.t0 = 0;
    return;
  }
  if (r.off > esik) {
    // ana araç: güzergah birazdan gidilen yola uyarlanacak (393); yol tarifi alınamazsa uyarı eskisi gibi gider
    if (kaynak !== 'arac' && syYapar()) return;
    // konvoydaki araç: ana araç başka yola girdiyse güzergah o yola alınmıştır; uyarıdan önce son hâline bakılır
    if (kaynak === 'arac' && now - GZ.okunduT > 45000) gzOku();
  }
  if (r.off > esik) {
    if (!s_.t0) s_.t0 = now;
    if (!s_.dis && now - s_.t0 >= 150000) {
      s_.dis = true;
      let yer = '';
      // yer adı en çok 4 sn beklenir: ağ asılı kalırsa uyarı yer adısız gider, dakikalarca gecikmez
      const ac = new AbortController(),
        sure = setTimeout(() => ac.abort(), 4000);
      // güvenli mod: adres servisi yerine kendi haritamızdaki en yakın yerleşim (030)
      if (GUV) {
        yer = yerelYerAdi(ll, 15) || ilceAdi(ll, 25000);
        clearTimeout(sure);
      } else
        try {
          const q = await fetch(
            'https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1],
            { signal: ac.signal }
          );
          const j = await q.json(),
            a = j.address || {};
          yer = [a.town || a.county || a.village, a.province || a.state].filter(Boolean).join(', ');
        } catch (_) {
        } finally {
          clearTimeout(sure);
        }
      const txt =
        '⚠️ ROTA DIŞI: ' +
        plaka +
        ' saat ' +
        hm(now) +
        ' itibarıyla güzergahtan ' +
        kmYaz(r.off) +
        ' uzakta' +
        (yer ? ' (' + yer + ')' : '') +
        '. Konum: ' +
        (GUV ? '' : 'https://maps.google.com/?q=') + // güvenli modda harita firmasına bağlantı yok, yalnız koordinat
        ll[0].toFixed(5) +
        ',' +
        ll[1].toFixed(5);
      soyle('Dikkat, rota dışına çıkıldı');
      // çekim yoksa bekler (190 haberGonder); "gönderildi" yalnız gidince yazar
      haberGonder(txt).then(async id => id && (await kuyrukGitti(id, 8000)) && toast('Rota dışı uyarısı gönderildi'));
    }
  } else if (r.off < esik * 0.6) {
    if (s_.dis) {
      s_.dis = false;
      haberGonder('✅ ' + plaka + ' saat ' + hm(now) + ' itibarıyla güzergaha geri döndü.').then(
        async id => id && (await kuyrukGitti(id, 8000)) && toast('Güzergaha dönüş bildirildi')
      );
      soyle('Güzergaha geri dönüldü');
    }
    s_.t0 = 0;
  }
}
