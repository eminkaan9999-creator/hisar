// ===== Askerî araç tipleri: aramalı tip seçici, harita ve liste simgeleri, araç ayrıntısı penceresi =====
// Araç sınıfları (tip listesindeki gruplar)
const ARAC_SINIF = {
  tank: 'Tank',
  zpt: 'Paletli zırhlı (ZPT/ZMA)',
  ttza: 'Tekerlekli zırhlı (MRAP/TTZA)',
  topcu: 'Topçu / roket',
  kamyon: 'Askeri kamyon',
  unimog: 'Unimog / hafif taktik kamyon',
  tanker: 'Tanker',
  cekici: 'Çekici / tank taşıyıcı',
  kurtarici: 'Kurtarıcı',
  hafif: 'Hafif taktik / arazi aracı',
  ambulans: 'Ambulans',
  otobus: 'Otobüs / midibüs / minibüs',
  panelvan: 'Transit / panelvan',
  kamyonet: 'Kamyonet',
  binek: 'Binek / pikap',
  is: 'İş makinesi'
};
// Araç tipleri: [sınıf, tip adı] (araç penceresindeki ve görev başvurusundaki aramalı liste)
const ARAC_TIPLER = [
  ['tank', 'Altay'],
  ['tank', 'Leopard 2A4'],
  ['tank', 'Leopard 2A4T1'],
  ['tank', 'Leopard 1A3'],
  ['tank', 'Leopard 1T'],
  ['tank', 'M60T (Sabra)'],
  ['tank', 'M60TM'],
  ['tank', 'M60A3 TTS'],
  ['tank', 'M60A1 RISE'],
  ['tank', 'M48A5T2'],
  ['tank', 'M48A5T1'],
  ['zpt', 'ACV-15 ZMA (AIFV)'],
  ['zpt', 'ACV-15 ZPT (AAPC)'],
  ['zpt', 'ACV-15 Tanksavar (ATV)'],
  ['zpt', 'ACV-15 Havan Taşıyıcı'],
  ['zpt', 'ACV-15 Komuta'],
  ['zpt', 'ACV-15 Kurtarıcı'],
  ['zpt', 'ACV-30'],
  ['zpt', 'M113A1 ZPT'],
  ['zpt', 'M113A2 ZPT'],
  ['zpt', 'M113 Havan Taşıyıcı'],
  ['zpt', 'M577 Komuta'],
  ['zpt', 'Kaplan MT'],
  ['zpt', 'Tulpar'],
  ['zpt', 'Kunduz (mühendis)'],
  ['ttza', 'Kirpi'],
  ['ttza', 'Kirpi II'],
  ['ttza', 'Kirpi 6x6'],
  ['ttza', 'Vuran'],
  ['ttza', 'Amazon'],
  ['ttza', 'Ejder Yalçın'],
  ['ttza', 'Ejder Kunter'],
  ['ttza', 'Cobra'],
  ['ttza', 'Cobra II'],
  ['ttza', 'Akrep'],
  ['ttza', 'Akrep II'],
  ['ttza', 'Arma 6x6'],
  ['ttza', 'Arma 8x8'],
  ['ttza', 'Pars 4x4'],
  ['ttza', 'Pars 6x6'],
  ['ttza', 'Pars 8x8'],
  ['ttza', 'Pars STA'],
  ['ttza', 'Yörük'],
  ['ttza', 'Hızır'],
  ['ttza', 'Kaya MRAP'],
  ['ttza', 'Zırhlı akaryakıt tankeri'],
  ['topcu', 'T-155 Fırtına'],
  ['topcu', 'T-155 Fırtına II'],
  ['topcu', 'T-155 Panter (çekili)'],
  ['topcu', 'M110A2'],
  ['topcu', 'M44T'],
  ['topcu', 'M52T'],
  ['topcu', 'Boran 105 mm'],
  ['topcu', 'T-122 Sakarya'],
  ['topcu', 'T-300 Kasırga'],
  ['topcu', 'TRG-300 Tiger'],
  ['topcu', 'Korkut'],
  ['topcu', 'Hisar-A'],
  ['topcu', 'Atılgan'],
  ['topcu', 'Zıpkın'],
  ['kamyon', 'BMC 2,5 ton 4x4'],
  ['kamyon', 'BMC 5 ton 6x6'],
  ['kamyon', 'BMC 10 ton'],
  ['kamyon', 'BMC Tuğra'],
  ['kamyon', 'BMC Fatih'],
  ['kamyon', 'MAN HX'],
  ['kamyon', 'MAN TGS'],
  ['kamyon', 'Mercedes-Benz Actros (taktik)'],
  ['kamyon', 'Mercedes-Benz Axor (taktik)'],
  ['kamyon', 'Mercedes-Benz Zetros'],
  ['kamyon', 'Ford Cargo (askeri)'],
  ['kamyon', 'Isuzu NPR (askeri)'],
  ['kamyon', 'Mühimmat / kargo kamyonu'],
  ['kamyon', 'Topçeker'],
  ['kamyon', 'Personel taşıyıcı kamyon'],
  ['kamyon', 'Telsiz / muhabere aracı'],
  ['kamyon', 'Mutfak / sahra aracı'],
  ['unimog', 'Mercedes-Benz Unimog U1300L'],
  ['unimog', 'Unimog U4000'],
  ['unimog', 'Unimog U5000'],
  ['unimog', 'Unimog U5023'],
  ['unimog', 'Unimog (yeni nesil)'],
  ['tanker', 'Akaryakıt tankeri'],
  ['tanker', 'Su tankeri'],
  ['tanker', 'Arazöz'],
  ['cekici', 'Tank taşıyıcı (çekici + lowbed)'],
  ['cekici', 'BMC tank taşıyıcı'],
  ['cekici', 'Çekici'],
  ['cekici', 'Römork / dorse'],
  ['kurtarici', 'M88A2 Hercules kurtarıcı'],
  ['kurtarici', 'Leopard kurtarıcı (BPz2)'],
  ['kurtarici', 'Tekerlekli kurtarıcı'],
  ['kurtarici', 'Köprü tankı (AVLB)'],
  ['kurtarici', 'Samur (yüzücü köprü)'],
  ['hafif', 'Land Rover Defender 110'],
  ['hafif', 'Land Rover Defender 130'],
  ['hafif', 'Mercedes-Benz G (Wolf)'],
  ['hafif', 'Toyota Land Cruiser'],
  ['hafif', 'BMC 4x4 hafif taktik'],
  ['hafif', 'Askeri cip'],
  ['ambulans', 'Askeri ambulans'],
  ['ambulans', 'Zırhlı ambulans'],
  ['ambulans', 'Kirpi ambulans'],
  ['otobus', 'Otobüs'],
  ['otobus', 'Midibüs'],
  ['otobus', 'Minibüs'],
  ['otobus', 'Askeri otobüs'],
  ['otobus', 'Ford Transit (minibüs)'],
  ['otobus', 'Mercedes-Benz Sprinter (minibüs)'],
  ['otobus', 'Iveco Daily (minibüs)'],
  ['panelvan', 'Transit'],
  ['panelvan', 'Ford Transit (panelvan)'],
  ['panelvan', 'Ford Transit Custom'],
  ['panelvan', 'Mercedes-Benz Sprinter (panelvan)'],
  ['panelvan', 'Fiat Ducato'],
  ['panelvan', 'Renault Master'],
  ['panelvan', 'Volkswagen Transporter'],
  ['panelvan', 'Panelvan'],
  ['kamyonet', 'Kamyonet'],
  ['kamyonet', 'Ford Transit (kamyonet)'],
  ['kamyonet', 'Isuzu NPR / NLR (kamyonet)'],
  ['kamyonet', 'Mitsubishi Canter'],
  ['kamyonet', 'Iveco Daily (kamyonet)'],
  ['kamyonet', 'Hyundai H-100 (kamyonet)'],
  ['binek', 'Ford Ranger'],
  ['binek', 'Isuzu D-Max'],
  ['binek', 'Mitsubishi L200'],
  ['binek', 'Toyota Hilux'],
  ['binek', 'Pikap'],
  ['binek', 'Binek'],
  ['binek', 'Hafif ticari (Doblo vb.)'],
  ['is', 'Kepçe / ekskavatör'],
  ['is', 'Beko loder'],
  ['is', 'Greyder'],
  ['is', 'Dozer'],
  ['is', 'Forklift'],
  ['is', 'Vinç'],
  ['is', 'İş makinesi (diğer)']
];
// Tip adından sınıf: listede varsa onun sınıfı, yoksa addaki ipucu (personel, otobüs, kamyon, binek); bilinmeyen tip `yok`
// sayılır (verilmezse otobüs: hız sınırı sınıfı 640 benimSinif bunu kullanır). Simgeler aracGorSinif ile seçilir.
function aracSinif(tip, yok = 'otobus') {
  tip = String(tip || '');
  if (!TIP_SINIF.has(tip)) TIP_SINIF.set(tip, tipSinifi(tip));
  return TIP_SINIF.get(tip) || yok;
}
const TIP_SINIF = new Map(); // her konumda birkaç kez sorulur: bulunan sınıf saklanır
function tipSinifi(tip) {
  const t = tip.toLocaleLowerCase('tr');
  const x = ARAC_TIPLER.find(a => a[1].toLocaleLowerCase('tr') === t);
  if (x) return x[0];
  if (/zırhlı personel/.test(t)) return 'zpt';
  if (/personel|yaya|kişi|kisi/.test(t)) return 'kisi';
  if (/otob|midib|minib/.test(t)) return 'otobus';
  if (/transit|panelvan/.test(t)) return 'panelvan';
  if (/kamyonet/.test(t)) return 'kamyonet';
  if (/ambulans/.test(t)) return 'ambulans';
  if (/arazi/.test(t)) return 'hafif';
  if (/kamyon|askeri/.test(t)) return 'kamyon';
  if (/binek|pikap/.test(t)) return 'binek';
  return '';
}
// Listede olmayan, elle yazılmış tip adından görünüş sınıfı (yalnız simge için; hız sınırı sınıfını değiştirmez). İlk uyan geçerlidir
const TIP_IPUCU = [
  [/çekici|lowbed|dorse|tır|taşıyıcı/, 'cekici'],
  [/tanker|arazöz/, 'tanker'],
  [/kurtarıcı/, 'kurtarici'],
  [/kirpi|k[ou]bra|ejder|vuran|amazon|hızır|zırhlı/, 'ttza'],
  [/zma|zpt|acv|m-?113/, 'zpt'],
  [/tank|leopard|altay|m-?60|m-?48|sabra/, 'tank'],
  [/land|defender|cip|jeep|jip|4x4/, 'hafif'],
  [/unimog/, 'unimog'],
  [/sprinter|ducato|master|transporter|crafter|boxer|jumper|vivaro|trafic|custom/, 'panelvan'],
  [/npr|nlr|canter|h-?100|daily/, 'kamyonet'],
  [/ranger|d-?max|l200|hilux|navara|amarok/, 'pikap'],
  [/doblo|caddy|kangoo|berlingo|partner|combo|courier|connect/, 'panelvan'],
  [/fatih|cargo|bmc|iveco/, 'kamyon'],
  [/otomobil|araba|egea|clio|megane|corolla|passat|taksi|suv/, 'binek']
];
// Görünüş sınıfı (simge ve siluet): aracSinif'tan farkı, bilinmeyen tip '' döner (genel araç çizilir, otobüs değil) ve
// binek sınıfı pikap (Ranger, Hilux…) ile hafif ticariye (Doblo…) ayrılır. s: sınıf biliniyorsa (tip listesi) o
function aracGorSinif(tip, s) {
  if (s == null) s = aracSinif(tip, '');
  const t = String(tip || '').toLocaleLowerCase('tr');
  if (s === 'binek') {
    if (/pikap|ranger|d-?max|l200|hilux|navara|amarok/.test(t)) return 'pikap';
    if (/doblo|ticari|caddy|kangoo|berlingo|partner|combo|courier/.test(t)) return 'panelvan';
  }
  if (!s) for (const [re, c] of TIP_IPUCU) if (re.test(t)) return c;
  return s;
}
// Siluet renkleri (aracSVG çizimlerinde)
const S_RENK = '#5f6f3a',
  S_KOYU = '#2f3a1c';
// Sınıfın renkli yandan görünüş silueti (SVG metni); w: genişlik (px)
function aracSVG(s, w) {
  w = w || 46;
  const g = i => '<svg viewBox="0 0 64 34" width="' + w + '" height="' + Math.round((w * 34) / 64) + '" aria-hidden="true">' + i + '</svg>';
  const ol = 'stroke="' + S_KOYU + '" stroke-width="1.6" stroke-linejoin="round"';
  const tek = (x, r) => '<circle cx="' + x + '" cy="27" r="' + (r || 5) + '" fill="#222" stroke="#999" stroke-width="1"/>';
  if (s === 'kisi')
    return (
      '<svg viewBox="0 0 34 34" width="' +
      Math.round(w * 0.62) +
      '" height="' +
      Math.round(w * 0.62) +
      '" aria-hidden="true"><circle cx="17" cy="17" r="16" fill="#1d7bf0" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="11.5" r="3.6" fill="#fff"/><path d="M10.5 26c.6-5 3.2-8 6.5-8s5.9 3 6.5 8z" fill="#fff"/></svg>'
    );
  switch (s) {
    case 'tank':
      return g(
        '<rect x="4" y="20" width="50" height="10" rx="5" fill="#333" ' +
          ol +
          '/>' +
          [10, 19, 28, 37, 46].map(x => '<circle cx="' + x + '" cy="25" r="3.2" fill="#666"/>').join('') +
          '<path d="M6 20 L10 14 L52 14 L56 20 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><path d="M20 14 L23 8 L40 8 L43 14 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="40" y="9.5" width="22" height="2.6" rx="1" fill="' +
          S_KOYU +
          '"/>'
      );
    case 'zpt':
      return g(
        '<rect x="4" y="21" width="54" height="9" rx="4.5" fill="#333" ' +
          ol +
          '/>' +
          [11, 21, 31, 41, 51].map(x => '<circle cx="' + x + '" cy="25.5" r="3" fill="#666"/>').join('') +
          '<path d="M6 21 L8 10 L46 10 L58 18 L58 21 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="22" y="6" width="9" height="4" fill="' +
          S_KOYU +
          '"/><rect x="29" y="7" width="12" height="1.8" fill="' +
          S_KOYU +
          '"/>'
      );
    case 'ttza':
      return g(
        '<path d="M4 24 L4 12 L12 6 L40 6 L46 11 L58 12 L60 24 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="14" y="9" width="8" height="5" fill="#2b3644"/><rect x="25" y="9" width="8" height="5" fill="#2b3644"/><path d="M44 11 L48 7 L52 11 Z" fill="#2b3644"/><rect x="18" y="2.5" width="10" height="3.5" fill="' +
          S_KOYU +
          '"/>' +
          tek(14, 5.5) +
          tek(48, 5.5)
      );
    case 'topcu':
      return g(
        '<rect x="4" y="20" width="50" height="10" rx="5" fill="#333" ' +
          ol +
          '/>' +
          [10, 19, 28, 37, 46].map(x => '<circle cx="' + x + '" cy="25" r="3.2" fill="#666"/>').join('') +
          '<rect x="8" y="10" width="34" height="10" rx="1.5" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="36" y="11" width="26" height="3.4" rx="1" transform="rotate(-14 36 12)" fill="' +
          S_KOYU +
          '"/>'
      );
    case 'kamyon':
    case 'topceker':
      return g(
        '<rect x="2" y="7" width="38" height="16" rx="2" fill="#6b7a45" ' +
          ol +
          '/><path d="M2 7 Q21 1 40 7" fill="none" stroke="' +
          S_KOYU +
          '" stroke-width="1.4"/><path d="M42 23 L42 9 L54 9 L60 16 L60 23 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="46" y="11" width="7" height="5" fill="#2b3644"/>' +
          tek(12) +
          tek(24) +
          tek(51)
      );
    case 'unimog':
      return g(
        '<rect x="6" y="9" width="28" height="13" rx="2" fill="#6b7a45" ' +
          ol +
          '/><path d="M36 22 L36 8 L48 8 L56 15 L58 22 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="40" y="10" width="7" height="5" fill="#2b3644"/>' +
          tek(16, 6) +
          tek(48, 6)
      );
    case 'tanker':
      return g(
        '<rect x="2" y="8" width="38" height="14" rx="7" fill="#7d8790" ' +
          ol +
          '/><rect x="8" y="13" width="26" height="3" fill="#c33"/><path d="M42 23 L42 9 L54 9 L60 16 L60 23 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="46" y="11" width="7" height="5" fill="#2b3644"/>' +
          tek(12) +
          tek(24) +
          tek(51)
      );
    case 'cekici':
      return g(
        '<rect x="0" y="19" width="40" height="4" fill="#555" ' +
          ol +
          '/><path d="M40 23 L40 8 L54 8 L60 15 L60 23 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="44" y="10" width="7" height="5" fill="#2b3644"/>' +
          tek(8, 4) +
          tek(16, 4) +
          tek(30, 4) +
          tek(51)
      );
    case 'kurtarici':
      return g(
        '<path d="M4 24 L4 12 L40 12 L40 24 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><path d="M10 12 L26 2" stroke="' +
          S_KOYU +
          '" stroke-width="3"/><path d="M26 2 L26 10" stroke="#888" stroke-width="1.2"/><path d="M42 24 L42 10 L54 10 L60 17 L60 24 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/>' +
          tek(14) +
          tek(30) +
          tek(51)
      );
    case 'hafif':
      return g(
        '<path d="M6 23 L6 12 L18 12 L22 6 L42 6 L46 12 L58 13 L58 23 Z" fill="' +
          S_RENK +
          '" ' +
          ol +
          '/><rect x="24" y="8" width="7" height="4" fill="#2b3644"/><rect x="33" y="8" width="7" height="4" fill="#2b3644"/>' +
          tek(16, 5.5) +
          tek(48, 5.5)
      );
    case 'ambulans':
      return g(
        '<path d="M4 23 L4 7 L42 7 L42 23 Z" fill="#eee" ' +
          ol +
          '/><path d="M42 23 L42 11 L52 11 L59 17 L59 23 Z" fill="#eee" ' +
          ol +
          '/><rect x="18" y="10" width="4" height="11" fill="#d22"/><rect x="14" y="13.5" width="12" height="4" fill="#d22"/>' +
          tek(14) +
          tek(50)
      );
    case 'panelvan':
      return g(
        '<path d="M4 23 L4 9 Q4 6 7 6 L44 6 L52 10 L59 16 L59 23 Z" fill="#e8ebee" ' +
          ol +
          '/><path d="M45 8.5 L51 11.5 L56 16 L45 16 Z" fill="#2b3644"/>' +
          tek(14, 5) +
          tek(48, 5)
      );
    case 'kamyonet':
      return g(
        '<rect x="3" y="7" width="38" height="16" fill="#cfd5db" ' +
          ol +
          '/><path d="M41 23 L41 9 L51 9 L58 16 L58 23 Z" fill="#e8ebee" ' +
          ol +
          '/><path d="M43 11 L50 11 L55 16 L43 16 Z" fill="#2b3644"/>' +
          tek(13, 5) +
          tek(49, 5)
      );
    case 'pikap':
      return g(
        '<path d="M3 23 L3 13 L30 13 L30 23 Z" fill="#9aa4ae" ' +
          ol +
          '/><path d="M30 23 L30 7 L41 7 L47 13 L59 14 L60 23 Z" fill="#9aa4ae" ' +
          ol +
          '/><path d="M33 9 L40 9 L44 13 L33 13 Z" fill="#2b3644"/>' +
          tek(14, 5) +
          tek(49, 5)
      );
    case 'binek':
      return g(
        '<path d="M4 23 L6 16 L16 15 L22 9 L40 9 L48 15 L58 16 L60 23 Z" fill="#9aa4ae" ' +
          ol +
          '/><rect x="24" y="11" width="7" height="4" fill="#2b3644"/><rect x="33" y="11" width="7" height="4" fill="#2b3644"/>' +
          tek(16, 5) +
          tek(48, 5)
      );
    case 'is':
      return g(
        '<rect x="14" y="12" width="26" height="11" fill="#e0a526" ' +
          ol +
          '/><rect x="20" y="5" width="12" height="8" fill="#e0a526" ' +
          ol +
          '/><path d="M40 16 L54 8 L60 18 L54 22" fill="none" stroke="#b5841c" stroke-width="3"/>' +
          tek(20, 5) +
          tek(36, 5)
      );
    case 'otobus':
      return g(
        '<rect x="2" y="6" width="58" height="18" rx="4" fill="#f2f2f2" ' +
          ol +
          '/>' +
          [8, 18, 28, 38].map(x => '<rect x="' + x + '" y="9" width="8" height="6" rx="1" fill="#2b3644"/>').join('') +
          '<rect x="50" y="9" width="8" height="9" rx="1" fill="#2b3644"/>' +
          tek(14) +
          tek(48)
      );
    default:
      // tipi bilinmeyen araç: genel araç (kamyon) silueti
      return aracSVG('kamyon', w);
  }
}
// Araç sınıfından (aracGorSinif) arayüz simgesi (haritadaki işaret, listeler); bilinmeyen sınıf genel araç (kamyon) simgesi
// alır. Otobüs simgesi yalnız otobüs, midibüs ve minibüse verilir.
function aracIk(sinif) {
  return (
    {
      tank: 'tank',
      zpt: 'tank',
      topcu: 'tank',
      ttza: 'kamyon',
      kamyon: 'kamyon',
      topceker: 'kamyon',
      unimog: 'kamyon',
      tanker: 'kamyon',
      cekici: 'kamyon',
      kurtarici: 'kamyon',
      hafif: 'arazi',
      binek: 'araba',
      pikap: 'pikap',
      ambulans: 'ambulans',
      otobus: 'otobus',
      panelvan: 'panelvan',
      kamyonet: 'kamyonet',
      is: 'insaat',
      kisi: 'yaya'
    }[sinif] || 'kamyon'
  );
}
/* Aracın resminin adı (v281; 622): üstten görünüş (html/006 #u-…, burun yukarı; v248) haritada gidiş yönüne dönen işarettir ve paylaşılan
   görselde çizilir, çapraz görünüş listelerdedir. Tip yazılmamış ya da bilinmiyorsa '' döner: işaret eski ok/simge kalır */
const ARAC_UST = {
    panelvan: 'panelvan',
    otobus: 'otobus',
    kamyon: 'kamyon',
    topceker: 'kamyon',
    unimog: 'unimog',
    tanker: 'tanker',
    cekici: 'cekici',
    kurtarici: 'kurtarici',
    kamyonet: 'kamyonet',
    pikap: 'pikap',
    hafif: 'arazi',
    binek: 'araba',
    ambulans: 'ambulans',
    tank: 'tank',
    zpt: 'zpt',
    topcu: 'topcu',
    ttza: 'zirhli'
  },
  // sınıfının resmi uymayan tipler: minibüs, kamyonun çektiği ya da taşıdığı top, paletli hava savunma ve kurtarıcı
  ARAC_UST_TIP = [
    [/minib/, 'minibus'],
    [/çekili|boran|sakarya|kasırga|tiger/, 'kamyon'],
    [/korkut|hisar-|atılgan|m-?88|bpz|avlb/, 'zpt'],
    [/zıpkın/, 'arazi'],
    [/tankeri/, 'tanker']
  ];
function aracResAd(sinif, tip) {
  if (/^(otobus|topcu|kurtarici|ttza)$/.test(sinif)) {
    const t = String(tip || '').toLocaleLowerCase('tr'),
      x = ARAC_UST_TIP.find(a => a[0].test(t));
    if (x) return x[1];
  }
  return ARAC_UST[sinif] || '';
}
function aracUst(tip) {
  try {
    let ad = ARES.ad.get(tip);
    if (ad === undefined) ARES.ad.set(tip, (ad = aracResAd(aracGorSinif(tip), tip)));
    if (ad) aracResimAl(ad); // resmi gerekince iner
    return ad;
  } catch (_) {
    return ''; // açılışta tip listesi henüz kurulmadı
  }
}
// Üstten görünüşün SVG'si; ek: ek sınıf
const aracUstSvg = (u, ek) =>
  '<svg class="arac-ust' + (ek ? ' ' + ek : '') + '" viewBox="0 0 40 72" aria-hidden="true"><use href="#u-' + u + '"/></svg>';
// Bir aracın simgesi: yaya için insan, tipi yazılmamışsa ya da bilinmiyorsa genel araç, yoksa tipinin sınıfı
function aracTipIk(tip, tur) {
  return tur === 'kisi' ? 'yaya' : aracIk(aracGorSinif(tip));
}
// Araç tipi listesinin bir satırı (tip adı, sınıfı ve resmi)
function tipSatir(tip, sinif, alt) {
  return (
    '<button type="button" class="satir sikisik" role="option" data-tip="' +
    esc(tip) +
    '"><span class="arac-sil">' +
    aracGorsel(sinif, tip, 60) +
    '</span><span class="satir-govde"><span class="satir-ad kes">' +
    esc(tip) +
    '</span><span class="satir-alt kes">' +
    esc(alt) +
    '</span></span></button>'
  );
}
// Bütün araç tipleri, sınıflarına göre gruplanmış (ilk açılışta bir kez kurulur)
let TIP_TAM = '';
function tipTamListe() {
  if (TIP_TAM) return TIP_TAM;
  let son = '';
  ARAC_TIPLER.forEach(a => {
    if (a[0] !== son) {
      if (son) TIP_TAM += '</div>';
      son = a[0];
      TIP_TAM +=
        '<h3 class="bolum-bas" aria-hidden="true">' +
        esc(ARAC_SINIF[a[0]]) +
        '</h3><div class="liste" role="group" aria-label="' +
        esc(ARAC_SINIF[a[0]]) +
        '">';
    }
    TIP_TAM += tipSatir(a[1], aracGorSinif(a[1], a[0]), ARAC_SINIF[a[0]]);
  });
  return (TIP_TAM += '</div>');
}
// Araç tipi seçici: alana dokununca bütün tipler sınıflarına göre listelenir, yazdıkça süzülür; listede olmayan ad da
// kullanılabilir. Dinleyiciler bir kez bağlanır; sonraki çağrılar yalnız değeri yeniler.
function tipSecici(inp, kutu, deger) {
  inp.value = deger || '';
  const kapat = () => {
    gizle(kutu, true);
    inp.setAttribute('aria-expanded', 'false');
  };
  kapat();
  if (inp._tipSec) return;
  inp._tipSec = 1;
  let yazdi = false;
  const ciz = () => {
    const ham = inp.value.trim(),
      q = yazdi ? ham.toLocaleLowerCase('tr') : '';
    let h;
    if (!q) h = tipTamListe();
    else {
      const L_ = ARAC_TIPLER.filter(a => (a[1] + ' ' + ARAC_SINIF[a[0]]).toLocaleLowerCase('tr').includes(q));
      h =
        (L_.length
          ? '<div class="liste">' + L_.map(a => tipSatir(a[1], aracGorSinif(a[1], a[0]), ARAC_SINIF[a[0]])).join('') + '</div>'
          : '') +
        (L_.some(a => a[1].toLocaleLowerCase('tr') === q)
          ? ''
          : '<div class="liste' +
            (L_.length ? ' ub-2' : '') +
            '">' +
            tipSatir(ham, aracGorSinif(ham), 'Listede yok, bu adla kullan') +
            '</div>');
    }
    htmlYaz(kutu, h);
    gizle(kutu, false);
    inp.setAttribute('aria-expanded', 'true');
    if (!q) kutu.scrollTop = 0;
  };
  inp.addEventListener('focus', () => {
    yazdi = false;
    ciz();
  });
  inp.addEventListener('input', () => {
    yazdi = true;
    ciz();
  });
  inp.addEventListener('blur', kapat);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !kutu.hidden) {
      e.stopPropagation();
      kapat();
    }
  });
  // satıra dokununca alan odağını kaybetmesin (liste kapanmadan seçim yapılsın)
  kutu.addEventListener('mousedown', e => {
    if (e.target.closest('[data-tip]')) e.preventDefault();
  });
  kutu.addEventListener('click', e => {
    const b = e.target.closest('[data-tip]');
    if (!b) return;
    inp.value = b.dataset.tip;
    yazdi = false;
    kapat();
    inp.blur();
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
// Araç ayrıntısı penceresinin durumu: gösterilen araç
const AD = { o: null };
// Araç ayrıntısı penceresi (haritadaki işarete, mesajdaki konum düğmesine ya da izlenen araç kartına dokununca)
function aracDetay(o) {
  if (!o) return;
  AD.o = o;
  const ov = formPencereKur({
    id: 'ovAracD',
    tur: 'alt',
    baslik: '',
    dinle: { click: aracDetayTik, 'pencere:kapandi': aracDetayKapandi }
  });
  aracDetayCiz();
  pencereAc(ov);
}
// Ayrıntı penceresinin başlığını, gövdesini ve alt düğmelerini AD.o'ya göre yazar (açıkken her okumada yenilenir)
function aracDetayCiz() {
  const ov = $('ovAracD'),
    o = AD.o;
  if (!ov || !o) return;
  const yas = (Date.now() - o.t) / 60000,
    kisi = o.tur === 'kisi',
    sn = kisi ? 'kisi' : aracGorSinif(o.tip),
    sinifAd = kisi ? '' : o.tip ? ARAC_SINIF[aracSinif(o.tip, '')] || '' : 'Araç tipi bildirilmedi';
  formBaslik(ov, o.plaka || 'Araç', '');
  const b = (watchId != null && lastFix) || (typeof GM !== 'undefined' && GM.ll) || AR.ll || (typeof CK !== 'undefined' && CK.ll),
    uz = b && o.ll ? hav(b, o.ll) : null;
  const bilgi = (simge, deger, ad) =>
    '<div class="satir sikisik"><span class="satir-ik">' +
    ik(simge) +
    '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
    esc(deger) +
    '</span><span class="satir-alt">' +
    ad +
    '</span></span></div>';
  const tel = o.tel ? String(o.tel).replace(/[^0-9+]/g, '') : '',
    sonNot = kisiSonNot(o.c); // kişinin uygulamadan gönderdiği son bilgi notu (365)
  htmlYaz(
    ov.querySelector('.p-govde'),
    '<div class="yigin">' +
      '<div class="sira arac-detay-ust"><span class="arac-sil buyuk">' +
      aracGorsel(sn, o.tip, 132) +
      '</span><div class="yigin dar esnek"><b class="kes-2">' +
      esc(kisi ? 'Yaya' : o.tip || 'Araç') +
      '</b>' +
      (sinifAd ? '<span class="dipnot">' + esc(sinifAd) + '</span>' : '') +
      (o._dis || o._kopuk || gkGeride(o)
        ? '<span class="sira sarmali">' +
          (gkGeride(o) ? '<span class="etiket uyari">Geride kaldı</span>' : '') +
          (o._dis ? '<span class="etiket tehlike">Rota dışında</span>' : '') +
          (o._kopuk ? '<span class="etiket tehlike">' + sureYaz(Date.now() - o.t) + ' konum yok</span>' : '') +
          '</span>'
        : '') +
      '</div></div>' +
      '<dl class="veri"><div><dt>Hız</dt><dd>' +
      (o._kopuk || o.gd ? '–' : o.sp > 0.7 ? Math.round(o.sp * 3.6) + ' km/sa' : 'Duruyor') +
      '</dd></div>' +
      (o._rel
        ? '<div><dt>' + (benimYolum() == null ? 'Konvoya göre' : 'Size göre') + '</dt><dd>' + esc(o._rel) + '</dd></div>'
        : uz != null
          ? '<div><dt>Size uzaklık</dt><dd>' + kmYaz(uz) + '</dd></div>'
          : '') +
      '<div><dt>Son konum</dt><dd>' +
      (yas < 1 ? 'Şimdi' : esc(kdOnce(o.t))) +
      '</dd></div></dl>' +
      '<div class="liste">' +
      (sonNot
        ? '<button type="button" class="satir sikisik" data-is="sonNot"><span class="satir-ik">' +
          ik('belge') +
          '</span><span class="satir-govde"><span class="satir-ad kes-2">' +
          esc(notBaslik(sonNot.txt)) +
          '</span><span class="satir-alt">Gönderdiği bilgi notu · ' +
          notGunSaat(sonNot.t).toLocaleLowerCase('tr') +
          '</span></span>' +
          ik('ileri', 'satir-ok') +
          '</button>'
        : '') +
      bilgi('kullanici', (o.ad || '–') + (o.gorev ? ' · ' + o.gorev : ''), 'Gönderen') +
      bilgi('kalkan', o.kom || '–', 'Araç komutanı') +
      (tel
        ? '<a class="satir sikisik" href="tel:' +
          esc(tel) +
          '"><span class="satir-ik">' +
          ik('telefon') +
          '</span><span class="satir-govde"><span class="satir-ad">' +
          esc(o.tel) +
          '</span><span class="satir-alt">Telefon · aramak için dokunun</span></span>' +
          ik('ileri', 'satir-ok') +
          '</a>'
        : '') +
      bilgi('rota', o.tur === 'bagimsiz' ? 'Bağımsız görev' + (o.varis ? ' → ' + o.varis : '') : 'Konvoy intikali', 'Görev') +
      (o.ll
        ? '<button type="button" class="satir sikisik" data-is="goster"><span class="satir-ik">' +
          ik('konum') +
          '</span><span class="satir-govde"><span class="satir-ad">Haritada göster</span></span>' +
          ik('ileri', 'satir-ok') +
          '</button>'
        : '') +
      (o.c && !PAYSIZ
        ? '<button type="button" class="satir sikisik" data-is="link"><span class="satir-ik">' +
          ik('paylas') +
          '</span><span class="satir-govde"><span class="satir-ad">İzleme linkini paylaş</span></span>' +
          ik('ileri', 'satir-ok') +
          '</button>'
        : '') +
      '</div></div>'
  );
  /* "Bilgi notu hazırla": kişinin/aracın yol özetinden (satırdaki yk) ya da son konumundan not (365); tam satır, altında "Durum sor" ve
     "Mesaj yaz" */
  const alt =
    (!PAYSIZ && (o.yk || o.ll) ? '<button type="button" class="dugme" data-is="not">' + ik('belge') + 'Bilgi notu hazırla</button>' : '') +
    (o.c && !PAYSIZ
      ? '<button type="button" class="dugme" data-is="sor">' +
        ik('soru') +
        'Durum sor</button><button type="button" class="dugme ana" data-is="mesaj">' +
        ik('mesaj') +
        'Mesaj yaz</button>'
      : '');
  if (ov._alt !== alt) {
    ov._alt = alt;
    pencereKur('ovAracD', { alt });
  }
}
// Açık ayrıntı penceresini aracın son satırıyla yeniler (araçlar her okunduğunda)
function aracDetayYenile() {
  if (!AD.o || !AD.o.c || !pencereAcikMi('ovAracD')) return;
  const y = AR.L.find(x => x.c === AD.o.c);
  if (y) {
    AD.o = y;
    aracDetayCiz();
  }
}
// Ayrıntı penceresindeki dokunuşlar
function aracDetayTik(e) {
  const b = e.target.closest('[data-is]'),
    o = AD.o;
  if (!b || !o) return;
  const is = b.dataset.is;
  if (is === 'goster') {
    pencereKapat('ovAracD');
    aracHaritadaGoster(o.ll);
  } else if (is === 'link') izlemeLinkiPaylas(o.c);
  else if (is === 'sor') durumSor(o);
  else if (is === 'not') dugmeKilit(b, () => kisiNotAc(o));
  else if (is === 'sonNot') kisiSonNotAc(o);
  else if (is === 'mesaj') {
    pencereKapat('ovAracD');
    msjAc(o.c);
  }
}
// Ayrıntı penceresi kapanınca haritadaki seçim halkası kalkar
function aracDetayKapandi() {
  if (AR.sec) {
    AR.sec = null;
    Object.values(AR.M).forEach(aracIsaretYaz);
  }
}
// Haritayı verilen konuma getirir; aracı takip kapanır, "Araca dön" düğmesi görünür
function aracHaritadaGoster(ll) {
  if (!ll) return;
  try {
    follow = false;
    menuDurum('bFollow', false);
    gizle($('bOrtala'), false);
    haritaGez();
    NV.dondur = true; // yoldaysak 25 sn dokunulmayınca harita kendi aracımıza döner (040)
    navOrtala(ll, Math.max(map.getZoom(), 14));
  } catch (_) {}
}
