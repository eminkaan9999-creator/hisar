# HİSAR İNTİKAL araç takımı: kesitlerden örülen gövdeler, camlar, tekerler, ayrıntılar (bpy ile; uret.py yükler)
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

import mk  # açık kaynaklı (BSD-3) biçimleme yardımcıları

TAU = 2 * math.pi
# ───────────── renkler (doğrusal) ─────────────
HAKI = (0.072, 0.086, 0.038)
HAKI_KOYU = (0.045, 0.055, 0.026)
BRANDA = (0.105, 0.106, 0.055)
BEYAZ = (0.78, 0.80, 0.82)
GRAFIT = (0.030, 0.034, 0.042)
SIYAH = (0.012, 0.013, 0.014)
LASTIK = (0.016, 0.016, 0.017)
JANT = (0.33, 0.34, 0.36)
KIRMIZI = (0.55, 0.018, 0.015)
MAVI = (0.01, 0.06, 0.55)

_mat = {}


def sifirla():
    _mat.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'


def boya(ad, renk, pur=0.5, metal=0.0, vernik=0.0, oynama=0.0, kabart=0.0, olcek=6.0, isik=0.0):
    if ad in _mat:
        return _mat[ad]
    m = bpy.data.materials.new(ad)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*renk, 1)
    b.inputs['Roughness'].default_value = pur
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = vernik
    b.inputs['Coat Roughness'].default_value = 0.08
    if isik:
        b.inputs['Emission Color'].default_value = (*renk, 1)
        b.inputs['Emission Strength'].default_value = isik
    if oynama or kabart:
        k = nt.nodes.new('ShaderNodeTexCoord')
        g = nt.nodes.new('ShaderNodeTexNoise')
        g.inputs['Scale'].default_value = olcek
        g.inputs['Detail'].default_value = 6
        g.inputs['Roughness'].default_value = 0.6
        nt.links.new(k.outputs['Object'], g.inputs['Vector'])
        if oynama:
            r = nt.nodes.new('ShaderNodeValToRGB')
            r.color_ramp.elements[0].position = 0.3
            r.color_ramp.elements[1].position = 0.72
            r.color_ramp.elements[0].color = (*[c * (1 - oynama) for c in renk], 1)
            r.color_ramp.elements[1].color = (*[min(1, c * (1 + oynama)) for c in renk], 1)
            nt.links.new(g.outputs['Fac'], r.inputs['Fac'])
            nt.links.new(r.outputs['Color'], b.inputs['Base Color'])
        if kabart:
            h = nt.nodes.new('ShaderNodeBump')
            h.inputs['Strength'].default_value = kabart
            h.inputs['Distance'].default_value = 0.03
            nt.links.new(g.outputs['Fac'], h.inputs['Height'])
            nt.links.new(h.outputs['Normal'], b.inputs['Normal'])
    _mat[ad] = m
    return m


def hazir(ad):
    return {
        'haki': lambda: boya('haki', HAKI, 0.62, oynama=0.16, olcek=2.2),
        'hakik': lambda: boya('hakik', HAKI_KOYU, 0.7, oynama=0.15),
        'beyaz': lambda: boya('beyaz', BEYAZ, 0.35, vernik=0.6),
        'grafit': lambda: boya('grafit', GRAFIT, 0.35, metal=0.35, vernik=1.0),
        'cam': lambda: boya('cam', (0.012, 0.018, 0.024), 0.06, vernik=1.0),
        'siyah': lambda: boya('siyah', SIYAH, 0.55),
        'plastik': lambda: boya('plastik', (0.028, 0.030, 0.032), 0.6),
        'lastik': lambda: boya('lastik', LASTIK, 0.85, oynama=0.3, olcek=9),
        'jant': lambda: boya('jant', JANT, 0.35, metal=0.8),
        'krom': lambda: boya('krom', (0.7, 0.72, 0.74), 0.12, metal=1.0),
        'celik': lambda: boya('celik', (0.10, 0.10, 0.10), 0.5, metal=0.8, oynama=0.3, olcek=8),
        'far': lambda: boya('far', (0.86, 0.90, 0.94), 0.08, vernik=1.0),
        'stop': lambda: boya('stop', KIRMIZI, 0.2, vernik=1.0),
        'sinyal': lambda: boya('sinyal', (0.85, 0.25, 0.01), 0.2, vernik=1.0),
        'kirmizi': lambda: boya('kirmizi', KIRMIZI, 0.4, vernik=0.5),
        'mavi': lambda: boya('mavi', MAVI, 0.15, vernik=1.0, isik=0.5),
        'branda': lambda: boya('branda', BRANDA, 0.9, oynama=0.14, kabart=0.35, olcek=5),
        'brandagri': lambda: boya('brandagri', (0.19, 0.20, 0.20), 0.85, oynama=0.10, kabart=0.3, olcek=5),
    }[ad]()


def nesne(ad, bm, mats, pah=None, keskin=35.0, parca=2):
    """bmesh → nesne; pah: kenar yumuşatma genişliği"""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(ad)
    bm.to_mesh(me)
    bm.free()
    for m in mats if isinstance(mats, (list, tuple)) else [mats]:
        me.materials.append(hazir(m) if isinstance(m, str) else m)
    o = bpy.data.objects.new(ad, me)
    bpy.context.scene.collection.objects.link(o)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(keskin))
    if pah:
        b = o.modifiers.new('pah', 'BEVEL')
        b.width = pah
        b.segments = parca
        b.limit_method = 'ANGLE'
        b.angle_limit = math.radians(38)
        b.harden_normals = True
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        w.keep_sharp = True
    return o


def kutu(ad, c, boy, mat, pah=0.02, don=None):
    bm = mk.new()
    mk.box(bm, c, boy, don)
    return nesne(ad, bm, mat, pah)


def levha(ad, poli, eksen, a0, a1, mat, pah=0.02):
    bm = mk.new()
    mk.prism(bm, poli, eksen, a0, a1)
    return nesne(ad, bm, mat, pah)


def boru(ad, yol, r, mat, kenar=10):
    bm = mk.new()
    mk.tube_path(bm, yol, r, kenar)
    return nesne(ad, bm, mat)


def silindir(ad, p0, p1, r, mat, kenar=32, pah=0.01, r1=None):
    bm = mk.new()
    mk.cyl(bm, p0, p1, r, kenar, r1=r1)
    return nesne(ad, bm, mat, pah)


# ───────────── tekerlek ─────────────
def teker(x, y, r, en, jant='jant', jr=0.62, dis=False, kol=5):
    """y > 0 sol; jant yüzü dışarı bakar. dis: arazi dişi"""
    s = 1 if y > 0 else -1
    bm = mk.new()
    p = []
    k = en / 2
    # lastik kesiti (yarıçap, eksen boyunca)
    for rr, zz in ((jr, -k * .78), (jr + .06, -k * .92), (.86, -k), (.95, -k * .93), (.99, -k * .78), (1.0, -k * .5), (1.0, k * .5), (.99, k * .78), (.95, k * .93), (.86, k), (jr + .06, k * .92), (jr, k * .78)):
        p.append((rr * r, zz))
    mk.lathe(bm, p, (x, y, r), (0, s, 0), 56, close=True)
    nesne('lastik', bm, 'lastik', keskin=50)
    if dis:
        bm = mk.new()
        n = 26
        for i in range(n):
            for yan in (-1, 1):
                a = TAU * (i + (0.5 if yan > 0 else 0)) / n
                m = Matrix.Translation((x, y + yan * k * .52, r)) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, 0, r * 1.0)) @ Matrix.Rotation(yan * .35, 4, 'Z')
                v = mk.box(bm, (0, 0, 0), (TAU * r / n * .58, k * .98, r * .05))
                for w in v:
                    w.co = m @ w.co
        nesne('dis', bm, 'lastik')
    # jant
    bm = mk.new()
    R = jr * r
    mk.lathe(bm, [(R * 1.02, -k * .5), (R * 1.02, k * .86), (R * .93, k * .88), (R * .88, k * .55), (R * .84, k * .34), (R * .30, k * .30), (R * .28, k * .46), (0.0005, k * .47)], (x, y, r), (0, s, 0), 48)
    nesne('jant', bm, jant, keskin=40)
    if kol:
        bm = mk.new()
        for i in range(kol):
            a = TAU * i / kol + .3
            c = (x + math.cos(a) * R * .57, y + s * k * .36, r + math.sin(a) * R * .57)
            mk.cyl(bm, Vector(c) - Vector((0, .002, 0)), Vector(c) + Vector((0, s * .006, 0)), R * .15, 14)
        nesne('janteli', bm, 'siyah')


# ───────────── kesitlerden gövde ─────────────
def kesit(x, zs, zb, zr, ws, wb, wr, r=0.09, tac=0.03):
    """Bir kesit halkası: zs etek, zb bel (cam altı), zr tavan · ws/wb/wr yarı genişlikler · r tavan kenarı yuvarlağı · tac tavan bombesi"""
    zm = zs + (zb - zs) * .55
    P = [(0, zs), (ws * .6, zs), (ws, zs + .015), (wb, zm), (wb * .985, zb), (wr, zr - r), (wr - r * .75, zr - r * .2), (wr * .5, zr + tac * .7), (0, zr + tac)]
    return [Vector((x, y, z)) for y, z in P] + [Vector((x, -y, z)) for y, z in reversed(P[1:-1])]


YAN = {4, 11}  # belden tavana yan yüz (cam)
UST = {5, 6, 7, 8, 9, 10}  # tavan/kaput/ön cam yüzleri
ONC = {6, 7, 8, 9}


class Govde:
    def __init__(self, ad, K, mat, camlar=(), dipler=(), cerceve=0.035, derin=0.012, keskin=32.0, kemer=()):
        """K: kesit listesi (önden arkaya). camlar: [(kesit no başı, sonu, yüz kümesi)] · kemer: [(x, z, r, derinlik)] tekerlek yuvası"""
        bm = mk.new()
        V = [[bm.verts.new(p) for p in h] for h in K]
        n = len(K[0])
        F = {}
        for j, (a, b) in enumerate(zip(V, V[1:])):
            for i in range(n):
                k = (i + 1) % n
                f = bm.faces.new((a[i], b[i], b[k], a[k]))
                F[(j, i)] = f
        bm.faces.new(V[0])
        bm.faces.new(list(reversed(V[-1])))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        # camlar: her küme bir bütün olarak içeri alınır, çevresinde siyah fitil kalır
        for c in camlar:
            j0, j1, kume = c[:3]
            sol = [F[(j, i)] for j in range(j0, j1) for i in kume if i < 8]
            sag = [F[(j, i)] for j in range(j0, j1) for i in kume if i >= 8]
            gruplar = [sol + sag] if kume & {7, 8} else [g for g in (sol, sag) if g]
            for g in gruplar:
                g = [f for f in g if f.is_valid]
                r = bmesh.ops.inset_region(bm, faces=g, thickness=c[3] if len(c) > 3 else cerceve, depth=0, use_even_offset=True)
                r2 = bmesh.ops.inset_region(bm, faces=g, thickness=.012, depth=-derin, use_even_offset=True)
                for f in r2['faces']:
                    f.material_index = 2
                for f in g:
                    f.material_index = 1
        self.mats = [mat, 'cam', 'siyah']
        self.bvh = BVHTree.FromBMesh(bm)
        self.bm = bm
        self.ad = ad
        self.keskin = keskin
        for x, z, r, d in kemer:
            self._kemer(x, z, r, d)
        self.o = None

    def _kemer(self, x, z, r, d):
        """tekerlek yuvası: iki yandan silindirle oyulur"""
        ms = [hazir(m) if isinstance(m, str) else m for m in self.mats]

        def ob(bm, ad):
            me = bpy.data.meshes.new(ad)
            bm.to_mesh(me)
            for m in ms:
                me.materials.append(m)
            o = bpy.data.objects.new(ad, me)
            bpy.context.scene.collection.objects.link(o)
            return o

        h = ob(self.bm, 'hedef')
        K = []
        for s in (1, -1):
            b = mk.new()
            mk.cyl(b, (x, s * 3, z), (x, s * d, z), r, 48)
            for f in b.faces:
                f.material_index = 2
            bmesh.ops.recalc_face_normals(b, faces=b.faces)
            c = ob(b, 'oyuk')
            K.append(c)
            m = h.modifiers.new('b', 'BOOLEAN')
            m.operation = 'DIFFERENCE'
            m.solver = 'EXACT'
            m.object = c
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(h.evaluated_get(dg), depsgraph=dg)
        y = bmesh.new()
        y.from_mesh(me)
        for o in K + [h]:
            bpy.data.objects.remove(o)
        self.bm.free()
        self.bm = y

    def bitir(self, pah=None):
        self.o = nesne(self.ad, self.bm, self.mats, pah, self.keskin)
        return self.o

    def yan(self, x, z, s=1, dis=0.0):
        """gövdenin yan yüzünde bir nokta (ve dışa kaydırılmışı)"""
        p, n, *_ = self.bvh.ray_cast(Vector((x, s * 4, z)), Vector((0, -s, 0)))
        if p is None:
            return None
        return p + n * dis if n.y * s > 0 else p - n * dis

    def tepe(self, x, y, dis=0.0):
        p, n, *_ = self.bvh.ray_cast(Vector((x, y, 6)), Vector((0, 0, -1)))
        return None if p is None else p + (n if n.z > 0 else -n) * dis

    def on(self, y, z, s=1, dis=0.0):
        p, n, *_ = self.bvh.ray_cast(Vector((s * 9, y, z)), Vector((-s, 0, 0)))
        return None if p is None else p + (n if n.x * s > 0 else -n) * dis

    def cizgi(self, nok, r=0.005, mat='siyah', s=(1, -1)):
        """yan yüzeyi izleyen ince çizgi (kapı aralığı): nok = [(x, z)…]"""
        for k in s:
            P = []
            for a, b in zip(nok, nok[1:]):
                m = max(2, int(math.hypot(b[0] - a[0], b[1] - a[1]) / .08))
                for i in range(m):
                    t = i / m
                    q = self.yan(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, k, 0.0)
                    if q:
                        P.append(q)
            q = self.yan(*nok[-1], k, 0.0)
            if q:
                P.append(q)
            if len(P) > 1:
                boru('cizgi', P, r, mat, 6)

    def serit(self, x0, x1, z0, z1, mat, s=(1, -1), adim=.08, dis=.004, egim=0.0):
        """yan yüzeye yapışan boyalı şerit"""
        for k in s:
            bm = mk.new()
            n = max(2, int((x1 - x0) / adim))
            on = None
            for i in range(n + 1):
                x = x0 + (x1 - x0) * i / n
                S = []
                for j in range(4):
                    q = self.yan(x + egim * j / 3, z0 + (z1 - z0) * j / 3, k, dis)
                    S.append(bm.verts.new(q) if q else None)
                if on and all(S) and all(on):
                    for j in range(3):
                        bm.faces.new((on[j], S[j], S[j + 1], on[j + 1]))
                on = S
            nesne('serit', bm, mat)

    def tavanserit(self, x0, x1, y0, y1, mat, dis=.004, adim=.1):
        bm = mk.new()
        n = max(2, int(abs(x1 - x0) / adim))
        m = max(2, int(abs(y1 - y0) / adim))
        G = [[self.tepe(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m, dis) for j in range(m + 1)] for i in range(n + 1)]
        W = [[bm.verts.new(p) if p else None for p in r] for r in G]
        for i in range(n):
            for j in range(m):
                q = (W[i][j], W[i + 1][j], W[i + 1][j + 1], W[i][j + 1])
                if all(q):
                    bm.faces.new(q)
        nesne('tavanserit', bm, mat)


def ayna(ad, p, boy, mat='siyah', kol=.16):
    """dikiz aynası: p = gövdedeki kök (sol); iki yana konur"""
    for s in (1, -1):
        r = Vector((p[0], s * abs(p[1]), p[2]))
        u = r + Vector((.02, s * kol, .03))
        boru('aynakol', [r, u], .014, 'siyah', 8)
        kutu(ad, u + Vector((0, s * boy[1] / 2, boy[2] * .15)), boy, mat, .025)


def silecek(G, x0, y0, x1, y1):
    a, b = G.tepe(x0, y0, .012), G.tepe(x1, y1, .012)
    if a and b:
        boru('silecek', [a, b], .007, 'siyah', 6)


# ───────────── branda ─────────────
def branda(ad, x0, x1, w, z0, z1, mat='branda', kaburga=4, yay=.10, sark=.05, arka=True):
    """Kafesli branda: x0 arka, x1 ön; kaburgalar arasında bez hafif çöker"""
    bm = mk.new()
    nx = kaburga * 8
    H = []
    for i in range(nx + 1):
        t = i / nx
        x = x0 + (x1 - x0) * t
        f = abs(math.sin(math.pi * t * kaburga))  # kaburgada 0, ortada 1
        cok = .022 * f
        ic = .018 * f
        R = .17
        P = [(w + .004, z0 - .05)]
        for j in range(5):
            P.append((w - ic * math.sin(math.pi * (j + 1) / 6), z0 + (z1 - R - z0) * (j + 1) / 5))
        for j in range(1, 7):
            a = math.pi / 2 * j / 6
            P.append((w - R + R * math.cos(a) - ic * .5, z1 - R + R * math.sin(a) - cok * .5))
        for j in range(1, 7):
            u = j / 6
            P.append(((w - R) * (1 - u), z1 + yay * math.sin(math.pi / 2 * u) * .6 - cok))
        H.append([Vector((x, y, z)) for y, z in P] + [Vector((x, -y, z)) for y, z in reversed(P[:-1])])
    vs = [[bm.verts.new(p) for p in h] for h in H]
    n = len(H[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.faces.new(vs[0])
    bm.faces.new(list(reversed(vs[-1])))
    o = nesne(ad, bm, mat, keskin=50)
    return o


# ───────────── çekim ─────────────
def cek(cik, isler=('ust', 'capraz'), kat=1, ornek=24, ip=2, yon=(1.0, .82, .44), ek=None):
    sc = bpy.context.scene
    M = [o for o in bpy.data.objects if o.type == 'MESH']
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in M:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    w = bpy.data.worlds.new('g')
    sc.world = w
    bg = w.node_tree.nodes['Background'] if w.node_tree else None
    if bg is None:
        w.use_nodes = True
        bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.90, 0.95, 1, 1)
    bg.inputs['Strength'].default_value = 0.8
    ark = bpy.data.collections.new('arac')
    for o in M:
        ark.objects.link(o)

    def gunes(y, guc, aci, renk=(1, 0.96, 0.9)):
        L = bpy.data.lights.new('s', 'SUN')
        L.energy, L.angle, L.color = guc, math.radians(aci), renk
        o = bpy.data.objects.new('s', L)
        sc.collection.objects.link(o)
        o.rotation_euler = Vector(y).to_track_quat('-Z', 'Y').to_euler()
        o.light_linking.receiver_collection = ark  # güneş zemini aydınlatmaz: simge dönünce gölge yanlış yöne düşmesin

    bpy.ops.mesh.primitive_plane_add(size=80, location=((lo.x + hi.x) / 2, 0, 0))
    z = bpy.context.object
    z.is_shadow_catcher = True
    c = bpy.data.cameras.new('k')
    ko = bpy.data.objects.new('k', c)
    sc.collection.objects.link(ko)
    sc.camera = ko
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = ornek
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.render.film_transparent = True
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = ip
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.15
    ort = (lo + hi) / 2
    boy = hi.x - lo.x
    print('ölçü %.2f × %.2f × %.2f' % (boy, hi.y - lo.y, hi.z))
    for i in isler:
        for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
            bpy.data.objects.remove(o)
        z.hide_render = i == 'ust'  # üstten görünüşün gölgesi pak.py'de eklenir: yönsüz, dönünce bozulmaz
        if i == 'ust':
            gunes((-0.25, 0.12, -1), 2.8, 25)
            c.type = 'ORTHO'
            c.ortho_scale = boy * 1.10
            ko.location = (ort.x, 0, 30)
            ko.rotation_euler = (0, 0, -math.pi / 2)
            sc.render.resolution_x, sc.render.resolution_y = int(160 * kat), int(288 * kat)
        elif i == 'capraz':
            gunes((-0.75, -0.15, -0.9), 3.4, 8)
            gunes((0.2, -1, -0.35), 0.9, 20, (0.85, 0.92, 1))
            y = Vector(yon).normalized()
            c.type = 'PERSP'
            c.lens = 85
            c.sensor_width = 36
            # kadraj: köşeler sığsın
            ko.rotation_euler = (-y).to_track_quat('-Z', 'Y').to_euler()
            bpy.context.view_layer.update()
            R = ko.rotation_euler.to_matrix()
            d = 1.0
            kos = [Vector((a, b, e)) for a in (lo.x, hi.x) for b in (lo.y, hi.y) for e in (0, hi.z)]
            hx, hy = 36 / 2 / 85, 24 / 2 / 85
            for q in kos:
                v = R.transposed() @ (q - ort)
                d = max(d, v.z + abs(v.x) / (hx * .97), v.z + abs(v.y) / (hy * .97))
            ko.location = ort + y * d
            sc.render.resolution_x, sc.render.resolution_y = int(360 * kat), int(240 * kat)
        sc.render.filepath = cik + '-' + i + '.png'
        bpy.ops.render.render(write_still=True)
        print('çizildi', i)
        if i == 'capraz':  # yalnız aracın sınırı: gölge ondan ayrılıp hafifletilir (pak.py)
            z.hide_render = True
            sc.cycles.samples, sc.cycles.use_denoising = 12, False
            sc.render.filepath = cik + '-maske.png'
            bpy.ops.render.render(write_still=True)
            z.hide_render = False
            sc.cycles.samples, sc.cycles.use_denoising = ornek, True
