# sahnenin son işlemi: farların parıltısı, hafif renk ve kenar karartması: sahne-isle.py <girdi.png> <çıkış.webp> <en> <boy> [kalite]
import sys
from PIL import Image, ImageFilter, ImageChops, ImageEnhance, ImageDraw
G, C, EN, BOY = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
K = int(sys.argv[5]) if len(sys.argv) > 5 else 74
r = Image.open(G).convert('RGB')
w = r.width
p = r.convert('L').point(lambda v: max(0, v - 214) * 6 if v > 214 else 0)
isik = Image.composite(r, Image.new('RGB', r.size), p)
for yar, guc in ((w * .006, .9), (w * .018, .8), (w * .05, .55)):
    b = isik.filter(ImageFilter.GaussianBlur(yar))
    r = ImageChops.screen(r, b.point(lambda v, g=guc: min(255, int(v * g * 1.5))))
r = ImageEnhance.Color(r).enhance(1.10)
r = ImageEnhance.Contrast(r).enhance(1.04)
r = r.resize((EN, BOY), Image.LANCZOS).filter(ImageFilter.UnsharpMask(.8, 45, 2))
r.save(C, quality=K, method=6) if C.endswith('webp') else r.save(C, quality=92)
import os
print(C, '%.0f KB' % (os.path.getsize(C) / 1024))
