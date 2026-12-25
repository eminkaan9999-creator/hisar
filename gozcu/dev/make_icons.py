"""Hisar Gözcü simgeleri: koyu zeminde dinleme yayları ve yakalanan bir iz.
icon.svg ile PNG simgelerini (512, maskelenebilir 512, 192, 180, 32) üretir.
Gereken: Python 3, Pillow, playwright, bir Chrome/Chromium.
Kullanım: python3 gozcu/dev/make_icons.py gozcu"""
import os, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])

def svg(olcek=1.0):
    # olcek < 1: maskelenebilir simge için çizimi güvenli alana çeker
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#0a0d0f"/>
  <g transform="translate(256 256) scale({olcek}) translate(-256 -256)" fill="none" stroke-linecap="butt">
    <path d="M72 372 A184 184 0 0 1 440 372" stroke="#27323a" stroke-width="22"/>
    <path d="M132 372 A124 124 0 0 1 380 372" stroke="#8b9ba4" stroke-width="22"/>
    <path d="M192 372 A64 64 0 0 1 320 372" stroke="#dde5e9" stroke-width="22"/>
    <path d="M256 372 L256 388" stroke="#dde5e9" stroke-width="22"/>
    <path d="M256 372 L386 242" stroke="#e0474c" stroke-width="10"/>
    <rect x="364" y="220" width="44" height="44" fill="#e0474c" stroke="none"/>
    <path d="M72 404 H440" stroke="#27323a" stroke-width="10"/>
  </g>
</svg>'''

(out / 'icon.svg').write_text(svg(1.0), encoding='utf-8')
with sync_playwright() as p:
    chrome = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    b = p.chromium.launch(executable_path=chrome, args=['--no-sandbox']) if chrome else p.chromium.launch()
    for ad, olcek in (('icon-512.png', 1.0), ('icon-maskable-512.png', 0.72)):
        pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
        pg.set_content(f'<body style="margin:0;background:#0a0d0f">{svg(olcek)}</body>')
        pg.screenshot(path=str(out / ad), clip={'x': 0, 'y': 0, 'width': 512, 'height': 512})
        pg.close()
    b.close()
im = Image.open(out / 'icon-512.png').convert('RGB')
for ad, n in (('icon-192.png', 192), ('apple-touch-icon.png', 180), ('favicon-32.png', 32)):
    im.resize((n, n), Image.LANCZOS).save(out / ad)
print('simgeler tamam')
