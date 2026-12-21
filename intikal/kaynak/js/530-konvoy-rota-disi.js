// ===== Rota dışı uyarısı (askerî araç takibi): güzergahtan eşikten fazla sapan araç herkese bildirilir =====
// Plaka başına sapma durumu: dis (uyarı verildi mi), t0 (sapmanın başladığı an)
const SAP = {};
// Rota dışı eşiği (m); 0 = uyarı kapalı (Güzergah düzenle → Rota dışı uyarısı)
function sapEsik() {
  const v = store.get('it_sapEsik');
  return v == null ? 2000 : +v;
}
// Bu telefonun iletilerde ve kayıtlarda kullanılan plakası: araç telefonunda kendi aracı; ana araçta planın tek aracı
// (bilgi notundaki araç listesi), eski biçimli notta konvoy komutanı metnindeki "Plaka:" satırı; bilinmiyorsa "Konvoy aracı"
function kendiPlaka() {
  if (aracRol() || (typeof AR !== 'undefined' && AR.w != null && store.get('it_arac'))) {
    const a = store.get('it_arac');
    return (a && a.plaka) || 'Araç';
  }
  const n = N(),
    P = (Array.isArray(n.arac) ? n.arac : []).map(a => String((a && a.plaka) || '').trim()).filter(Boolean);
  if (P.length === 1) return P[0];
  return ((/Plaka(?:sı)?:\s*(.+)/.exec(n.kk || '') || [])[1] || 'Konvoy aracı').trim();
}
// Bu telefonun (ana konvoyun) araç tipi: araç telefonunda kendi aracı; ana araçta bilgi notundaki ilk aracın (konvoy
// komutanının aracı) tipi, o boşsa tipi yazılı araçların hepsi aynı tipteyse o; bilinmiyorsa ''. İzleyen telefonda not
// güzergahla birlikte gelir (150), ana konvoyun simgesi de bu tipten çizilir.
function kendiTip() {
  try {
    if (aracRol() || (typeof AR !== 'undefined' && AR.w != null && store.get('it_arac')))
      return String((store.get('it_arac') || {}).tip || '').trim();
    const T = (Array.isArray(N().arac) ? N().arac : []).map(a => String((a && a.tip) || '').trim()),
      gec = t => t && t !== 'Diğer';
    if (gec(T[0])) return T[0];
    const S = [...new Set(T.filter(gec))];
    return S.length === 1 ? S[0] : '';
  } catch (_) {
    return '';
  }
}
// Ana konvoyun simgesi (konvoy durumu, Harekât Merkezi): araç tipi biliniyorsa onun simgesi, değilse konvoy simgesi
function anaAracIk() {
  const t = kendiTip();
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
// iletisi gitmez; araç listesi ve konvoy durumu da "rota dışında" demez
function sapmaOlculur() {
  try {
    return sapmaYolVar() && gecilen.has(0) && !nbBitti();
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
      // sonuç bildirimi ileti gittikten sonra (sohbetin "Mesaj gönderildi" bildirimi onun üstüne yazmasın)
      msjGonder(txt, '').then(ok => ok && toast('Rota dışı uyarısı gönderildi'));
    }
  } else if (r.off < esik * 0.6) {
    if (s_.dis) {
      s_.dis = false;
      msjGonder('✅ ' + plaka + ' saat ' + hm(now) + ' itibarıyla güzergaha geri döndü.', '').then(
        ok => ok && toast('Güzergaha dönüş bildirildi')
      );
      soyle('Güzergaha geri dönüldü');
    }
    s_.t0 = 0;
  }
}
