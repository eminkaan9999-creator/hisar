# Türkiye OSM → (1) arama dizini: yerleşimler + önemli yerler  (2) yol ağı: araç yolları (motorway…unclassified), kavşak düğümlü
import sys, os, json, math, osmium, array, collections
pbf, out = sys.argv[1], sys.argv[2]
os.makedirs(out + '/ara', exist_ok=True); os.makedirs(out + '/yol', exist_ok=True)
YER = {'city':1,'town':2,'village':3,'suburb':4,'quarter':5,'neighbourhood':5,'hamlet':6,'isolated_dwelling':7,'locality':7}
ONEM = {('amenity','fuel'):'akaryakıt',('amenity','hospital'):'hastane',('amenity','clinic'):'sağlık',('amenity','pharmacy'):'eczane',
        ('amenity','police'):'karakol',('amenity','townhall'):'belediye',('amenity','school'):'okul',('amenity','university'):'üniversite',
        ('amenity','bus_station'):'otogar',('amenity','fire_station'):'itfaiye',('aeroway','aerodrome'):'havalimanı',('railway','station'):'istasyon',
        ('tourism','hotel'):'otel',('amenity','restaurant'):'lokanta',('shop','supermarket'):'market',('amenity','place_of_worship'):'cami',
        ('military','barracks'):'askerî',('landuse','military'):'askerî',('military','base'):'askerî',('military','range'):'askerî',
        ('natural','peak'):'tepe',('mountain_pass','yes'):'geçit',('highway','services'):'dinlenme',('highway','rest_area'):'dinlenme',
        ('amenity','parking'):None}
YOL = {'motorway':(1,100),'motorway_link':(1,60),'trunk':(2,85),'trunk_link':(2,50),'primary':(3,70),'primary_link':(3,45),
       'secondary':(4,60),'secondary_link':(4,40),'tertiary':(5,50),'tertiary_link':(5,35),'unclassified':(6,40)}
kayit = []      # [ad, sınıf, lat, lon]
yollar = []     # (sınıf, tekyön, [düğüm], ad)
class H(osmium.SimpleHandler):
    def node(self, n):
        t = n.tags
        ad = t.get('name:tr') or t.get('name')
        if not ad: return
        p = t.get('place')
        if p in YER:
            kayit.append((ad, 'y' + str(YER[p]), n.location.lat, n.location.lon)); return
        for (k, v), s in ONEM.items():
            if s and t.get(k) == v:
                if s == 'cami' and t.get('religion') not in (None, 'muslim'): return
                kayit.append((ad, s, n.location.lat, n.location.lon)); return
    def way(self, w):
        t = w.tags
        h = t.get('highway')
        if h in YOL and t.get('area') != 'yes' and t.get('access') not in ('private', 'no'):
            ow = t.get('oneway')
            tek = 1 if ow in ('yes', '1', 'true') or h in ('motorway', 'motorway_link') or t.get('junction') == 'roundabout' else (-1 if ow == '-1' else 0)
            try:
                yollar.append((h, tek, [(nd.ref, nd.location.lat, nd.location.lon) for nd in w.nodes], t.get('ref') or t.get('name:tr') or t.get('name') or ''))
            except osmium.InvalidLocationError:
                pass
        ad = t.get('name:tr') or t.get('name')
        if ad and len(w.nodes) > 2:
            for (k, v), s in ONEM.items():
                if s and t.get(k) == v:
                    try:
                        la = sum(nd.location.lat for nd in w.nodes) / len(w.nodes); lo = sum(nd.location.lon for nd in w.nodes) / len(w.nodes)
                        kayit.append((ad, s, la, lo))
                    except osmium.InvalidLocationError: pass
                    return
H().apply_file(pbf, locations=True, idx='flex_mem')
print('kayıt', len(kayit), 'yol', len(yollar), flush=True)
# --- arama: her kayda en yakın ilçe/şehir (bağlam) ---
merkez = [(a, la, lo) for a, s, la, lo in kayit if s in ('y1', 'y2')]
izgara = collections.defaultdict(list)
for a, la, lo in merkez: izgara[(int(la * 4), int(lo * 4))].append((a, la, lo))
def baglam(la, lo, ad):
    en = None
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for a, a2, o2 in izgara.get((int(la * 4) + dx, int(lo * 4) + dy), []):
                d = (a2 - la) ** 2 + ((o2 - lo) * math.cos(math.radians(la))) ** 2
                if a != ad and (en is None or d < en[0]): en = (d, a)
    return en[1] if en else ''
gor = set(); L = []
for a, s, la, lo in kayit:
    k = (a, s, round(la, 3), round(lo, 3))
    if k in gor: continue
    gor.add(k)
    L.append([a, s, round(la * 1e5), round(lo * 1e5), baglam(la, lo, a) if s not in ('y1',) else ''])
L.sort(key=lambda r: (r[1], r[0]))
json.dump({'v': 1, 'alan': ['ad', 'tur', 'lat1e5', 'lon1e5', 'yakin'], 'k': L}, open(out + '/ara/dizin.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('dizin', len(L), os.path.getsize(out + '/ara/dizin.json'), flush=True)
# --- yol ağı: kavşak düğümleri ---
say = collections.Counter()
for h, tek, nd, ad in yollar:
    for i, (r, _, _) in enumerate(nd): say[r] += 2 if i in (0, len(nd) - 1) else 1
dugum = {}; DL = []
def did(r, la, lo):
    if r not in dugum: dugum[r] = len(DL); DL.append((round(la * 1e5), round(lo * 1e5)))
    return dugum[r]
def hav(a, b):
    R = 6371008.8; p1, p2 = math.radians(a[0]), math.radians(b[0]); dp = p2 - p1; dl = math.radians(b[1] - a[1])
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))
def sade(P, tol):
    if len(P) < 3: return P
    a, b = P[0], P[-1]; en, ei = -1, 0
    for i in range(1, len(P) - 1):
        # düzlem yaklaşımı (metre)
        k = math.cos(math.radians(a[0])) * 111320; m = 110540
        ax, ay, bx, by, px, py = a[1] * k, a[0] * m, b[1] * k, b[0] * m, P[i][1] * k, P[i][0] * m
        dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
        t = 0 if L2 == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
        d = math.hypot(px - ax - t * dx, py - ay - t * dy)
        if d > en: en, ei = d, i
    if en <= tol: return [a, b]
    return sade(P[:ei + 1], tol)[:-1] + sade(P[ei:], tol)
sys.setrecursionlimit(100000)
K = []  # kenar: u, v, uzunluk m, sınıf, tekyön, geometri (sade, ara noktalar)
adlar = []; adId = {}
for h, tek, nd, ad in yollar:
    sinif, hiz = YOL[h]
    if ad not in adId: adId[ad] = len(adlar); adlar.append(ad)
    bas = 0
    for i in range(1, len(nd)):
        if i == len(nd) - 1 or say[nd[i][0]] > 1:
            parca = nd[bas:i + 1]
            u = did(*parca[0]); v = did(*parca[-1])
            uz = sum(hav(parca[j][1:], parca[j + 1][1:]) for j in range(len(parca) - 1))
            g = sade([p[1:] for p in parca], 15)[1:-1]
            K.append((u, v, round(uz), sinif, tek, adId[ad], [c for p in g for c in (round(p[0] * 1e5), round(p[1] * 1e5))]))
            bas = i
print('düğüm', len(DL), 'kenar', len(K), flush=True)
# ikili dosya: başlık JSON + Int32 diziler
import struct
dn = array.array('i', [c for d in DL for c in d])
ke = array.array('i'); go = array.array('i'); gofs = array.array('i')
for u, v, uz, s, t, ai, g in K:
    ke.extend((u, v, uz, s | ((t + 1) << 4), ai)); gofs.append(len(go)); go.extend(g)
gofs.append(len(go))
bas = json.dumps({'v': 1, 'dugum': len(DL), 'kenar': len(K), 'geo': len(go), 'adlar': adlar, 'hiz': {str(v[0]): v[1] for v in YOL.values()}}, ensure_ascii=False).encode()
with open(out + '/yol/ag.bin', 'wb') as f:
    f.write(struct.pack('<I', len(bas))); f.write(bas)
    while f.tell() % 4: f.write(b' ')
    for a in (dn, ke, gofs, go): f.write(a.tobytes())
print('ağ', os.path.getsize(out + '/yol/ag.bin'), flush=True)
import gzip
print('ağ gz', len(gzip.compress(open(out + '/yol/ag.bin', 'rb').read(), 6)), 'dizin gz', len(gzip.compress(open(out + '/ara/dizin.json', 'rb').read(), 6)))
