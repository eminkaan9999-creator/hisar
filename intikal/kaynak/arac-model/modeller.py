# Araç modelleri (takim.py ile). Koş: uret.py modeller.py <ad[,ad]> <çıkış klasörü> [kat] [örnek] [ip]
import sys, os, math
import takim as T
from takim import *
from mathutils import Vector


def transit(renk='beyaz', ambulans=False, camli=True):
    """Transit türü panelvan/minibüs: 5,5 m; önü kısa burunlu"""
    L = 2.75
    K = [
        # x, etek, bel, tavan, yarı en (etek, bel, tavan), tavan kenarı
        kesit(L, .42, .62, .74, .60, .66, .58, .06, .02),
        kesit(L - .05, .34, .66, .90, .74, .80, .70, .07, .03),
        kesit(L - .16, .30, .74, 1.02, .84, .90, .78, .08, .05),
        kesit(L - .42, .28, .92, 1.17, .90, .965, .83, .09, .06),
        kesit(L - .76, .28, 1.14, 1.31, .92, .995, .86, .09, .06),  # kaput bitimi
        kesit(L - .84, .28, 1.20, 1.36, .92, 1.0, .87, .09, .05),
        kesit(L - 1.48, .28, 1.28, 2.20, .92, 1.0, .80, .12, .04),  # ön cam bitimi
        kesit(L - 1.70, .28, 1.29, 2.33, .92, 1.0, .80, .14, .04),
        kesit(L - 1.95, .28, 1.30, 2.38, .92, 1.0, .80, .14, .04),
        kesit(L - 2.62, .28, 1.30, 2.41, .92, 1.0, .80, .14, .04),
        kesit(L - 2.74, .28, 1.30, 2.41, .92, 1.0, .80, .14, .04),
        kesit(L - 3.72, .28, 1.30, 2.41, .92, 1.0, .80, .14, .04),
        kesit(L - 3.84, .28, 1.30, 2.41, .92, 1.0, .80, .14, .04),
        kesit(L - 5.20, .30, 1.30, 2.40, .92, 1.0, .80, .14, .04),
        kesit(L - 5.42, .34, 1.30, 2.37, .90, .98, .79, .14, .03),
        kesit(L - 5.50, .42, 1.30, 2.30, .84, .93, .76, .12, .02),
    ]
    cam = [(5, 6, ONC, .04), (6, 9, YAN, .045)]
    if camli and not ambulans:
        cam += [(10, 11, YAN, .05), (12, 13, YAN, .05)]
    elif ambulans:
        cam += [(10, 11, YAN, .09)]
    G = Govde('transit', K, renk, cam, kemer=[(1.82, .36, .41, .62), (-1.48, .36, .41, .62)])
    G.bitir()
    for x in (1.82, -1.48):
        for y in (.84, -.84):
            teker(x, y, .345, .22, 'jant', .60, kol=6)
    # ön: tampon, ızgara, farlar
    levha('tampon', [(L - .03, .30), (L + .05, .36), (L + .05, .56), (L - .02, .64), (L - .30, .64), (L - .30, .30)], 'y', -.80, .80, 'plastik', .05)
    levha('izgara', [(L - .01, .66), (L - .02, .86), (L - .12, .98), (L - .2, .98), (L - .2, .66)], 'y', -.46, .46, 'siyah', .02)
    for z in (.72, .80, .88):
        kutu('izgaracubuk', (L - .03 - (z - .72) * .18, 0, z), (.03, .84, .018), 'krom', .005)
    farlar(G, L, .46, .80, .82, 1.00)
    for s in (1, -1):
        kutu('stop', (-L + .005, s * .84, 1.25), (.06, .12, .62), 'stop', .02)
        kutu('tampona', (-L - .01, 0, .50), (.12, 1.75, .18), 'plastik', .04)
    ayna('ayna', (L - 1.12, .96, 1.36), (.10, .20, .30), 'siyah', .09)
    silecek(G, L - .80, .62, L - 1.12, .12)
    silecek(G, L - .80, -.10, L - 1.12, -.58)
    # kapı ve saç çizgileri
    G.cizgi([(L - .95, .40), (L - .95, 1.30)], .006)
    G.cizgi([(L - 2.02, .36), (L - 2.02, 2.2)], .006)
    G.cizgi([(L - 2.02, 1.22), (L - 5.1, 1.22)], .004)
    G.cizgi([(L - 3.78, .36), (L - 3.78, 2.2)], .006, s=(-1,))
    for s in (1, -1):
        for x in (L - 1.90, L - 2.20):
            p = G.yan(x, 1.12, s, .012)
            kutu('kol', p, (.14, .025, .03), 'siyah' if not ambulans else 'plastik', .008)
    # tavan olukları
    if not ambulans:
        for y in (-.52, -.26, 0, .26, .52):
            G.tavanserit(L - 1.95, L - 5.2, y - .018, y + .018, 'kabartma', .012)
        kutu('havalandirma', (-.55, 0, 2.47), (.55, .55, .07), 'plastik', .03)
    else:
        for s in (1, -1):
            G.serit(-L + .1, L - 1.0, .92, 1.12, 'kirmizi', s=(s,))
            G.serit(-L + .1, L - 1.0, .84, .88, 'kirmizi', s=(s,))
        # tepe lambası ve ay
        kutu('tepelamba', (L - 1.98, 0, 2.50), (.26, 1.28, .05), 'siyah', .02)
        for y in (-.48, .48):
            kutu('mavi', (L - 1.98, y, 2.56), (.22, .34, .10), 'mavi', .035)
        kutu('tepeorta', (L - 1.98, 0, 2.55), (.20, .5, .07), 'far', .03)
        kutu('havalandirma', (-1.95, 0, 2.46), (.50, .55, .08), 'plastik', .03)
        # tavanda kızıl ay
        bm = mk.new()
        n = 40
        c, R, r = (-.35, 0), .46, .37
        dis = [(c[0] + R * math.cos(a), c[1] + R * math.sin(a)) for a in (TAU * (i + .5) / 64 for i in range(64))]
        kx = c[0] + .17
        ic = lambda p: math.hypot(p[0] - kx, p[1]) < r
        import bmesh
        adim = .02
        for i in range(-25, 26):
            for j in range(-25, 26):
                x, y = c[0] + i * adim, j * adim
                if math.hypot(x - c[0], y) < R and not ic((x, y)):
                    q = [G.tepe(x + a * adim / 2, y + b * adim / 2, .006) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                    if all(q):
                        bm.faces.new([bm.verts.new(p) for p in q])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004)
        nesne('ay', bm, 'kirmizi')
    return G


def farlar(G, L, y0, y1, z0, z1, geri=.16, mat='far'):
    """gövdenin ön yüzüne oturan iki far: y0..y1, z0..z1"""
    for s in (1, -1):
        bm = mk.new()
        n, m = 5, 3
        W = [[G.on(s * (y0 + (y1 - y0) * i / n), z0 + (z1 - z0) * j / m, 1, .012) for j in range(m + 1)] for i in range(n + 1)]
        V = [[bm.verts.new(p) if p else None for p in r] for r in W]
        for i in range(n):
            for j in range(m):
                q = (V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1])
                if all(q):
                    bm.faces.new(q)
        nesne('far', bm, mat)


def otobus():
    """Midibüs/otobüs: 9 m, dik ön"""
    L = 4.5
    K = [
        kesit(L, .45, .80, 1.02, 1.00, 1.04, .96, .05, .03),
        kesit(L - .04, .34, .95, 1.22, 1.10, 1.15, 1.06, .06, .03),
        kesit(L - .10, .30, 1.10, 1.34, 1.14, 1.20, 1.10, .07, .03),
        kesit(L - .42, .30, 1.22, 2.72, 1.16, 1.235, 1.06, .12, .04),
        kesit(L - .62, .30, 1.24, 2.95, 1.17, 1.24, 1.07, .17, .05),
        kesit(L - .90, .30, 1.25, 3.02, 1.17, 1.24, 1.07, .18, .05),
    ]
    xs = [L - .95, L - 2.05, L - 2.15, L - 3.55, L - 3.65, L - 5.05, L - 5.15, L - 6.55, L - 6.65, L - 8.35]
    K += [kesit(x, .30, 1.25, 3.04, 1.17, 1.24, 1.07, .18, .05) for x in xs]
    K += [kesit(-L + .12, .32, 1.25, 3.00, 1.16, 1.22, 1.05, .18, .05), kesit(-L, .45, 1.25, 2.90, 1.08, 1.15, 1.00, .15, .03)]
    cam = [(2, 4, ONC, .05), (3, 5, YAN, .05)] + [(j, j + 1, YAN, .045) for j in (6, 8, 10, 12, 14)]
    G = Govde('otobus', K, 'beyaz', cam, kemer=[(L - 1.95, .47, .53, .72), (-L + 2.35, .47, .53, .72)])
    G.bitir()
    for x in (L - 1.95, -L + 2.35):
        for y in (1.02, -1.02):
            teker(x, y, .46, .28, 'jant', .60, kol=8)
    levha('tampon', [(L - .05, .32), (L + .05, .40), (L + .05, .62), (L - .02, .70), (L - .3, .70), (L - .3, .32)], 'y', -1.05, 1.05, 'plastik', .05)
    farlar(G, L, .62, .98, .78, .98)
    for z in (.80, .88, .96):
        p = G.on(0, z, 1, .004)
        kutu('izgara', p, (.02, .8, .03), 'siyah', .006)
    for s in (1, -1):
        kutu('stop', (-L + .0, s * 1.0, 1.0), (.05, .14, .55), 'stop', .02)
        # otobüs aynası önden sarkar
        boru('aynakol', [(L - .30, s * 1.10, 2.55), (L + .10, s * 1.26, 2.62), (L + .14, s * 1.28, 2.45)], .018, 'siyah')
        kutu('ayna', (L + .14, s * 1.28, 2.18), (.09, .20, .46), 'siyah', .03)
    kutu('tampona', (-L - .01, 0, .55), (.10, 2.1, .22), 'plastik', .04)
    G.serit(-L + .2, L - .55, .98, 1.06, 'hakiserit')
    G.cizgi([(L - .96, .40), (L - .96, 2.5)], .007, s=(-1,))
    G.cizgi([(L - 1.45, .40), (L - 1.45, 2.5)], .005, s=(-1,))
    for x0, x1 in ((L - 3.4, L - 4.6), (L - 5.1, L - 6.3)):
        G.cizgi([(x0, .40), (x0, .90), (x1, .90), (x1, .40)], .005)
    silecek(G, L - .14, .70, L - .30, .05)
    silecek(G, L - .14, -.10, L - .30, -.72)
    # tavan: klima ve havalandırma kapakları
    kutu('klima', (-.9, 0, 3.15), (2.0, 1.45, .18), 'klimabeyaz', .07)
    for x in (-1.45, -.9, -.35):
        silindir('pervane', (x, 0, 3.235), (x, 0, 3.25), .20, 'siyah', 32, .004)
    for x in (2.1, -3.3):
        kutu('kapak', (x, 0, 3.11), (.75, .75, .06), 'plastik', .03)
    return G


def kamyonet():
    """Kamyonet: tek sıra kabin, brandalı kasa, 5,9 m"""
    L = 2.95
    K = [
        kesit(L, .45, .66, .78, .62, .70, .62, .06, .02),
        kesit(L - .05, .36, .72, .96, .78, .84, .74, .07, .03),
        kesit(L - .18, .32, .80, 1.08, .88, .93, .82, .08, .05),
        kesit(L - .46, .30, .98, 1.22, .92, .985, .86, .09, .06),
        kesit(L - .78, .30, 1.17, 1.35, .94, 1.01, .88, .09, .06),
        kesit(L - .86, .30, 1.22, 1.40, .94, 1.01, .88, .09, .05),
        kesit(L - 1.44, .30, 1.29, 2.12, .94, 1.01, .82, .11, .04),
        kesit(L - 1.62, .30, 1.30, 2.21, .94, 1.01, .82, .13, .04),
        kesit(L - 2.10, .30, 1.30, 2.23, .94, 1.01, .82, .13, .04),
        kesit(L - 2.20, .30, 1.30, 2.23, .94, 1.01, .82, .13, .04),
        kesit(L - 2.30, .34, 1.30, 2.16, .92, .98, .80, .12, .02),
    ]
    G = Govde('kamyonet', K, 'beyaz', [(5, 6, ONC, .04), (6, 8, YAN, .05)], kemer=[(1.95, .36, .41, .64)])
    G.bitir()
    teker(1.95, .86, .345, .22, 'jant', .6, kol=6)
    teker(1.95, -.86, .345, .22, 'jant', .6, kol=6)
    for y in (.90, .68, -.68, -.90):
        teker(-1.55, y, .345, .19, 'jant', .6, kol=6)
    kutu('sasi', (-1.1, 0, .58), (3.6, .9, .16), 'siyah', .02)
    levha('tampon', [(L - .03, .32), (L + .05, .38), (L + .05, .58), (L - .02, .66), (L - .30, .66), (L - .30, .32)], 'y', -.82, .82, 'plastik', .05)
    farlar(G, L, .48, .82, .86, 1.02)
    for z in (.76, .84, .92):
        p = G.on(0, z, 1, .004)
        kutu('izgara', p, (.02, .8, .03), 'siyah', .006)
    ayna('ayna', (L - 1.14, .97, 1.38), (.10, .22, .32), 'siyah', .09)
    silecek(G, L - .82, .62, L - 1.12, .12)
    silecek(G, L - .82, -.10, L - 1.12, -.58)
    G.cizgi([(L - .98, .42), (L - .98, 1.3)], .006)
    G.cizgi([(L - 2.05, .42), (L - 2.05, 2.1)], .006)
    # kasa ve branda
    x0, x1 = -2.95, .58
    kutu('kasaalt', ((x0 + x1) / 2, 0, .90), (x1 - x0, 2.02, .12), 'hakik', .015)
    for s in (1, -1):
        kutu('kasayan', ((x0 + x1) / 2, s * 1.0, 1.14), (x1 - x0, .05, .40), 'hakik', .012)
        for i in range(5):
            kutu('dikme', (x0 + .06 + (x1 - x0 - .12) * i / 4, s * 1.03, 1.12), (.07, .05, .46), 'hakik', .01)
        kutu('stop', (x0 - .01, s * .84, .72), (.05, .26, .10), 'stop', .015)
        levha('camurluk', [(-1.12, .62), (-1.20, .80), (-1.9, .80), (-1.98, .62), (-1.94, .62), (-1.87, .76), (-1.23, .76), (-1.16, .62)], 'y', s * .58, s * 1.0, 'siyah', .01)
    kutu('kapakarka', (x0, 0, 1.14), (.05, 2.0, .40), 'hakik', .012)
    branda('branda', x0 + .01, x1 - .01, 1.0, 1.30, 2.55, 'branda', 4, .07)
    return G


def pikap(renk='haki'):
    """Çift kabin pikap: 5,35 m, açık kasa"""
    L = 2.68
    K = [
        kesit(L, .50, .74, .88, .64, .72, .62, .06, .02),
        kesit(L - .05, .40, .82, 1.02, .78, .84, .74, .07, .03),
        kesit(L - .18, .38, .92, 1.10, .84, .90, .80, .08, .04),
        kesit(L - .60, .38, .99, 1.16, .87, .93, .82, .08, .05),
        kesit(L - 1.08, .38, 1.04, 1.20, .88, .94, .82, .08, .05),
        kesit(L - 1.16, .38, 1.06, 1.21, .88, .94, .82, .08, .04),
        kesit(L - 1.84, .38, 1.10, 1.74, .88, .94, .68, .10, .03),
        kesit(L - 2.05, .38, 1.11, 1.79, .88, .94, .68, .12, .03),
        kesit(L - 2.42, .38, 1.11, 1.80, .88, .94, .68, .12, .03),
        kesit(L - 2.50, .38, 1.11, 1.80, .88, .94, .68, .12, .03),
        kesit(L - 3.20, .38, 1.12, 1.77, .88, .94, .68, .12, .03),
        kesit(L - 3.46, .38, 1.12, 1.66, .88, .94, .68, .10, .02),
        kesit(L - 3.50, .38, 1.10, 1.14, .88, .94, .84, .03, .0),
    ]
    G = Govde('pikap', K, renk, [(5, 6, ONC, .04), (5, 8, YAN, .05), (9, 11, YAN, .05)], kemer=[(1.72, .40, .45, .58)])
    G.bitir()
    # kasa: yan duvarlar (tekerlek yuvalı), döşeme
    xa, xb = -L, L - 3.46
    yuva = [(-1.50 + .45 * math.cos(a), .40 + .45 * math.sin(a)) for a in (math.pi * i / 16 for i in range(17))]
    P = [(xa + .04, .46), (xa, .60), (xa, 1.06), (xa + .03, 1.10), (xb, 1.10), (xb, .40)] + [(x, max(.40, z)) for x, z in yuva]
    for s in (1, -1):
        a, b = (.80, .935) if s > 0 else (-.935, -.80)
        levha('kasayan', P, 'y', a, b, renk, .025)
        kutu('kupeste', ((xa + xb) / 2, s * .87, 1.115), (xb - xa - .06, .12, .03), 'plastik', .012)
        kutu('stop', (xa + .0, s * .86, .90), (.05, .12, .30), 'stop', .02)
    kutu('kasataban', ((xa + xb) / 2, 0, .70), (xb - xa - .06, 1.62, .05), 'siyah', .01)
    kutu('kasaon', (xb - .03, 0, .90), (.05, 1.62, .42), 'siyah', .01)
    kutu('kapak', (xa + .03, 0, .86), (.06, 1.62, .48), renk, .02)
    for s in (1, -1):
        kutu('davlumbaz', (-1.5, s * .68, .82), (.86, .24, .22), 'siyah', .06)
    kutu('alttaraf', (-1.6, 0, .55), (2.0, 1.3, .2), 'siyah', .02)
    for x in (1.72, -1.50):
        for y in (.80, -.80):
            teker(x, y, .39, .26, 'celik', .58, dis=True, kol=6)
    levha('tampon', [(L - .02, .42), (L + .05, .46), (L + .06, .62), (L, .72), (L - .3, .72), (L - .3, .42)], 'y', -.84, .84, 'plastik', .05)
    farlar(G, L, .50, .80, .88, 1.00)
    kutu('izgara', (L - .005, 0, .86), (.05, .80, .20), 'siyah', .03)
    kutu('tampona', (xa - .05, 0, .52), (.12, 1.6, .14), 'celik', .03)
    ayna('ayna', (L - 1.42, .90, 1.16), (.10, .20, .18), renk, .09)
    silecek(G, L - 1.14, .52, L - 1.42, .08)
    silecek(G, L - 1.14, -.08, L - 1.42, -.50)
    for x in (L - 1.35, L - 2.46, L - 3.40):
        G.cizgi([(x, .46), (x, 1.10 if x == L - 1.35 else 1.70)], .006)
    for x in (L - 2.28, L - 3.26):
        for s in (1, -1):
            kutu('kol', G.yan(x, 1.0, s, .012), (.14, .025, .03), 'siyah', .008)
    return G


def arazi():
    """Kısa burunlu, köşeli arazi aracı (Land Rover türü): 4,6 m, branda tavan yerine saç tavan ve tavan rafı"""
    L = 2.28
    K = [
        kesit(L, .55, .86, 1.12, .70, .73, .70, .03, .0),
        kesit(L - .04, .52, .92, 1.17, .76, .79, .76, .04, .01),
        kesit(L - .60, .50, 1.02, 1.20, .84, .86, .78, .05, .02),
        kesit(L - 1.22, .50, 1.10, 1.24, .86, .88, .80, .05, .02),
        kesit(L - 1.27, .50, 1.16, 1.27, .86, .88, .80, .04, .01),
        kesit(L - 1.60, .50, 1.20, 1.90, .86, .88, .78, .05, .01),
        kesit(L - 1.68, .50, 1.20, 1.97, .86, .88, .78, .06, .01),
        kesit(L - 2.38, .50, 1.20, 1.99, .86, .88, .78, .06, .01),
        kesit(L - 2.48, .50, 1.20, 1.99, .86, .88, .78, .06, .01),
        kesit(L - 3.20, .50, 1.20, 1.99, .86, .88, .78, .06, .01),
        kesit(L - 3.30, .50, 1.20, 1.99, .86, .88, .78, .06, .01),
        kesit(L - 4.35, .50, 1.20, 1.98, .86, .88, .78, .06, .01),
        kesit(L - 4.50, .55, 1.20, 1.95, .84, .86, .77, .05, .0),
    ]
    G = Govde('arazi', K, 'haki', [(4, 5, ONC, .05), (5, 7, YAN, .06), (8, 9, YAN, .06), (10, 11, YAN, .09)], keskin=24, kemer=[(1.55, .42, .50, .58), (-1.30, .42, .50, .58)])
    G.bitir(.012)
    for x in (1.55, -1.30):
        for y in (.76, -.76):
            teker(x, y, .41, .25, 'hakijant', .60, dis=True, kol=8)
        for s in (1, -1):
            bm = mk.new()
            for i in range(14):
                a0, a1 = math.pi * i / 14, math.pi * (i + 1) / 14
                P = [(x + math.cos(a) * r, max(.44, .42 + math.sin(a) * r)) for a, r in ((a0, .49), (a1, .49), (a1, .54), (a0, .54))]
                v0 = [bm.verts.new((u, s * .86, z)) for u, z in P]
                v1 = [bm.verts.new((u, s * .96, z)) for u, z in P]
                bm.faces.new(v1)
                for k in range(4):
                    bm.faces.new((v0[k], v0[(k + 1) % 4], v1[(k + 1) % 4], v1[k]))
            nesne('davlumbaz', bm, 'siyah')
    kutu('tampon', (L + .10, 0, .58), (.14, 1.70, .18), 'siyah', .02)
    kutu('izgara', (L + .012, 0, .92), (.03, .72, .34), 'siyah', .01)
    for z in (.82, .90, .98):
        kutu('izgaracubuk', (L + .03, 0, z), (.015, .68, .025), 'hakik', .004)
    for s in (1, -1):
        silindir('far', (L - .02, s * .54, .96), (L + .035, s * .54, .96), .105, 'far', 28, .012)
        silindir('sinyal', (L - .02, s * .69, 1.05), (L + .03, s * .69, 1.05), .04, 'sinyal', 20, .006)
        kutu('stop', (-L + .04, s * .78, .95), (.05, .09, .10), 'stop', .01)
    ayna('ayna', (L - 1.30, .86, 1.30), (.06, .18, .24), 'siyah', .12)
    kutu('tampona', (-L - .02, 0, .56), (.14, 1.66, .14), 'siyah', .02)
    # yedek teker kaputta
    bm = mk.new()
    mk.lathe(bm, [(.16, -.06), (.22, -.10), (.34, -.11), (.38, -.06), (.38, .06), (.34, .11), (.22, .10), (.16, .06)], (L - .74, 0, 1.33), (0, 0, 1), 48, close=True)
    nesne('yedek', bm, 'lastik')
    silindir('yedekjant', (L - .74, 0, 1.24), (L - .74, 0, 1.38), .19, 'hakijant', 32, .02)
    # tavan rafı
    z = 2.08
    R = []
    for s in (1, -1):
        boru('raf', [(L - 1.75, s * .70, z), (-L + .22, s * .70, z)], .018, 'siyah')
        for x in (L - 1.9, L - 2.8, -L + .45):
            boru('rafayak', [(x, s * .70, z), (x, s * .74, 1.97)], .014, 'siyah')
    for i in range(9):
        x = L - 1.75 - (2 * L - 1.97) * i / 8
        boru('rafcubuk', [(x, -.70, z), (x, .70, z)], .012, 'siyah')
    kutu('bidon', (-1.35, .36, 2.17), (.34, .17, .36), 'hakik', .03)
    kutu('bidon', (-1.35, .12, 2.17), (.34, .17, .36), 'hakik', .03)
    kutu('sandik', (-1.30, -.34, 2.16), (.62, .44, .24), 'branda', .05)
    silecek(G, L - 1.30, .55, L - 1.46, .15)
    silecek(G, L - 1.30, -.12, L - 1.46, -.55)
    for x in (L - 1.32, L - 2.43, L - 3.25):
        G.cizgi([(x, .56), (x, 1.14 if x == L - 1.32 else 1.92)], .006)
    return G


def araba():
    """Binek: 4,7 m sedan, koyu"""
    L = 2.34
    K = [
        kesit(L, .32, .50, .60, .52, .62, .54, .05, .02),
        kesit(L - .06, .24, .56, .70, .68, .76, .66, .06, .03),
        kesit(L - .20, .20, .62, .78, .78, .84, .72, .07, .04),
        kesit(L - .60, .19, .71, .88, .84, .895, .76, .08, .05),
        kesit(L - 1.08, .19, .80, .97, .86, .91, .78, .08, .05),
        kesit(L - 1.16, .19, .84, .99, .86, .91, .78, .08, .04),
        kesit(L - 1.92, .19, .90, 1.37, .86, .91, .62, .09, .03),
        kesit(L - 2.20, .19, .91, 1.43, .86, .91, .62, .10, .03),
        kesit(L - 2.56, .19, .92, 1.44, .86, .91, .62, .10, .03),
        kesit(L - 2.64, .19, .92, 1.44, .86, .91, .62, .10, .03),
        kesit(L - 3.10, .19, .93, 1.39, .86, .91, .62, .10, .03),
        kesit(L - 3.36, .19, .94, 1.29, .86, .91, .63, .09, .03),
        kesit(L - 3.90, .20, .96, 1.07, .85, .90, .74, .07, .03),
        kesit(L - 4.44, .24, .92, 1.03, .82, .87, .74, .07, .03),
        kesit(L - 4.64, .30, .84, .96, .74, .80, .68, .06, .02),
        kesit(L - 4.69, .36, .74, .84, .66, .72, .60, .05, .01),
    ]
    G = Govde('araba', K, 'grafit', [(5, 6, ONC, .035), (5, 8, YAN, .04), (9, 11, YAN, .04), (11, 12, ONC, .04)], keskin=28, kemer=[(1.42, .32, .36, .58), (-1.32, .32, .36, .58)])
    G.bitir()
    for x in (1.42, -1.32):
        for y in (.78, -.78):
            teker(x, y, .325, .215, 'jant', .68, kol=5)
    levha('tampon', [(L - .03, .22), (L + .02, .28), (L + .02, .42), (L - .04, .46), (L - .25, .46), (L - .25, .22)], 'y', -.66, .66, 'siyah', .03)
    farlar(G, L, .46, .74, .62, .72)
    p = G.on(0, .60, 1, .006)
    kutu('izgara', p, (.03, .70, .14), 'siyah', .03)
    for s in (1, -1):
        for y in (.50, .66):
            q = G.on(s * y, .82, -1, .006)
            kutu('stop', q, (.03, .17, .11), 'stop', .02)
    ayna('ayna', (L - 1.52, .86, .96), (.11, .19, .13), 'grafit', .08)
    silecek(G, L - 1.14, .52, L - 1.46, .08)
    silecek(G, L - 1.14, -.08, L - 1.46, -.50)
    for x, z in ((L - 1.35, .84), (L - 2.60, 1.34), (L - 3.50, .92)):
        G.cizgi([(x, .28), (x, z)], .005)
    for x in (L - 2.42, L - 3.36):
        for s in (1, -1):
            kutu('kol', G.yan(x, .80, s, .010), (.16, .022, .025), 'krom', .008)
    return G


def main():
    A = sys.argv[sys.argv.index('--') + 1:]
    K = A[1]
    kat = float(A[2]) if len(A) > 2 else 1
    orn = int(A[3]) if len(A) > 3 else 24
    ip = int(A[4]) if len(A) > 4 else 2
    for ad in A[0].split(','):
        T.sifirla()
        T.boya('kabartma', tuple(c * .8 for c in BEYAZ), .4, vernik=.4)
        T.boya('klimabeyaz', tuple(c * .85 for c in BEYAZ), .45)
        T.boya('hakiserit', (0.10, 0.125, 0.05), .5)
        T.boya('hakijant', HAKI, .55)
        T.boya('palet', (0.035, 0.034, 0.032), .6, metal=.35, oynama=.3, olcek=14)
        T.boya('ahsap', (0.16, 0.105, 0.055), .85, oynama=.25, olcek=5)
        MODEL[ad]()
        T.cek(K + '/' + ad, kat=kat, ornek=orn, ip=ip)


_h = T.hazir


def hazir2(ad):
    if ad in ('kabartma', 'klimabeyaz', 'hakiserit', 'hakijant', 'palet', 'ahsap'):
        return T._mat[ad]
    return _h(ad)


T.hazir = hazir2

MODEL = {
    'panelvan': lambda: transit('beyaz'),
    'ambulans': lambda: transit('beyaz', ambulans=True),
    'otobus': otobus,
    'kamyonet': kamyonet,
    'pikap': pikap,
    'arazi': arazi,
    'araba': araba,
    'minibus': lambda: transit('beyaz'),
}
MODEL['panelvan'] = lambda: transit('beyaz', camli=False)
import askeri
MODEL.update(askeri.MODEL)

if __name__ == '__main__':
    main()
