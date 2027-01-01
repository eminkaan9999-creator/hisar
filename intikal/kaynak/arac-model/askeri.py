# Askerî araç modelleri (takim.py yardımcılarıyla; belirli bir üretici aracının kopyası değil, genel biçimler)
import math
import bmesh
import bpy
from mathutils import Vector, Matrix
import mk
import takim as T
from takim import (kesit, Govde, nesne, kutu, levha, boru, silindir, teker, ayna, silecek, branda, TAU, YAN, ONC)


def farlar(G, L, y0, y1, z0, z1, mat='far'):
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


# ───────────── taktik kamyon ailesi ─────────────
def kabin(L, mat='haki', uzun=2.0, w=1.22, z0=.72, zt=2.78):
    """Öne dik, köşeli taktik kabin"""
    K = [
        kesit(L, z0 + .06, 1.10, 1.42, w - .12, w - .06, w - .12, .05, .01),
        kesit(L - .04, z0, 1.30, 1.70, w - .06, w - .01, w - .06, .05, .01),
        kesit(L - .26, z0, 1.62, 2.52, w - .04, w, w - .12, .07, .02),
        kesit(L - .42, z0, 1.64, zt - .05, w - .04, w, w - .14, .09, .02),
        kesit(L - .62, z0, 1.64, zt, w - .04, w, w - .14, .10, .02),
        kesit(L - 1.32, z0, 1.64, zt, w - .04, w, w - .14, .10, .02),
        kesit(L - 1.42, z0, 1.64, zt, w - .04, w, w - .14, .10, .02),
        kesit(L - uzun + .06, z0, 1.64, zt - .02, w - .04, w, w - .14, .10, .02),
        kesit(L - uzun, z0 + .05, 1.64, zt - .10, w - .08, w - .05, w - .18, .08, .0),
    ]
    G = Govde('kabin', K, mat, [(1, 2, ONC, .05), (2, 5, YAN, .07)], keskin=26, kemer=[(L - 1.02, .60, .76, .70)])
    G.bitir(.012)
    # ön yüz: tampon, farlar, ızgara, koruma
    levha('tampon', [(L - .05, .62), (L + .16, .68), (L + .16, .98), (L + .05, 1.04), (L - .05, 1.04)], 'y', -w + .02, w - .02, 'hakik', .025)
    for s in (1, -1):
        kutu('farkutu', (L + .165, s * .86, .84), (.03, .34, .20), 'siyah', .02)
        silindir('far', (L + .16, s * .92, .84), (L + .20, s * .92, .84), .075, 'far', 24, .008)
        silindir('sinyal', (L + .16, s * .77, .84), (L + .195, s * .77, .84), .045, 'sinyal', 20, .006)
        silindir('kanca', (L + .14, s * .45, .78), (L + .24, s * .45, .78), .05, 'siyah', 16, .01)
    p = G.on(0, 1.28, 1, .01)
    kutu('izgara', (p.x, 0, 1.25), (.05, 1.25, .26), 'siyah', .03)
    for z in (1.17, 1.25, 1.33):
        kutu('izgaracubuk', (p.x + .03, 0, z), (.015, 1.2, .022), 'hakik', .004)
    for s in (1, -1):
        boru('aynakol', [(L - .40, s * (w - .01), 1.80), (L - .22, s * (w + .20), 1.84), (L - .22, s * (w + .20), 2.42), (L - .40, s * (w - .06), 2.46)], .016, 'siyah')
        kutu('ayna', (L - .22, s * (w + .20), 2.12), (.06, .20, .40), 'siyah', .02)
        kutu('basamak', (L - 1.02, s * (w - .06), .60 if False else .52), (.5, .18, .05), 'siyah', .01)
        kutu('kol', G.yan(L - 1.25, 1.50, s, .015), (.16, .03, .04), 'siyah', .008)
    G.cizgi([(L - .46, .95), (L - .46, 1.60)], .007)
    G.cizgi([(L - 1.40, 1.0), (L - 1.40, 2.60)], .007)
    silecek(G, L - .06, .78, L - .20, .12)
    silecek(G, L - .06, -.12, L - .20, -.78)
    # tavan kapağı
    silindir('kapak', (L - .98, 0, zt + .01), (L - .98, 0, zt + .07), .36, 'hakik', 40, .02)
    silindir('kapakust', (L - .98, 0, zt + .07), (L - .98, 0, zt + .11), .27, mat, 40, .02)
    return G


def sasi(x0, x1, z=.92):
    for s in (1, -1):
        kutu('sasi', ((x0 + x1) / 2, s * .40, z), (x1 - x0, .09, .24), 'siyah', .01)
    for i in range(5):
        kutu('travers', (x0 + .15 + (x1 - x0 - .3) * i / 4, 0, z), (.10, .74, .16), 'siyah', .01)


def dingil(x, r=.60, en=.38, w=1.02, jant='hakijant'):
    for s in (1, -1):
        teker(x, s * w, r, en, jant, .52, dis=True, kol=8)
    silindir('dingil', (x, -w, r), (x, w, r), .09, 'siyah', 16)


def yanlar(x0, x1, s, depo=True):
    """kasanın altında yakıt deposu / takım sandığı"""
    if depo:
        silindir('depo', (x0, s * .86, .78), (x1, s * .86, .78), .26, 'hakik', 32, .03)
        for x in (x0 + .18, x1 - .18):
            kutu('kusak', (x, s * .86, .78), (.05, .55, .55), 'siyah', .01)
    else:
        kutu('sandik', ((x0 + x1) / 2, s * .92, .80), (x1 - x0, .42, .42), 'hakik', .025)


def kasa(x0, x1, w=1.24, z=1.18, yuk=.52, mat='haki'):
    kutu('kasaalt', ((x0 + x1) / 2, 0, z), (x1 - x0, 2 * w, .12), 'hakik', .015)
    for s in (1, -1):
        kutu('kasayan', ((x0 + x1) / 2, s * (w - .025), z + .05 + yuk / 2), (x1 - x0, .05, yuk), mat, .012)
        for k in (.36, .72):
            kutu('kusak', ((x0 + x1) / 2, s * (w + .012), z + .05 + yuk * k), (x1 - x0, .03, .05), 'hakik', .008)
        n = 6
        for i in range(n):
            kutu('dikme', (x0 + .05 + (x1 - x0 - .10) * i / (n - 1), s * (w + .02), z + .02 + yuk / 2), (.08, .06, yuk + .06), 'hakik', .01)
        kutu('stop', (x0 - .03, s * (w - .22), z - .16), (.05, .30, .11), 'stop', .015)
        levha('camurluk', [(x0 + .10, .55), (x0 + .14, 1.0), (x0 + .17, 1.0), (x0 + .13, .55)], 'y', s * .80, s * 1.22, 'siyah', .004)
    kutu('kapakarka', (x0, 0, z + .05 + yuk / 2), (.05, 2 * w - .1, yuk), mat, .012)
    kutu('kapakon', (x1, 0, z + .05 + yuk / 2), (.05, 2 * w - .1, yuk), mat, .012)


def kamyon():
    """Taktik kamyon: 7,3 m, brandalı"""
    L = 3.65
    kabin(L)
    sasi(-3.55, L - .3)
    for x in (L - 1.02, -2.20):
        dingil(x)
    x0, x1 = -3.60, L - 2.42
    kasa(x0, x1)
    branda('branda', x0 + .01, x1 - .01, 1.20, 1.72, 2.92, 'branda', 5, .12)
    yanlar(-.95, .25, 1)
    yanlar(-.85, .15, -1, False)
    # kabin arkası: yedek teker, egzoz
    teker(L - 2.20, .0, .60, .30, 'hakijant', .52, dis=True, kol=8) if False else None
    bm = mk.new()
    mk.lathe(bm, [(.31, -.13), (.36, -.16), (.55, -.17), (.60, -.10), (.60, .10), (.55, .17), (.36, .16), (.31, .13)], (L - 2.20, -.38, 1.62), (1, 0, 0), 48, close=True)
    nesne('yedek', bm, 'lastik')
    silindir('yedekjant', (L - 2.32, -.38, 1.62), (L - 2.08, -.38, 1.62), .31, 'hakijant', 32, .02)
    silindir('egzoz', (L - 2.18, .98, 1.10), (L - 2.18, .98, 2.72), .075, 'celik', 20, .01)
    silindir('egzozust', (L - 2.18, .98, 2.72), (L - 2.24, .98, 2.86), .06, 'siyah', 20)


def tanker():
    """Akaryakıt tankeri"""
    L = 3.75
    kabin(L)
    sasi(-3.65, L - .3)
    for x in (L - 1.02, -1.55, -2.85):
        dingil(x)
    # depo: oval kesit
    bm = mk.new()
    x0, x1 = -3.70, L - 2.15
    H = []
    a, b, zc = 1.20, .80, 2.05
    n = 48
    for x, k in ((x0, .0), (x0 + .02, .55), (x0 + .07, .86), (x0 + .16, .97), (x0 + .28, 1), (x1 - .28, 1), (x1 - .16, .97), (x1 - .07, .86), (x1 - .02, .55), (x1, .0)):
        k = max(k, .02)
        P = []
        for i in range(n):
            t = TAU * i / n
            c, s = math.cos(t), math.sin(t)
            u = math.copysign(abs(c) ** .8, c) * a * k
            v = math.copysign(abs(s) ** .8, s) * b * k
            P.append(Vector((x, u, zc + v)))
        H.append(P)
    mk.ring_loft(bm, H)
    nesne('depo', bm, 'haki', keskin=40)
    for x in (x0 + .5, -1.9, -.6, x1 - .5):
        bm = mk.new()
        R = []
        for i in range(n + 1):
            t = TAU * i / n
            c, s = math.cos(t), math.sin(t)
            R.append((x, math.copysign(abs(c) ** .8, c) * (a + .01), zc + math.copysign(abs(s) ** .8, s) * (b + .01)))
        boru('kusak', R[:-1] + [R[0]], .02, 'hakik', 6)
    # üstte yürüme yolu, kapaklar, korkuluk
    kutu('yol', ((x0 + x1) / 2, 0, 2.87), (x1 - x0 - .7, .62, .04), 'siyah', .008)
    for x in (-2.7, -1.2, .3):
        silindir('kapak', (x, 0, 2.88), (x, 0, 2.97), .25, 'hakik', 36, .02)
        silindir('kapakust', (x, 0, 2.97), (x, 0, 3.0), .17, 'celik', 32, .01)
    for s in (1, -1):
        boru('korkuluk', [(x0 + .4, s * .36, 2.88), (x0 + .4, s * .36, 3.10), (x1 - .4, s * .36, 3.10), (x1 - .4, s * .36, 2.88)], .016, 'siyah')
        kutu('sandik', (-.35, s * .98, 1.02), (1.15, .46, .50), 'hakik', .025)
        kutu('camurluk', (-2.2, s * 1.02, 1.28), (2.5, .42, .05), 'siyah', .015)
        kutu('stop', (x0 + .06, s * .95, 1.0), (.05, .30, .11), 'stop', .015)
    G = None
    kutu('uyari', (x0 - .005, 0, 1.95), (.03, .46, .30), 'sinyal', .01)
    boru('merdiven', [(x0 - .03, .42, 1.0), (x0 - .03, .42, 2.7), (x0 + .25, .36, 3.0)], .016, 'siyah')
    boru('merdiven', [(x0 - .03, .72, 1.0), (x0 - .03, .72, 2.55), (x0 + .25, .60, 2.85)], .016, 'siyah')


def cekici():
    """Çekici ve alçak dorse"""
    L = 4.9
    kabin(L, uzun=2.25)
    sasi(.35, L - .3)
    for x in (L - 1.02, 1.95, .80):
        dingil(x)
    silindir('tabla', (1.40, 0, 1.10), (1.40, 0, 1.24), .42, 'siyah', 36, .02)
    teker_y = 1.02
    # dorse: kuğu boynu + düz taban
    P = [(2.15, 1.30), (2.15, 1.52), (.45, 1.52), (.02, 1.02), (-4.55, 1.02), (-4.95, .62), (-4.95, .50), (-4.45, .72), (.10, .72), (.55, 1.30)]
    levha('dorse', P, 'y', -1.30, 1.30, 'haki', .025)
    for y in (-.95, -.32, .32, .95):
        kutu('tahta', (-2.1, y, 1.03), (4.4, .50, .035), 'ahsap', .008)
    for x in (-2.35, -3.25, -4.15):
        for s in (1, -1):
            teker(x, s * 1.08, .40, .36, 'hakijant', .52, kol=8)
    for s in (1, -1):
        kutu('kenar', (-2.1, s * 1.31, .90), (4.3, .05, .14), 'hakik', .012)
        kutu('stop', (-4.9, s * 1.05, .60), (.06, .30, .10), 'stop', .012)
        for x in (-.4, -1.5, -2.6, -3.7):
            kutu('halka', (x, s * 1.34, .95), (.10, .04, .08), 'celik', .01)
        # arka rampalar (kalkık)
        m = Matrix.Rotation(math.radians(-62), 4, 'Y')
        kutu('rampa', (-5.02, s * .82, 1.36), (1.35, .62, .08), 'hakik', .015, m)
        for k in range(5):
            d = m.to_3x3() @ Vector((-.5 + .25 * k, 0, .06))
            kutu('rampacubuk', Vector((-5.02, s * .82, 1.36)) + d, (.04, .60, .04), 'celik', .006, m)
    silindir('egzoz', (L - 2.45, .98, 1.10), (L - 2.45, .98, 2.72), .075, 'celik', 20, .01)
    kutu('vinc', (L - 2.52, -.25, 1.62), (.42, 1.1, .70), 'hakik', .03)
    silindir('tambur', (L - 2.52, -.75, 2.05), (L - 2.52, .25, 2.05), .16, 'celik', 28, .01)


def unimog():
    """Kısa burunlu hafif taktik kamyon: 5,3 m"""
    L = 2.65
    w = 1.10
    K = [
        kesit(L, .82, 1.18, 1.42, .70, .76, .70, .05, .01),
        kesit(L - .04, .78, 1.28, 1.52, .80, .86, .78, .05, .02),
        kesit(L - .55, .76, 1.50, 1.66, .92, .97, .86, .06, .02),
        kesit(L - .62, .76, 1.56, 1.70, .98, 1.02, .90, .05, .01),
        kesit(L - .92, .76, 1.62, 2.34, 1.02, w, .94, .08, .02),
        kesit(L - 1.06, .76, 1.62, 2.48, 1.02, w, .94, .10, .02),
        kesit(L - 1.72, .76, 1.62, 2.52, 1.02, w, .94, .10, .02),
        kesit(L - 1.84, .76, 1.62, 2.52, 1.02, w, .94, .10, .02),
        kesit(L - 1.98, .80, 1.62, 2.44, .98, 1.05, .90, .08, .0),
    ]
    G = Govde('unimog', K, 'haki', [(3, 4, ONC, .05), (4, 6, YAN, .07)], keskin=26, kemer=[(L - .95, .58, .70, .62)])
    G.bitir(.012)
    levha('tampon', [(L - .02, .68), (L + .18, .74), (L + .18, .98), (L - .02, 1.02)], 'y', -1.02, 1.02, 'hakik', .025)
    p = G.on(0, 1.25, 1, .01)
    kutu('izgara', (p.x, 0, 1.22), (.05, .66, .30), 'siyah', .02)
    for s in (1, -1):
        silindir('far', (L - .01, s * .62, 1.24), (L + .045, s * .62, 1.24), .105, 'far', 28, .01)
        silindir('sinyal', (L + .17, s * .85, .86), (L + .205, s * .85, .86), .05, 'sinyal', 20, .006)
        kutu('kol', G.yan(L - 1.60, 1.46, s, .015), (.16, .03, .04), 'siyah', .008)
    ayna('ayna', (L - 1.0, 1.06, 1.85), (.06, .18, .34), 'siyah', .14)
    silecek(G, L - .66, .62, L - .84, .12)
    silecek(G, L - .66, -.12, L - .84, -.62)
    G.cizgi([(L - 1.02, 1.0), (L - 1.02, 1.58)], .007)
    G.cizgi([(L - 1.80, 1.0), (L - 1.80, 2.36)], .007)
    sasi(-2.55, L - .3, .86)
    for x in (L - .95, -1.55):
        dingil(x, .58, .36, .90)
    x0, x1 = -2.62, L - 2.14
    kasa(x0, x1, 1.10, 1.14, .44)
    branda('branda', x0 + .01, x1 - .01, 1.06, 1.60, 2.62, 'branda', 4, .10)
    yanlar(-.75, .05, 1)
    yanlar(-.75, .05, -1, False)
    silindir('egzoz', (L - 2.05, .92, 1.1), (L - 2.05, .92, 2.5), .055, 'celik', 18, .01)


def kurtarici():
    """Tekerlekli kurtarıcı: vinç bomu, makara, tepe lambası"""
    L = 3.85
    kabin(L)
    sasi(-3.75, L - .3)
    for x in (L - 1.02, -1.55, -2.85):
        dingil(x)
    kutu('doseme', (-1.1, 0, 1.24), (5.0, 2.44, .10), 'hakik', .015)
    for s in (1, -1):
        for i in range(4):
            kutu('dolap', (1.02 - .95 * i, s * .98, 1.62), (.88, .50, .66), 'haki', .03)
            kutu('dolapkol', (1.02 - .95 * i, s * 1.235, 1.78), (.16, .02, .04), 'siyah', .006)
        kutu('stop', (-3.62, s * 1.0, 1.05), (.05, .30, .11), 'stop', .015)
        kutu('ayak', (-3.35, s * 1.18, .82), (.24, .20, .74), 'hakik', .025)
    silindir('kule', (.55, 0, 1.28), (.55, 0, 2.05), .44, 'hakik', 40, .03)
    bm = mk.new()
    mk.beam(bm, (.85, 0, 2.28), (-3.55, 0, 2.86), .44, .46)
    nesne('bom', bm, 'haki', .03)
    bm = mk.new()
    mk.beam(bm, (-3.3, 0, 2.83), (-4.05, 0, 2.93), .30, .32)
    nesne('bomic', bm, 'sinyal', .02)
    silindir('makara', (-4.05, -.20, 2.90), (-4.05, .20, 2.90), .17, 'celik', 28, .012)
    boru('halat', [(-4.18, 0, 2.90), (-4.18, 0, 1.75)], .014, 'siyah')
    boru('kanca', [(-4.18, 0, 1.75), (-4.18, 0, 1.60), (-4.10, 0, 1.50), (-4.02, 0, 1.58)], .04, 'sinyal')
    silindir('piston', (.35, .0, 1.75), (-1.0, .0, 2.35), .09, 'krom', 20)
    for s in (1, -1):
        silindir('cekictambur', (-.55, s * .28, 1.50), (-.55, s * .62, 1.50), .22, 'celik', 30, .01)
    kutu('lambalik', (L - 1.72, 0, 2.84), (.14, 1.5, .05), 'siyah', .01)
    for s in (1, -1):
        silindir('tepe', (L - 1.72, s * .62, 2.86), (L - 1.72, s * .62, 3.02), .085, 'sinyal', 24, .02)
    silindir('egzoz', (L - 2.18, .98, 1.10), (L - 2.18, .98, 2.72), .075, 'celik', 20, .01)


# ───────────── zırhlılar ─────────────
def zirhli():
    """Mayına karşı korumalı 4x4 zırhlı: yüksek gövde, küçük camlar, kulecik"""
    L = 3.25
    w = 1.20
    K = [
        kesit(L, .98, 1.26, 1.50, .88, .96, .90, .03, .0),
        kesit(L - .05, .90, 1.38, 1.62, .96, 1.04, .96, .03, .0),
        kesit(L - .95, .86, 1.62, 1.84, 1.06, 1.14, 1.02, .03, .0),
        kesit(L - 1.10, .86, 1.72, 1.90, 1.08, 1.16, 1.04, .03, .0),
        kesit(L - 1.48, .86, 1.86, 2.58, 1.08, w, 1.02, .04, .0),
        kesit(L - 1.60, .86, 1.86, 2.68, 1.08, w, 1.02, .04, .0),
        kesit(L - 2.28, .86, 1.86, 2.70, 1.08, w, 1.02, .04, .0),
        kesit(L - 2.42, .86, 1.86, 2.70, 1.08, w, 1.02, .04, .0),
        kesit(L - 6.20, .86, 1.86, 2.70, 1.08, w, 1.02, .04, .0),
        kesit(L - 6.35, .92, 1.84, 2.62, 1.04, 1.14, .98, .04, .0),
    ]
    G = Govde('zirhli', K, 'haki', [(3, 4, ONC, .10), (5, 6, YAN, .10)], keskin=20, derin=.03, kemer=[(L - 1.12, .62, .78, .66), (-1.95, .62, .78, .66)])
    G.bitir(.014)
    for x in (L - 1.12, -1.95):
        dingil(x, .62, .40, .98)
    # ön cam ortası direği
    a, b = G.tepe(L - 1.14, 0, .0), G.tepe(L - 1.46, 0, .0)
    if a and b:
        bm = mk.new()
        mk.beam(bm, a, b, .10, .09)
        nesne('direk', bm, 'haki', .01)
    # yan küçük camlar ve atış yuvaları
    for s in (1, -1):
        for x in (L - 2.95, L - 3.85, L - 4.75, L - 5.60):
            p = G.yan(x, 2.18, s, .0)
            n = Vector((0, s, .22)).normalized()
            m = Matrix.Rotation(-s * math.atan(.22), 4, 'X')
            kutu('camkasa', p + n * .02, (.62, .06, .42), 'hakik', .02, m)
            kutu('cam', p + n * .055, (.46, .02, .27), 'cam', .01, m)
        G.cizgi([(L - 1.62, 1.0), (L - 1.62, 1.84)], .008, s=(s,))
        G.cizgi([(L - 2.36, 1.0), (L - 2.36, 2.60)], .008, s=(s,))
        silindir('far', (L - .03, s * .70, 1.30), (L + .035, s * .70, 1.30), .10, 'far', 26, .01)
        silindir('sinyal', (L - .03, s * .88, 1.36), (L + .02, s * .88, 1.36), .045, 'sinyal', 20, .006)
        kutu('sandik', (-.55, s * 1.12, 1.18), (1.05, .30, .46), 'hakik', .03)
        boru('basamak', [(L - 2.35, s * 1.12, .92), (L - 2.35, s * 1.22, .60), (L - 1.75, s * 1.22, .60), (L - 1.75, s * 1.12, .92)], .022, 'siyah')
        kutu('stop', (L - 6.36, s * .95, 1.25), (.05, .12, .22), 'stop', .012)
    ayna('ayna', (L - 1.38, 1.14, 2.10), (.07, .20, .34), 'siyah', .16)
    levha('tampon', [(L - .05, .74), (L + .20, .82), (L + .20, 1.06), (L - .05, 1.12)], 'y', -1.04, 1.04, 'hakik', .025)
    p = G.on(0, 1.35, 1, .01)
    kutu('izgara', (p.x, 0, 1.34), (.05, .95, .24), 'siyah', .02)
    kutu('motorizgara', (L - .62, 0, 1.765), (.44, .9, .03), 'siyah', .01, Matrix.Rotation(math.radians(13.5), 4, 'Y'))
    # kulecik
    silindir('halka', (L - 2.85, 0, 2.70), (L - 2.85, 0, 2.78), .56, 'hakik', 44, .015)
    for a in (-52, 0, 52):
        r = math.radians(a)
        m = Matrix.Rotation(r, 4, 'Z')
        kutu('kalkan', Vector((L - 2.85, 0, 2.98)) + m.to_3x3() @ Vector((.50, 0, 0)), (.05, .48, .42), 'haki', .012, m)
    kutu('mitralyoz', (L - 2.45, 0, 3.02), (.50, .12, .14), 'siyah', .02)
    silindir('namlu', (L - 2.25, 0, 3.03), (L - 1.45, 0, 3.05), .024, 'siyah', 14)
    for x in (L - 4.1, L - 5.2):
        for s in (1, -1):
            kutu('kapak', (x, s * .48, 2.72), (.66, .62, .05), 'hakik', .02)
    kutu('klima', (L - 5.95, 0, 2.80), (.55, 1.3, .18), 'hakik', .04)
    # arkada yedek teker
    bm = mk.new()
    mk.lathe(bm, [(.33, -.13), (.38, -.17), (.56, -.18), (.62, -.10), (.62, .10), (.56, .18), (.38, .17), (.33, .13)], (L - 6.56, .30, 1.65), (1, 0, 0), 48, close=True)
    nesne('yedek', bm, 'lastik')
    silindir('yedekjant', (L - 6.66, .30, 1.65), (L - 6.44, .30, 1.65), .33, 'hakijant', 32, .02)


def palet(x0, x1, y, en=.56, r=.40, n=6, yukari=.98, tr=.30):
    """Palet takımı: bant, yol tekerleri, tahrik. x0 arka, x1 ön; y: bandın ortası"""
    s = 1 if y > 0 else -1
    # bant yolu (yan kesit, saat yönünde)
    P = []
    zb = .02

    def yay(cx, cz, R, a0, a1, m=10):
        for i in range(m + 1):
            a = math.radians(a0 + (a1 - a0) * i / m)
            P.append((cx + R * math.cos(a), cz + R * math.sin(a)))

    yay(x1 - tr, yukari - tr, tr + .05, 90, -40, 12)  # ön avare
    yay(x1 - .95, zb + .36, .36, -50, -90, 5)
    yay(x0 + .95, zb + .36, .36, -90, -130, 5)
    yay(x0 + tr, yukari - tr, tr + .05, 220, 90, 12)
    # eşit aralıkla baklalar
    U = [0]
    Q = P + [P[0]]
    for a, b in zip(Q, Q[1:]):
        U.append(U[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    top = U[-1]
    N = int(top / .155)
    bm = mk.new()
    j = 0
    for i in range(N):
        d = top * i / N
        while U[j + 1] < d:
            j += 1
        t = (d - U[j]) / max(1e-6, U[j + 1] - U[j])
        a, b = Q[j], Q[j + 1]
        x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        ac = math.atan2(b[1] - a[1], b[0] - a[0])
        m = Matrix.Rotation(-ac, 4, 'Y')
        mk.box(bm, (x, y, z), (.135, en, .055), m)
        mk.box(bm, Vector((x, y, z)) + m.to_3x3() @ Vector((0, 0, .035 if False else -.0)), (.05, en * .96, .085), m)
    nesne('palet', bm, 'palet', .008)
    for i in range(n):
        x = x0 + .95 + (x1 - x0 - 1.9) * i / (n - 1)
        silindir('yolteker', (x, y - en * .36, zb + r + .03), (x, y + en * .36, zb + r + .03), r, 'lastik', 36, .02)
        silindir('yoljant', (x, y - s * en * .2, zb + r + .03), (x, y + s * (en * .36 + .012), zb + r + .03), r * .80, 'haki', 32, .03)
        silindir('gobek', (x, y, zb + r + .03), (x, y + s * (en * .36 + .05), zb + r + .03), r * .30, 'hakik', 20, .015)
    for x in (x1 - tr, x0 + tr):
        silindir('disli', (x, y - en * .34, yukari - tr), (x, y + en * .36, yukari - tr), tr - .0, 'hakik', 22, .02)


def tank():
    """Ana muharebe tankı"""
    w = 1.78
    L = 3.55
    for s in (1, -1):
        palet(-L, L - .05, s * 1.46, .62, .36, 7, 1.02, .32)
    # gövde
    levha('govde', [(-L + .05, .62), (-L - .02, 1.02), (-L + .10, 1.52), (1.9, 1.52), (L - .25, 1.18), (L + .02, .92), (L - .35, .52), (-L + .35, .52)], 'y', -1.12, 1.12, 'haki', .03)
    levha('ust', [(-L - .02, 1.20), (-L + .08, 1.54), (1.75, 1.54), (L + .0, 1.12), (L + .0, 1.02), (-L - .02, 1.02)], 'y', -w, w, 'haki', .025)
    # yan etekler
    for s in (1, -1):
        for i in range(6):
            x0 = -L + .30 + i * 1.10
            kutu('etek', (x0 + .53, s * (w + .015), 1.02 if i < 5 else 1.0), (1.06, .05, .58 if i > 3 else .46), 'haki', .012)
        silindir('far', (L - .30, s * 1.15, 1.26), (L - .20, s * 1.15, 1.24), .085, 'far', 22, .01)
        boru('farkoruma', [(L - .36, s * 1.30, 1.18), (L - .16, s * 1.30, 1.36), (L - .16, s * 1.0, 1.36), (L - .36, s * 1.0, 1.18)], .016, 'siyah')
        kutu('stop', (-L - .02, s * 1.45, 1.30), (.05, .20, .08), 'stop', .01)
        silindir('cekihalati', (-1.5, s * 1.62, 1.57), (1.4, s * 1.62, 1.57), .022, 'celik', 12)
        kutu('sandik', (-2.45, s * 1.56, 1.66), (1.2, .36, .20), 'hakik', .025)
    # motor ızgaraları
    for s in (1, -1):
        silindir('fan', (-2.55, s * .58, 1.545), (-2.55, s * .58, 1.575), .46, 'siyah', 44, .01)
        for a in range(8):
            m = Matrix.Rotation(TAU * a / 8, 4, 'Z')
            kutu('fancubuk', Vector((-2.55, s * .58, 1.585)) + m.to_3x3() @ Vector((.22, 0, 0)), (.44, .022, .015), 'hakik', .004, m)
    kutu('motorkapak', (-3.2, 0, 1.56), (.5, 2.0, .035), 'hakik', .012)
    silindir('surucu', (1.55, .55, 1.53), (1.55, .55, 1.58), .32, 'hakik', 36, .015)
    # kule
    P = [(1.62, .46), (1.62, -.46), (.95, -1.30), (-1.35, -1.38), (-2.05, -1.16), (-2.05, 1.16), (-1.35, 1.38), (.95, 1.30)]
    bm = mk.new()
    al = [Vector((x * .97, y * .97, 1.58)) for x, y in P]
    or_ = [Vector((x, y, 1.86)) for x, y in P]
    us = [Vector((x * .93 - .05, y * .86, 2.34 if x < 1.2 else 2.18)) for x, y in P]
    mk.ring_loft(bm, [al, or_, us])
    nesne('kule', bm, 'haki', .025, 20)
    silindir('kulehalka', (-.2, 0, 1.52), (-.2, 0, 1.60), 1.12, 'siyah', 52)
    # top
    kutu('kalkan', (1.66, 0, 1.94), (.34, .80, .42), 'hakik', .05)
    silindir('namlu', (1.6, 0, 1.96), (5.35, 0, 2.02), .088, 'haki', 28, .006, r1=.070)
    silindir('duman', (3.15, 0, 1.984), (3.75, 0, 1.993), .125, 'hakik', 28, .02)
    silindir('agiz', (5.28, 0, 2.018), (5.42, 0, 2.021), .088, 'siyah', 24, .008)
    # kapaklar, periskop, mitralyöz, arka sepet
    silindir('kapak', (-.35, -.55, 2.33), (-.35, -.55, 2.43), .36, 'hakik', 40, .02)
    silindir('kapakust', (-.35, -.55, 2.43), (-.35, -.55, 2.47), .27, 'haki', 36, .015)
    for a in range(8):
        r = TAU * a / 8
        kutu('periskop', (-.35 + .33 * math.cos(r), -.55 + .33 * math.sin(r), 2.44), (.07, .10, .07), 'cam', .01, Matrix.Rotation(r, 4, 'Z'))
    silindir('kapak2', (-.45, .55, 2.33), (-.45, .55, 2.40), .32, 'hakik', 40, .02)
    kutu('nisan', (.62, -.62, 2.42), (.42, .34, .26), 'hakik', .03)
    kutu('nisancam', (.84, -.62, 2.43), (.02, .24, .15), 'cam', .008)
    kutu('mitralyoz', (.05, .55, 2.60), (.46, .10, .12), 'siyah', .015)
    silindir('mitnamlu', (.25, .55, 2.61), (1.02, .55, 2.63), .020, 'siyah', 12)
    for s in (1, -1):
        for i in range(4):
            silindir('sis', (.35 - .17 * i, s * 1.22, 2.08), (.47 - .17 * i, s * 1.40, 2.20), .045, 'hakik', 16, .006)
        boru('sepet', [(-1.95, s * 1.05, 1.80), (-2.48, s * 1.0, 1.80), (-2.48, s * 1.0, 2.20), (-1.95, s * 1.02, 2.24)], .018, 'siyah')
    for z in (1.80, 2.0, 2.20):
        boru('sepet', [(-2.48, -1.0, z), (-2.48, 1.0, z)], .016, 'siyah')
    kutu('yuk', (-2.25, .35, 1.98), (.38, .9, .32), 'branda', .07)
    kutu('yuk', (-2.25, -.55, 1.96), (.38, .7, .28), 'hakik', .05)
    for s in (1, -1):
        boru('anten', [(-1.7, s * .8, 2.32), (-1.75, s * .82, 3.0)], .010, 'siyah', 6)


def zpt():
    """Paletli zırhlı personel taşıyıcı"""
    L = 2.65
    w = 1.36
    for s in (1, -1):
        palet(-L + .05, L - .15, s * 1.12, .46, .32, 5, .96, .28)
    levha('govde', [(-L, .58), (-L - .02, 1.90), (1.33, 1.90), (L - .05, 1.28), (L + .02, .95), (L - .45, .48), (-L + .25, .48)], 'y', -.86, .86, 'haki', .03)
    levha('ust', [(-L - .03, 1.02), (-L - .03, 1.72), (-L + .02, 1.95), (1.35, 1.95), (L - .10, 1.24), (L - .02, 1.02)], 'y', -w, w, 'haki', .035)
    for s in (1, -1):
        for i in range(4):
            kutu('ekzirh', (-L + .62 + 1.02 * i, s * (w + .02), 1.50), (.96, .05, .62), 'hakik', .015)
        kutu('etek', (-.1, s * (w + .005), .98), (4.9, .03, .20), 'siyah', .008)
        silindir('far', (L - .42, s * .98, 1.36), (L - .30, s * .98, 1.33), .085, 'far', 22, .01)
        boru('farkoruma', [(L - .52, s * 1.12, 1.26), (L - .28, s * 1.12, 1.48), (L - .28, s * .84, 1.48), (L - .52, s * .84, 1.26)], .015, 'siyah')
        kutu('stop', (-L - .04, s * 1.18, 1.62), (.05, .14, .08), 'stop', .01)
    # ön eğimde motor kapağı ve dalga kıran
    m = Matrix.Rotation(math.radians(30.5), 4, 'Y')
    kutu('motorkapak', (1.86, -.42, 1.70), (.92, 1.05, .04), 'hakik', .012, m)
    kutu('dalgakiran', (L - .18, 0, 1.06), (.05, 2.3, .34), 'hakik', .015, Matrix.Rotation(math.radians(-18), 4, 'Y'))
    silindir('surucu', (1.05, .62, 1.94), (1.05, .62, 2.01), .30, 'hakik', 36, .015)
    for a in (-50, 0, 50):
        r = math.radians(a)
        kutu('periskop', (1.05 + .36 * math.cos(r), .62 + .36 * math.sin(r), 2.0), (.07, .13, .08), 'cam', .01, Matrix.Rotation(r, 4, 'Z'))
    # kule
    silindir('kulehalka', (.05, -.12, 1.94), (.05, -.12, 2.02), .66, 'hakik', 48, .015)
    bm = mk.new()
    P = [(.62, .32), (.62, -.32), (.30, -.60), (-.45, -.60), (-.62, -.40), (-.62, .40), (-.45, .60), (.30, .60)]
    a = [Vector((x + .05, y - .12, 2.02)) for x, y in P]
    b = [Vector((x * .86 + .03, y * .84 - .12, 2.42)) for x, y in P]
    mk.ring_loft(bm, [a, b])
    nesne('kule', bm, 'haki', .02, 20)
    silindir('namlu', (.60, -.12, 2.20), (2.05, -.12, 2.26), .036, 'siyah', 18, .004)
    silindir('agiz', (1.98, -.12, 2.257), (2.12, -.12, 2.263), .052, 'siyah', 18, .004)
    silindir('kulekapak', (-.10, -.12, 2.42), (-.10, -.12, 2.48), .30, 'hakik', 36, .015)
    for s in (1, -1):
        for i in range(3):
            silindir('sis', (.10 - .15 * i, -.12 + s * .55, 2.20), (.20 - .15 * i, -.12 + s * .70, 2.32), .040, 'hakik', 14, .005)
    # üst kapak ve arka
    kutu('ustkapak', (-1.55, 0, 1.965), (1.35, 1.25, .04), 'hakik', .015)
    boru('menfez', [(-1.55, 0, 1.97), (-1.55, 0, 2.06)], .14, 'hakik', 24)
    kutu('rampa', (-L - .05, 0, 1.22), (.06, 1.55, 1.25), 'hakik', .03)
    boru('anten', [(-2.3, 1.1, 1.95), (-2.35, 1.12, 2.7)], .010, 'siyah', 6)


def topcu():
    """Kundağı motorlu obüs: arkada büyük kule, uzun namlu"""
    w = 1.72
    L = 3.45
    for s in (1, -1):
        palet(-L, L - .1, s * 1.42, .58, .35, 6, 1.0, .32)
    levha('govde', [(-L + .02, .58), (-L - .01, 1.46), (.9, 1.46), (L - .15, 1.16), (L + .02, .92), (L - .4, .50), (-L + .3, .50)], 'y', -1.10, 1.10, 'haki', .03)
    levha('ust', [(-L - .02, 1.02), (-L - .02, 1.50), (.9, 1.50), (L - .05, 1.10), (L - .05, 1.02)], 'y', -w, w, 'haki', .03)
    for s in (1, -1):
        kutu('etek', (-.1, s * (w + .012), .96), (6.3, .04, .30), 'hakik', .012)
        silindir('far', (L - .32, s * 1.22, 1.26), (L - .21, s * 1.22, 1.23), .085, 'far', 22, .01)
        kutu('stop', (-L - .03, s * 1.35, 1.36), (.05, .2, .08), 'stop', .01)
    m = Matrix.Rotation(math.radians(9.5), 4, 'Y')
    kutu('motorkapak', (1.95, -.45, 1.385), (1.3, 1.25, .04), 'siyah', .012, m)
    for i in range(5):
        kutu('izgara', (1.45 + .25 * i, -.45, 1.49 - .042 * i), (.05, 1.2, .025), 'hakik', .006, m)
    silindir('surucu', (1.5, .72, 1.47), (1.5, .72, 1.53), .30, 'hakik', 36, .015)
    # büyük kule
    P = [(.92, .62), (.92, -.62), (.42, -1.46), (-3.05, -1.52), (-3.30, -1.36), (-3.30, 1.36), (-3.05, 1.52), (.42, 1.46)]
    bm = mk.new()
    a = [Vector((x, y, 1.56)) for x, y in P]
    b = [Vector((x * (1.0 if x < 0 else .96), y, 2.20)) for x, y in P]
    c = [Vector((x * (.985 if x < 0 else .55), y * .84, 2.86)) for x, y in P]
    mk.ring_loft(bm, [a, b, c])
    nesne('kule', bm, 'haki', .03, 20)
    kutu('kalkan', (.92, 0, 2.05), (.5, .86, .66), 'hakik', .06)
    silindir('namlu', (1.0, 0, 2.10), (5.0, 0, 2.42), .115, 'haki', 28, .006, r1=.090)
    silindir('duman', (2.75, 0, 2.24), (3.35, 0, 2.288), .165, 'hakik', 28, .02)
    silindir('agizlik', (4.95, 0, 2.416), (5.40, 0, 2.452), .155, 'hakik', 26, .03)
    kutu('destek', (2.95, 0, 1.72), (.12, .55, .9), 'hakik', .02, Matrix.Rotation(math.radians(-12), 4, 'Y'))
    silindir('kapak', (-.65, -.72, 2.85), (-.65, -.72, 2.94), .36, 'hakik', 40, .02)
    silindir('kapak2', (-.65, .72, 2.85), (-.65, .72, 2.91), .33, 'hakik', 40, .02)
    kutu('mitralyoz', (-.25, -.72, 3.08), (.46, .10, .12), 'siyah', .015)
    silindir('mitnamlu', (-.05, -.72, 3.09), (.72, -.72, 3.11), .020, 'siyah', 12)
    kutu('nisan', (.05, .55, 2.92), (.36, .30, .18), 'hakik', .03)
    kutu('sandik', (-2.4, 0, 2.90), (1.2, 1.7, .08), 'hakik', .02)
    for s in (1, -1):
        kutu('yandolap', (-2.2, s * 1.50, 2.0), (1.5, .14, .5), 'hakik', .03, Matrix.Rotation(-s * .0, 4, 'X'))
        for i in range(4):
            silindir('sis', (.30 - .17 * i, s * 1.38, 2.36), (.42 - .17 * i, s * 1.55, 2.48), .045, 'hakik', 16, .006)
    boru('anten', [(-2.9, 1.1, 2.86), (-2.95, 1.12, 3.5)], .010, 'siyah', 6)


MODEL = {
    'kamyon': kamyon,
    'tanker': tanker,
    'cekici': cekici,
    'unimog': unimog,
    'kurtarici': kurtarici,
    'zirhli': zirhli,
    'zpt': zpt,
    'tank': tank,
    'topcu': topcu,
}
