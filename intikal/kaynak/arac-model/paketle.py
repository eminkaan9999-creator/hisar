# Çizilen PNG'lerden uygulamanın resimleri: paketle.py <girdi klasörü> <çıkış klasörü>
# <ad>-ust.png: gölgesiz, üstten · <ad>-capraz.png: zemindeki gölgesiyle çapraz · <ad>-maske.png: aynı görünüşün gölgesizi
import sys, os
from PIL import Image, ImageFilter, ImageChops
G, C = sys.argv[1], sys.argv[2]
os.makedirs(C, exist_ok=True)
# gerçek uzunluk (m): üstten görünüşte büyük araç büyük, ama küçük araç da okunur kalsın
BOY = dict(panelvan=5.5, minibus=5.5, ambulans=5.5, otobus=12.0, kamyonet=6.0, pikap=5.3, arazi=4.7, araba=4.4, kamyon=7.6, tanker=8.6, cekici=17.5,
           unimog=5.6, kurtarici=9.5, zirhli=7.0, zpt=5.4, tank=9.5, topcu=10.5)


def duz(boyut, renk, a):
    return Image.merge('RGBA', tuple(Image.new('L', boyut, c) for c in renk) + (a,))


top = 0
for ad, L in BOY.items():
    k = Image.open(f'{G}/{ad}-ust.png').convert('RGBA')
    x0, y0, x1, y1 = k.getchannel('A').point(lambda v: 255 if v > 200 else 0).getbbox()
    o = min(204, 202 * (L / 12.5) ** .30) / (y1 - y0)
    k = k.resize((round(k.width * o), round(k.height * o)), Image.LANCZOS)
    T = Image.new('RGBA', (120, 216), (0, 0, 0, 0))
    T.paste(k, (round(60 - (x0 + x1) / 2 * o), round(108 - (y0 + y1) / 2 * o)))
    a = T.getchannel('A')
    # altta yönsüz yumuşak gölge (araç haritada döner), üstünde ince açık çerçeve, en üstte araç
    g = a.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(4.5)).point(lambda v: int(v * .42))
    c = a.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.9)).point(lambda v: int(v * .82))
    R = Image.alpha_composite(Image.alpha_composite(duz(T.size, (8, 14, 28), g), duz(T.size, (255, 255, 255), c)), T)
    f = f'{C}/u-{ad}.webp'
    R.save(f, 'WEBP', quality=88, alpha_quality=90, method=6)
    top += os.path.getsize(f)

    c = Image.open(f'{G}/{ad}-capraz.png').convert('RGBA')
    m = Image.open(f'{G}/{ad}-maske.png').convert('RGBA').getchannel('A')
    golge = ImageChops.subtract(c.getchannel('A'), m)
    # gölge hafifler, uzakta (kesildiği yerde) sıfıra iner
    uz = m.filter(ImageFilter.GaussianBlur(c.width * .045)).point(lambda v: min(255, int(v * 2.6)))
    golge = ImageChops.multiply(golge.filter(ImageFilter.GaussianBlur(2)), uz).point(lambda v: int(v * .62))
    arac = c.copy()
    arac.putalpha(m)
    R = Image.alpha_composite(duz(c.size, (10, 16, 30), golge), arac)
    bb = m.point(lambda v: 255 if v > 40 else 0).getbbox()
    pay = round((bb[2] - bb[0]) * .035)
    R = R.crop((bb[0] - pay, bb[1] - pay // 2, bb[2] + pay, bb[3] + pay))
    o = min(324 / R.width, 216 / R.height)
    R = R.resize((round(R.width * o), round(R.height * o)), Image.LANCZOS)
    T = Image.new('RGBA', (324, 216), (0, 0, 0, 0))
    T.paste(R, ((324 - R.width) // 2, (216 - R.height) // 2))
    f = f'{C}/y-{ad}.webp'
    T.save(f, 'WEBP', quality=84, alpha_quality=88, method=6)
    top += os.path.getsize(f)
print('toplam %.0f KB' % (top / 1024), len(os.listdir(C)), 'dosya')
