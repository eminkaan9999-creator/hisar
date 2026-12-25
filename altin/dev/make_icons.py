"""Hisar Altın simgeleri: arduvaz taş üstünde altın sürtme izi.
icon.svg, PNG simgeleri (512, maskelenebilir 512, 192, 180, 32) ve bağlantı önizleme görselini (og.jpg) üretir.
Gereken: Python 3, Pillow, playwright, bir Chrome/Chromium; og.jpg için sistemde Archivo Black ve Inter yazı tipleri.
Kullanım: python3 make_icons.py <svg_cikti_klasoru> <png_cikti_klasoru>
Örnek:    python3 altin/dev/make_icons.py altin altin"""
import sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

svg_dir, out = Path(sys.argv[1]), Path(sys.argv[2])

def svg(olcek=1.0):
    # olcek < 1: maskelenebilir simge için izi güvenli alana çeker
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="g" x1="0" x2="1" y1="1" y2="0">
      <stop offset="0" stop-color="#f7d458" stop-opacity=".92"/>
      <stop offset=".3" stop-color="#f0bd2c"/>
      <stop offset=".8" stop-color="#e6ab20"/>
      <stop offset="1" stop-color="#d99b18" stop-opacity=".45"/>
    </linearGradient>
    <linearGradient id="g2" x1="0" x2="1" y1="1" y2="0">
      <stop offset="0" stop-color="#d9b08a" stop-opacity=".9"/>
      <stop offset="1" stop-color="#cd9c7c" stop-opacity=".4"/>
    </linearGradient>
    <filter id="tas" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" seed="5"/>
      <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0"/>
    </filter>
    <filter id="surt" filterUnits="userSpaceOnUse" x="0" y="0" width="512" height="512" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.009 0.11" numOctaves="2" seed="11" result="lif"/>
      <feDisplacementMap in="SourceGraphic" in2="lif" scale="30" xChannelSelector="R" yChannelSelector="G" result="yirtik"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.22 0.9" numOctaves="2" seed="4" result="kum"/>
      <feColorMatrix in="kum" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.4 0 0 0 -0.62" result="maske"/>
      <feComposite in="yirtik" in2="maske" operator="in"/>
    </filter>
  </defs>
  <rect width="512" height="512" fill="#16191d"/>
  <rect width="512" height="512" filter="url(#tas)"/>
  <g transform="translate(256 256) scale({olcek}) translate(-256 -256)">
    <path d="M96 330 C 190 296, 300 258, 420 172" fill="none" stroke="url(#g)" stroke-width="84" stroke-linecap="round" filter="url(#surt)"/>
    <path d="M186 414 C 250 394, 310 372, 372 338" fill="none" stroke="url(#g2)" stroke-width="34" stroke-linecap="round" filter="url(#surt)"/>
  </g>
</svg>'''

OG = '''<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><style>
html, body { margin: 0; width: 1200px; height: 630px; background: #16191d; overflow: hidden; }
.tas { position: absolute; inset: 0; }
.ad { position: absolute; left: 0; right: 0; top: 64px; text-align: center; font: 400 178px/0.98 "Archivo Black", "Archivo", sans-serif; letter-spacing: -0.02em; color: #ece8df; }
.iz { position: absolute; left: 300px; top: 420px; width: 600px; height: 70px; }
.alt { position: absolute; left: 0; right: 0; top: 520px; text-align: center; font: 500 40px/1.2 "Inter", system-ui, sans-serif; color: #a0a6ae; }
</style></head><body>
<svg class="tas" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg"><filter id="t"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .035 0"/></filter><rect width="1200" height="630" filter="url(#t)"/></svg>
<div class="ad">Hisar<br>Altın</div>
<svg class="iz" viewBox="0 0 600 70" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#f7d458" stop-opacity=".92"/><stop offset=".3" stop-color="#f0bd2c"/><stop offset=".8" stop-color="#e6ab20"/><stop offset="1" stop-color="#d99b18" stop-opacity=".4"/></linearGradient>
    <filter id="s" filterUnits="userSpaceOnUse" x="-20" y="-30" width="640" height="130" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.009 0.22" numOctaves="2" seed="11" result="lif"/>
      <feDisplacementMap in="SourceGraphic" in2="lif" scale="20" xChannelSelector="R" yChannelSelector="G" result="y"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.25 0.8" numOctaves="2" seed="4" result="kum"/>
      <feColorMatrix in="kum" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.2 0 0 0 -0.6" result="m"/>
      <feComposite in="y" in2="m" operator="in"/>
    </filter>
  </defs>
  <path d="M14 38 C 140 24, 300 50, 586 28" fill="none" stroke="url(#g)" stroke-width="30" stroke-linecap="round" filter="url(#s)"/>
</svg>
<div class="alt">Canlı altın ve döviz fiyatları</div>
</body></html>'''

(svg_dir / 'icon.svg').write_text(svg(1.0), encoding='utf-8')
with sync_playwright() as p:
    import os
    chrome = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    b = p.chromium.launch(executable_path=chrome, args=['--no-sandbox']) if chrome else p.chromium.launch()
    for ad, olcek in (('icon-512.png', 1.0), ('icon-maskable-512.png', 0.74)):
        pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
        pg.set_content(f'<body style="margin:0;background:#16191d">{svg(olcek)}</body>')
        pg.screenshot(path=str(out / ad), clip={'x': 0, 'y': 0, 'width': 512, 'height': 512})
        pg.close()
    pg = b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
    pg.set_content(OG)
    pg.wait_for_function('document.fonts.ready.then(() => true)')
    pg.screenshot(path=str(out / 'og.png'), clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
    pg.close()
    b.close()
Image.open(out / 'og.png').convert('RGB').save(out / 'og.jpg', quality=86, optimize=True, progressive=True)
(out / 'og.png').unlink()
im = Image.open(out / 'icon-512.png').convert('RGB')
im.save(out / 'icon-512.png', optimize=True)
Image.open(out / 'icon-maskable-512.png').convert('RGB').save(out / 'icon-maskable-512.png', optimize=True)
for ad, boy in (('icon-192.png', 192), ('apple-touch-icon.png', 180), ('favicon-32.png', 32)):
    im.resize((boy, boy), Image.LANCZOS).save(out / ad, optimize=True)
print('simge tamam')
