"""Hisar Uygulamalar mağazasını derler: python3 magaza/derle.py <çıktı klasörü>

Yalnız uygulamalar.json'daki uygulamalar yayınlanır; depodaki diğer klasörler (özel uygulamalar, İntikal) çıktıya girmez.
"""
from html import escape as e
from pathlib import Path
import hashlib, json, os, re, shutil, sys, time, urllib.request

KOK = Path(__file__).resolve().parents[1]
BASE = 'https://hisar-uygulamalar.onrender.com'
ESKI = 'https://eminkaan9999-creator.github.io/hisar'
GH = 'https://github.com/eminkaan9999-creator/hisar'
API = 'https://api.github.com/repos/eminkaan9999-creator/hisar'
ATLA = {'dev', 'src', 'test', 'docs', 'android', 'ios', 'apk', 'pc', 'sensor', 'README.md', 'build.py'}

def indir(adres, **basliklar):
    istek = urllib.request.Request(adres, headers=basliklar)
    belirtec = os.environ.get('GITHUB_TOKEN')
    if belirtec and adres.startswith(API): istek.add_unredirected_header('Authorization', 'Bearer ' + belirtec)  # yönlendirilen depolama adresine gönderilmez
    with urllib.request.urlopen(istek, timeout=120) as r: return r.read()

def surum_dosyasi(etiket, dosya, bekle=10):
    """Kurulum dosyasını sürümden indirir. Depo gizliyken açık adres 404 verir; iş akışının belirteci varsa dosya API'den istenir.
    Sürüm o sırada yenileniyorsa dosya kısa süre bulunmaz: birkaç kez denenir."""
    for deneme in range(6):
        try:
            if not os.environ.get('GITHUB_TOKEN'): return indir(f'{GH}/releases/download/{etiket}/{dosya}')
            surum = json.loads(indir(f'{API}/releases/tags/{etiket}', Accept='application/vnd.github+json'))
            adres = [d['url'] for d in surum['assets'] if d['name'] == dosya and d['state'] == 'uploaded']
            if not adres: raise OSError('dosya sürümde yok')
            return indir(adres[0], Accept='application/octet-stream')
        except OSError as hata:
            if deneme == 5: raise SystemExit(f'{etiket}/{dosya} indirilemedi: {hata}')
            time.sleep(bekle)

cikti = Path(sys.argv[1]).resolve()
assert cikti != KOK and KOK not in cikti.parents, 'çıktı depo dışında olmalı'
shutil.rmtree(cikti, ignore_errors=True)
(cikti / 'ortak').mkdir(parents=True)
uygulamalar = json.loads((KOK / 'magaza/uygulamalar.json').read_text())

shutil.copyfile(KOK / 'three.min.js', cikti / 'three.min.js')
shutil.copytree(KOK / 'shared', cikti / 'shared')
shutil.copytree(KOK / 'magaza/gorsel', cikti / 'ortak/gorsel')
surum = {}
for ad in ('stil.css', 'yukle.js'):
    shutil.copyfile(KOK / 'magaza' / ad, cikti / 'ortak' / ad)
    surum[ad] = hashlib.sha256((KOK / 'magaza' / ad).read_bytes()).hexdigest()[:10]

# GitHub'daki kurulum dosyaları mağazanın kendi adresinden verilir.
for etiket, dosya in (('tetik-android', 'HisarTetik.apk'), ('tetik-pc', 'HISAR-Sensor-Guncelle.exe')):
    (cikti / 'indir').mkdir(exist_ok=True)
    veri = surum_dosyasi(etiket, dosya)
    assert len(veri) > 10000, dosya
    (cikti / 'indir' / dosya).write_bytes(veri)

def sayfa(baslik, aciklama, yol, resim, govde, renk='#e0c17f'):
    return f'''<!doctype html><html lang="tr" style="--renk:{renk}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>{e(baslik)}</title><meta name="description" content="{e(aciklama)}"><meta name="robots" content="noindex"><meta name="theme-color" content="#0c1218"><meta property="og:type" content="website"><meta property="og:site_name" content="Hisar Uygulamalar"><meta property="og:title" content="{e(baslik)}"><meta property="og:description" content="{e(aciklama)}"><meta property="og:url" content="{BASE}{yol}"><meta property="og:image" content="{BASE}{resim}"><link rel="icon" href="{resim if 'icon' in resim else '/poligon/icon-192.png'}"><link rel="stylesheet" href="/ortak/stil.css?v={surum['stil.css']}"></head><body><main>{govde}</main></body></html>'''

satirlar = ''
for u in uygulamalar:
    y = u['yol']
    hedef = cikti / y
    shutil.copytree(KOK / y, hedef, ignore=lambda k, adlar: [a for a in adlar if a in ATLA])
    for p in hedef.rglob('*'):
        if p.suffix not in ('.html', '.js', '.json', '.webmanifest'): continue
        t = yeni = p.read_text(encoding='utf-8')
        yeni = yeni.replace(ESKI, BASE).replace(r'/github\.io$/', r'/(?:github\.io|onrender\.com)$/').replace(r'/github\.io$|', r'/(?:github\.io|onrender\.com)$|')
        yeni = re.sub(re.escape(GH) + r'/releases/download/[\w-]+/', BASE + '/indir/', yeni)
        yeni = re.sub(r'<a href="' + re.escape(GH) + r'/tree/[^>]*>(.*?)</a>', r'\1', yeni)
        if yeni != t: p.write_text(yeni, encoding='utf-8')
    giris = hedef / 'index.html'
    html = giris.read_text(encoding='utf-8')
    # Uygulama açılır açılmaz başka sayfaya geçiyorsa (tank) kurulum penceresi o sayfada gösterilir; ?yukle=1 de oraya taşınır.
    gecis = re.search(r'location\.replace\("([\w./-]+\.html)"\)', html)
    if gecis:
        giris.write_text(html.replace(gecis.group(), f'location.replace("{gecis.group(1)}"+location.search)'), encoding='utf-8')
        giris = hedef / gecis.group(1)
        html = giris.read_text(encoding='utf-8')
    betik = f'<script src="/ortak/yukle.js?v={surum["yukle.js"]}" data-ad="{e(u["ad"])}" data-simge="/{y}/icon-192.png"></script>'
    html, n = re.subn(r'<head>', lambda m: m.group() + betik, html, count=1)
    assert n == 1, y
    giris.write_text(html, encoding='utf-8')
    simge = f'<img class="simge" src="/{y}/icon-192.png" alt="" width="64" height="64">'
    satirlar += f'<li><a class="bilgi" href="/yukle/{y}/">{simge}<span><strong>{e(u["ad"])}</strong><small>{e(u["ozet"])}</small></span></a><a class="dugme" style="--renk:{u["renk"]}" href="/{y}/?yukle=1" aria-label="{e(u["ad"])} yükle">Yükle</a></li>'
    bicim = 'yatay' if u.get('yatay') else ''
    resimler = ''.join(f'<img src="/ortak/gorsel/{g}.jpg" alt="{e(u["ad"])} ekran görüntüsü">' for g in u['gorsel'])
    govde = f'''<a class="geri" href="/">‹ Hisar Uygulamalar</a><div class="ust">{simge.replace('class="simge"', 'class="simge buyuk"')}<div><h1>{e(u['ad'])}</h1><p class="soluk">{e(u['ozet'])} · {e(u['tur'])}</p></div></div><div class="dugmeler"><a class="dugme" href="/{y}/?yukle=1">Yükle</a><button class="dugme sade" id="paylas" type="button">Paylaş</button></div><div class="gorseller {bicim}">{resimler}</div><h2>Hakkında</h2><p>{e(u['aciklama'])}</p><p class="soluk" style="margin-top:14px">Ücretsiz · iPhone ve Android</p><script>document.getElementById('paylas').onclick=async e=>{{const b=e.currentTarget,url=location.origin+location.pathname;try{{if(navigator.share)await navigator.share({{title:document.title,url}});else{{await navigator.clipboard.writeText(url);b.textContent='Kopyalandı';}}}}catch(x){{}}}};</script>'''
    (cikti / 'yukle' / y).mkdir(parents=True)
    (cikti / 'yukle' / y / 'index.html').write_text(sayfa(u['ad'], u['ozet'], f'/yukle/{y}/', f'/{y}/icon-512.png', govde, u['renk']), encoding='utf-8')

(cikti / 'index.html').write_text(sayfa('Hisar Uygulamalar', 'Oyun, eğitim ve araç uygulamaları', '/', '/poligon/icon-512.png',
    f'<h1>Hisar Uygulamalar</h1><p class="soluk">Seç, yükle, ana ekranından aç.</p><ul class="liste">{satirlar}</ul>'), encoding='utf-8')
(cikti / 'robots.txt').write_text('User-agent: *\nDisallow: /\n')
# Render "hisar-uygulamalar" adını veremezse adresler yayın sırasında gerçek adrese çevrilir.
(cikti / 'adres.py').write_text(f'''import os,pathlib
yeni=os.environ.get('RENDER_EXTERNAL_URL','').rstrip('/')
if yeni and yeni!='{BASE}':
    for p in pathlib.Path('.').rglob('*'):
        if p.suffix in ('.html','.js') and '.git' not in p.parts:
            t=p.read_text(encoding='utf-8');s=t.replace('{BASE}',yeni)
            if s!=t:p.write_text(s,encoding='utf-8')
''')
shutil.copyfile(KOK / 'magaza/render.yaml', cikti / 'render.yaml')

kalan = [str(p.relative_to(cikti)) for p in cikti.rglob('*') if p.suffix in ('.html', '.js', '.json', '.webmanifest') and 'eminkaan9999-creator' in p.read_text(encoding='utf-8')]
assert not kalan, 'hesap adı kaldı: ' + ', '.join(kalan)
print(f'{len(uygulamalar)} uygulama derlendi')
