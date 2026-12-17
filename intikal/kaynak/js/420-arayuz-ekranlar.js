// ---- ekranlar ----
function plAc() {
  $('ovMenu').classList.remove('open');
  $('ovPlan').classList.add('open');
  PL.ak = null;
  plListe();
  plOku().then(() => {
    if (!PL.ak) plListe();
  });
}
function plListe() {
  const el = $('plIc');
  const tum = PL.L;
  el.innerHTML =
    '<div class="row" style="gap:8px;margin-bottom:10px"><button class="mbtn pri" id="plYeniB" style="background:#2f7d52">＋ Yeni plan</button><button class="mbtn sec" id="plBugunB">Bugünkü rotayı kaydet</button></div>' +
    (PTS && PTS.length > 1
      ? '<div class="plK aktif"><b>🟢 Aktif güzergah: ' +
        esc(PTS[0][2] || '') +
        ' → ' +
        esc(PTS[PTS.length - 1][2] || '') +
        '</b><span class="small">' +
        PTS.length +
        ' nokta · ' +
        (yon === 'G' ? 'Gidiş' : 'Dönüş') +
        ' · şu an kullanılan rota</span><div class="plD"><button id="plAkGor">Haritada göster</button><button id="plAkDz">Düzenle</button><button id="plAkTers">Ters çevir (dönüş)</button><button id="plAkKay">Plan olarak kaydet</button></div></div>'
      : '') +
    (tum.length
      ? tum
          .map(p => {
            const t = plToplam(p);
            return (
              '<div class="plK" data-id="' +
              esc(p.id) +
              '"><b>' +
              esc(p.ad) +
              '</b><span class="small">' +
              p.n.length +
              ' nokta · ' +
              p.a.length +
              ' araç · ' +
              t.top +
              ' personel' +
              (p.kim && p.kim.ad ? ' · ' + esc(p.kim.ad) : '') +
              ' · ' +
              new Date(p.t).toLocaleDateString('tr-TR') +
              '</span>' +
              '<div class="plD"><button data-x="ac">Düzenle</button><button data-x="ters">Ters çevir (dönüş)</button><button data-x="baslat" class="uy">⚡ Başlat</button><button data-x="uygula">Uygula</button><button data-x="sil" class="sl">Sil</button></div></div>'
            );
          })
          .join('')
      : '<p class="small">Henüz kayıtlı plan yok. "Bugünkü rotayı kaydet" ile bugünkü güzergahı ve araçları plan olarak saklayabilir, sonra ters çevirip dönüşte kullanabilirsiniz.</p>');
  if ($('plAkGor')) {
    $('plAkGor').onclick = () => {
      $('ovPlan').classList.remove('open');
      try {
        $('bFit').click();
      } catch (_) {}
    };
    $('plAkDz').onclick = () => {
      $('ovPlan').classList.remove('open');
      dzAc();
    };
    $('plAkTers').onclick = () => plDuzen(plTers(plBugunden()));
    $('plAkKay').onclick = () => plDuzen(plBugunden());
  }
  $('plYeniB').onclick = () => plDuzen(plYeni());
  $('plBugunB').onclick = () => plDuzen(plBugunden());
  el.querySelectorAll('.plK').forEach(d => {
    const p = PL.L.find(x => x.id === d.dataset.id);
    d.querySelectorAll('button').forEach(
      b =>
        (b.onclick = () => {
          const x = b.dataset.x;
          if (x === 'ac') plDuzen(JSON.parse(JSON.stringify(p)));
          else if (x === 'ters') plDuzen(plTers(p));
          else if (x === 'sil') plSil(p);
          else if (x === 'uygula') plUygula(p);
          else if (x === 'baslat') plBaslat(p);
        })
    );
  });
}
function plDuzen(p) {
  PL.ak = p;
  plCiz();
  plOnizle();
}
function plCiz() {
  const p = PL.ak,
    el = $('plIc'),
    t = plToplam(p);
  el.innerHTML =
    '<label class="small">Plan adı</label><input id="plAd" class="plIn" value="' +
    esc(p.ad) +
    '">' +
    '<label class="small" style="display:block;margin-top:8px">İntikalin konusu <span style="opacity:.7">(bilgi notunda OLAY; boş bırakılırsa güzergâhtan otomatik yazılır)</span></label><input id="plOlay" class="plIn" value="' +
    esc(p.olay || '') +
    '" placeholder="' +
    esc(p.n.length > 1 ? p.n[0].ad + ' – ' + p.n[p.n.length - 1].ad + ' İntikali' : 'ör. Atış Faaliyeti Kapsamında İntikal') +
    '">' +
    '<h3 class="plB">📍 Güzergah <span class="small" id="plKm"></span></h3>' +
    '<div class="row" style="gap:6px"><input id="plAra" class="plIn" placeholder="🔍 Durak ekle: il, ilçe, köy, mahalle, tesis…" autocomplete="off" enterkeyhint="search" style="flex:1"><button class="mbtn sec" id="plAraB" style="flex:0 0 auto;padding:0 14px">Ara</button></div><div id="plSonuc"></div>' +
    '<button class="mbtn sec" id="plHarita" style="width:100%;margin:8px 0">🗺 Haritaya dokunarak nokta ekle</button>' +
    '<div id="plNok">' +
    (p.n.length
      ? p.n
          .map(
            (x, i) =>
              '<div class="dzS" data-i="' +
              i +
              '"><b class="dzK">' +
              (i === 0 ? 'YÇN' : i === p.n.length - 1 ? 'YBN' : 'YKN-' + i) +
              '</b><input class="dzAd" value="' +
              esc(x.ad) +
              '"><button class="dzY" ' +
              (i === 0 ? 'disabled' : '') +
              '>▲</button><button class="dzA" ' +
              (i === p.n.length - 1 ? 'disabled' : '') +
              '>▼</button><button class="dzSil">✕</button></div>'
          )
          .join('')
      : '<p class="small">Henüz nokta yok. Başlangıçtan bitişe sırayla ekleyin.</p>') +
    '</div>' +
    '<h3 class="plB">🚛 Araçlar</h3><p class="small" style="margin:0 0 6px">Bilgi notundaki <b>Konvoy Komutanı</b> ve <b>Araç Komutanı</b> bölümleri bu listeden yazılır: ilk araç konvoy komutanı, sonraki her araç için bir araç komutanı. Boş bıraktığınız yer notta boşluk olarak çıkar; notun üstündeki <b>Doldur</b> ile sonradan da yazabilirsiniz.</p><div id="plAr">' +
    p.a
      .map(
        (a, i) =>
          '<div class="plA" data-i="' +
          i +
          '"><div class="plAb"><b>' +
          (i === 0 ? 'Konvoy Komutanı aracı' : 'Araç ' + (i + 1)) +
          '</b><button class="dzSil" data-sil="1">✕</button></div>' +
          '<div class="plG"><input data-f="plaka" placeholder="Plaka (ör. 06 ABC 123)" value="' +
          esc(a.plaka || '') +
          '"><select data-f="tip">' +
          TIPLER.map(x => '<option' + (x === (a.tip || 'Otobüs') ? ' selected' : '') + '>' + x + '</option>').join('') +
          '</select></div>' +
          '<input data-f="kom" class="plIn" placeholder="' +
          (i === 0 ? 'Konvoy komutanı (rütbe, ad SOYAD)' : 'Araç komutanı (rütbe, ad SOYAD)') +
          '" value="' +
          esc(a.kom || '') +
          '"><input data-f="tel" class="plIn" type="tel" placeholder="Telefon" value="' +
          esc(a.tel || '') +
          '">' +
          '<div class="plP"><label>Sb.<input data-f="sb" inputmode="numeric" value="' +
          esc(a.sb === 0 ? '0' : a.sb || '') +
          '"></label><label>Asb.<input data-f="asb" inputmode="numeric" value="' +
          esc(a.asb === 0 ? '0' : a.asb || '') +
          '"></label><label>Uzm.Çvş.<input data-f="uzm" inputmode="numeric" value="' +
          esc(a.uzm === 0 ? '0' : a.uzm || '') +
          '"></label><label>Söz.Er<input data-f="er" inputmode="numeric" value="' +
          esc(a.er === 0 ? '0' : a.er || '') +
          '"></label></div>' +
          '<p class="small" style="margin:2px 0 0">Bu araçta: ' +
          (plSay(a).sb + plSay(a).asb + plSay(a).uzm + plSay(a).er) +
          ' personel' +
          (a._not ? ' · ' + esc(a._not) : '') +
          '</p></div>'
      )
      .join('') +
    '</div>' +
    '<button class="mbtn sec" id="plAracEkle" style="width:100%;margin:8px 0">＋ Otobüs / araç ekle</button>' +
    '<div class="plTop"><b>Konvoy Beyanı</b><br>Sb. ' +
    t.sb +
    ' · Asb. ' +
    t.asb +
    ' · Uzm. Çvş. ' +
    t.uzm +
    ' · Söz. Er ' +
    t.er +
    ' · <b>Toplam: ' +
    t.top +
    '</b></div>' +
    '<div class="row" style="gap:8px;margin-top:12px"><button class="mbtn pri" id="plKaydetB" style="background:#2f7d52">Kaydet</button><button class="mbtn sec" id="plGeriB">Listeye dön</button></div>';
  $('plAd').oninput = e => (p.ad = e.target.value);
  $('plOlay').oninput = e => (p.olay = e.target.value);
  PL.araF = yerAra($('plAra'), $('plSonuc'), (ll, ad) => plNoktaEkle(ll, ad));
  $('plAraB').onclick = () => PL.araF();
  $('plHarita').onclick = plHaritaMod;
  $('plNok')
    .querySelectorAll('.dzS')
    .forEach(d => {
      const i = +d.dataset.i;
      d.querySelector('.dzAd').oninput = e => (p.n[i].ad = e.target.value);
      d.querySelector('.dzY').onclick = () => {
        if (i > 0) {
          [p.n[i - 1], p.n[i]] = [p.n[i], p.n[i - 1]];
          plCiz();
          plOnizle();
        }
      };
      d.querySelector('.dzA').onclick = () => {
        if (i < p.n.length - 1) {
          [p.n[i + 1], p.n[i]] = [p.n[i], p.n[i + 1]];
          plCiz();
          plOnizle();
        }
      };
      d.querySelector('.dzSil').onclick = () => {
        p.n.splice(i, 1);
        plCiz();
        plOnizle();
      };
    });
  $('plAr')
    .querySelectorAll('.plA')
    .forEach(d => {
      const i = +d.dataset.i,
        a = p.a[i];
      d.querySelectorAll('[data-f]').forEach(inp => {
        const f = inp.dataset.f;
        inp.oninput = inp.onchange = () => {
          let v = inp.value;
          if (['sb', 'asb', 'uzm', 'er'].includes(f)) v = v.replace(/\D/g, '').slice(0, 4);
          a[f] = v;
          delete a._not;
          if (['sb', 'asb', 'uzm', 'er'].includes(f)) {
            const t2 = plToplam(p);
            d.querySelector('p.small').textContent =
              'Bu araçta: ' + (plSay(a).sb + plSay(a).asb + plSay(a).uzm + plSay(a).er) + ' personel';
            el.querySelector('.plTop').innerHTML =
              '<b>Konvoy Beyanı</b><br>Sb. ' +
              t2.sb +
              ' · Asb. ' +
              t2.asb +
              ' · Uzm. Çvş. ' +
              t2.uzm +
              ' · Söz. Er ' +
              t2.er +
              ' · <b>Toplam: ' +
              t2.top +
              '</b>';
          }
        };
      });
      d.querySelector('[data-sil]').onclick = () => {
        if (confirm('Bu araç silinsin mi?')) {
          p.a.splice(i, 1);
          plCiz();
        }
      };
    });
  $('plAracEkle').onclick = () => {
    p.a.push({ plaka: '', tip: 'Otobüs', kom: '', tel: '', sb: '', asb: '', uzm: '', er: '' });
    plCiz();
    setTimeout(() => {
      const x = $('plAr').lastElementChild;
      if (x) {
        x.scrollIntoView({ block: 'center' });
        x.querySelector('input').focus();
      }
    }, 50);
  };
  $('plKaydetB').onclick = async () => {
    if (!kimSor(false)) {
      toast('Kaydetmek için hesabınızla giriş yapın');
      return;
    }
    if (p.n.length < 2) {
      toast('En az başlangıç ve bitiş noktası gerekli');
      return;
    }
    p.ad = String(p.ad || '').trim() || p.n[0].ad + ' → ' + p.n[p.n.length - 1].ad;
    if ($('plAd')) $('plAd').value = p.ad;
    $('plKaydetB').disabled = true;
    const ok = await plKaydet(p);
    $('plKaydetB').disabled = false;
    toast(ok ? 'Plan kaydedildi · tüm hesaplar görebilir' : 'Kaydedilemedi, bağlantıyı kontrol edin');
  };
  $('plGeriB').onclick = () => {
    PL.ak = null;
    plTemizle();
    plListe();
  };
}
async function plAra() {
  if (PL.araF) return PL.araF();
  const q = $('plAra').value.trim();
  if (q.length < 2) return;
  $('plSonuc').innerHTML = '<p class="small">Aranıyor…</p>';
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=tr&accept-language=tr&q=' + encodeURIComponent(q)
    );
    const L_ = await r.json();
    if (!L_.length) {
      $('plSonuc').innerHTML = '<p class="small">Sonuç yok</p>';
      return;
    }
    $('plSonuc').innerHTML = L_.map(
      (x, j) => '<button class="dzR" data-j="' + j + '">' + esc(x.display_name.split(',').slice(0, 3).join(',')) + '</button>'
    ).join('');
    $('plSonuc')
      .querySelectorAll('.dzR')
      .forEach(
        b =>
          (b.onclick = () => {
            const x = L_[+b.dataset.j];
            plNoktaEkle([+x.lat, +x.lon], x.display_name.split(',')[0]);
            $('plAra').value = '';
          })
      );
  } catch (e) {
    $('plSonuc').innerHTML = '<p class="small">Arama yapılamadı (bağlantı?)</p>';
  }
}
function plNoktaEkle(ll, ad) {
  const p = PL.ak;
  if (!p) return;
  p.n.push({ ad: ad || 'Yeni nokta', ll: [+ll[0].toFixed(5), +ll[1].toFixed(5)] });
  if (!PL.ekle) plCiz();
  plOnizle();
  toast((ad || 'Nokta') + ' eklendi (' + (p.n.length === 1 ? 'YÇN' : 'nokta ' + p.n.length) + ')');
}
// haritaya dokunarak ekleme modu
function plHaritaMod() {
  PL.ekle = true;
  $('ovPlan').classList.remove('open');
  $('plBant').hidden = false;
  $('plBantT').textContent = 'Haritaya dokunun: dokunduğunuz yer sıradaki nokta olur (' + PL.ak.n.length + ' nokta)';
  try {
    map.setView(map.getCenter(), Math.max(map.getZoom(), 7));
  } catch (_) {}
}
function plHaritaBitir() {
  PL.ekle = false;
  $('plBant').hidden = true;
  $('ovPlan').classList.add('open');
  plCiz();
  plOnizle();
}
map.on('click', async e => {
  if (!PL.ekle || !PL.ak) return;
  const ll = [e.latlng.lat, e.latlng.lng];
  let ad = 'Nokta ' + (PL.ak.n.length + 1);
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/reverse?format=json&zoom=12&accept-language=tr&lat=' + ll[0] + '&lon=' + ll[1]
    );
    const j = await r.json(),
      a = j.address || {};
    ad = (a.town || a.city || a.county || a.village || ad).replace(/ (İlçesi|Merkez)$/, '');
  } catch (_) {}
  plNoktaEkle(ll, ad);
  $('plBantT').textContent = 'Eklendi: ' + ad + ' · toplam ' + PL.ak.n.length + ' nokta. Devam edin ya da Bitir.';
});
// önizleme: noktalar ve gerçek yollara oturan güzergah
function plTemizle() {
  try {
    if (PL.ly) {
      map.removeLayer(PL.ly);
      PL.ly = null;
    }
  } catch (_) {}
}
async function plOnizle() {
  const p = PL.ak;
  plTemizle();
  if (!p || !p.n.length) return;
  try {
    PL.ly = L.layerGroup().addTo(map);
    p.n.forEach((x, i) =>
      L.circleMarker(x.ll, {
        radius: 7,
        color: '#fff',
        weight: 2,
        fillColor: i === 0 ? '#2f7d52' : i === p.n.length - 1 ? '#e0453a' : '#a46bff',
        fillOpacity: 1
      })
        .bindTooltip((i === 0 ? 'YÇN ' : i === p.n.length - 1 ? 'YBN ' : 'YKN-' + i + ' ') + x.ad, {
          permanent: true,
          direction: 'top',
          className: 'plEt'
        })
        .addTo(PL.ly)
    );
    if (p.n.length < 2) return;
    const ks = p.n.map(x => x.ll[1].toFixed(5) + ',' + x.ll[0].toFixed(5)).join(';');
    const id = ks;
    PL.osrm = id;
    const r = await fetch('https://router.project-osrm.org/route/v1/driving/' + ks + '?overview=simplified&geometries=geojson');
    const j = await r.json();
    if (PL.osrm !== id || !PL.ly) return;
    const rt = j.routes && j.routes[0];
    if (!rt) return;
    L.polyline(
      rt.geometry.coordinates.map(c => [c[1], c[0]]),
      { color: '#a46bff', weight: 4, opacity: 0.9, dashArray: '8 6' }
    ).addTo(PL.ly);
    const km = Math.round(rt.distance / 1000),
      sa = (rt.duration * 1.1) / 3600;
    const t = '· ~' + km + ' km · ~' + Math.floor(sa) + ' sa ' + Math.round((sa % 1) * 60) + ' dk';
    if ($('plKm')) $('plKm').textContent = t;
    p.km = km;
    if (PL.ekle) $('plBantT').textContent = $('plBantT').textContent.split(' · ~')[0] + ' ' + t;
  } catch (_) {}
}
// planı uygula: güzergah + araç bilgileri; ilerleme sıfırlanır
async function plUygula(p, sessiz) {
  if (watchId != null) {
    toast('Önce süren intikali durdurun (İntikali Bitir)');
    return;
  }
  if (p.n.length < 2) {
    toast('Planda en az iki nokta olmalı');
    return;
  }
  if (
    !sessiz &&
    !confirm(
      '"' +
        p.ad +
        '" uygulansın mı?\n\nGüzergah ' +
        p.n.length +
        ' noktaya, araç ve personel bilgileri bu plana göre değişir; Gidiş ve Dönüş ilerlemesi sıfırlanır.\n\nBugünkü intikalin raporunu önce ••• → İntikal raporu ile kaydedin.'
    )
  )
    return;
  store.del('it_arsiv');
  setTimeout(() => {
    try {
      arsivUygula();
    } catch (_) {}
  }, 500);
  const P = p.n.map(x => ['YKN', 'YKN', x.ad, '', x.ll[0], x.ll[1], 0]);
  dzKodla(P);
  const t = plToplam(p);
  /* bilgi notu bu intikal için baştan kurulur: yalnız plana yazılanlar gelir, yazılmayan yer boş kalır; önceki intikalden (olay yeri dışında) hiçbir bilgi taşınmaz */
  const n = { y: (CFG.n && CFG.n.y) || '' };
  {
    const A = (p.a || []).map(a => ({
        plaka: nbS(a.plaka).toLocaleUpperCase('tr'),
        tip: nbS(a.tip) || (p.hz ? '' : 'Otobüs'),
        kom: nbS(a.kom),
        tel: nbS(a.tel)
      })),
      say = (p.a || []).some(a => ['sb', 'asb', 'uzm', 'er'].some(k => nbS(a[k]) !== ''));
    nbYeniYaz(
      n,
      {
        konu: p.olay,
        arac: A,
        per: p.hz
          ? { sb: '', asb: '', uzm: '', er: '', top: t.top ? String(t.top) : '' }
          : say
            ? { sb: String(t.sb), asb: String(t.asb), uzm: String(t.uzm), er: String(t.er), top: '' }
            : nbBosVeri().per
      },
      null,
      P
    );
  }
  CFG.n = n;
  CFG.p = P;
  CFG.po = {};
  CFG.i = {};
  CFG.pv = Date.now();
  n.iid = n.nv = CFG.pv;
  store.set('it_cfg', CFG);
  store.set('it_yon', 'G');
  NB.kirli = false;
  store.del('it_nbKirli');
  ['G', 'D'].forEach(y => {
    store.set('it_s_' + y, null);
    store.set('it_iz_' + y, []);
    store.set('it_tn2_' + y, 0);
  });
  try {
    const k = await pushKimlik();
    const veri = await sifrele({ pv: CFG.pv, pts: P, n });
    await fetch(SB + '/functions/v1/konum', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SBK, Authorization: 'Bearer ' + SBK },
      body: JSON.stringify({ kanal: k.kanal, jeton: k.jeton, veri, ek: GZ_EK })
    });
  } catch (_) {}
  toast(sessiz ? 'Konvoy hazırlanıyor…' : 'Plan uygulandı, uygulama yenileniyor…');
  setTimeout(() => location.reload(), 900);
}
