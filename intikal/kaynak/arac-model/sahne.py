# Alacakaranlıkta yolda konvoy (giriş ekranının görseli). Koş: uret.py sahne.py <çıkış.png> [en] [boy] [örnek] [ip]
import sys, math, random
import bpy, bmesh
import takim as T
from takim import *
import modeller as M
import askeri  # MODEL'e askerî araçları ekler
from mathutils import Vector, noise

A = sys.argv[sys.argv.index('--') + 1:]
CIK, EN, BOY = A[0], int(A[1]) if len(A) > 1 else 720, int(A[2]) if len(A) > 2 else 480
ORNEK, IP = int(A[3]) if len(A) > 3 else 24, int(A[4]) if len(A) > 4 else 2
DIZI = (A[5] if len(A) > 5 else 'zirhli,kamyon,otobus,ambulans,tanker,kamyon').split(',')

T.sifirla()
T.boya('kabartma', tuple(c * .8 for c in BEYAZ), .4, vernik=.4)
T.boya('klimabeyaz', tuple(c * .85 for c in BEYAZ), .45)
T.boya('hakiserit', (0.10, 0.125, 0.05), .5)
T.boya('hakijant', HAKI, .55)
T.boya('palet', (0.035, 0.034, 0.032), .6, metal=.35, oynama=.3, olcek=14)
T.boya('ahsap', (0.16, 0.105, 0.055), .85, oynama=.25, olcek=5)
T.boya('far', (1.0, 0.86, 0.62), .1, isik=26)
sc = bpy.context.scene
X = 0
SERIT = -1.95
ark = bpy.data.collections.new('araclar')  # yalnız araçları aydınlatan ışık için
for i, ad in enumerate(DIZI):
    once = set(bpy.data.objects)
    M.MODEL[ad]()
    yeni = [o for o in bpy.data.objects if o not in once]
    lo = min((o.matrix_world @ Vector(c)).x for o in yeni if o.type == 'MESH' for c in o.bound_box)
    hi = max((o.matrix_world @ Vector(c)).x for o in yeni if o.type == 'MESH' for c in o.bound_box)
    k = bpy.data.objects.new('kok', None)
    sc.collection.objects.link(k)
    for o in yeni:
        if o.parent is None:
            o.parent = k
        if o.type == 'MESH':
            ark.objects.link(o)
    k.location = (X - hi, SERIT, 0)
    for s in (1, -1):
        L = bpy.data.lights.new('far', 'SPOT')
        L.energy, L.spot_size, L.spot_blend, L.color, L.shadow_soft_size = 900 if i == 0 else 420, math.radians(62), .8, (1, .84, .62), .09
        o = bpy.data.objects.new('far', L)
        sc.collection.objects.link(o)
        o.location = (X + .12, SERIT + s * .74, .95)
        o.rotation_euler = Vector((1, 0, -.10)).to_track_quat('-Z', 'Y').to_euler()
    X -= (hi - lo) + 9.5 + 1.5 * i


def duz(ad, renk, pur=.9, olcek=1.0, oynama=.25, kabart=0.0):
    return T.boya(ad, renk, pur, oynama=oynama, olcek=olcek, kabart=kabart)


asfalt = duz('asfalt', (0.030, 0.031, 0.034), .62, olcek=3.0, oynama=.22, kabart=.12)
cizgi = T.boya('yolcizgi', (0.72, 0.72, 0.68), .6)
toprak = duz('toprak', (0.150, 0.118, 0.052), .95, olcek=.30, oynama=.5, kabart=.5)

# arazi: yolun iki yanında düzgün, uzaklaştıkça dalgalı
bm = mk.new()
nx, ny = 150, 110
W = []
for i in range(nx + 1):
    x = 30 - 330 * (i / nx) ** 1.5
    r = []
    for j in range(ny + 1):
        t = (j / ny) * 2 - 1
        y = math.copysign(abs(t) ** 2.1, t) * 190
        u = max(0, abs(y) - 5.2)
        e = min(1, u / 60)
        e = e * e * (3 - 2 * e)
        z = -.16 * min(1, u / 2.0) + e * (noise.fractal(Vector((x * .012, y * .016, 3.1)), 1.0, 2.1, 5) * 9 + 4.5) + min(1, u / 4) * noise.noise(Vector((x * .5, y * .5, 1))) * .10
        r.append(bm.verts.new((x, y, z - .02)))
    W.append(r)
for a, b in zip(W, W[1:]):
    for j in range(ny):
        bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
nesne('arazi', bm, toprak, keskin=180)
# çalılar
random.seed(4)
cali = duz('cali', (0.085, 0.090, 0.036), .95, olcek=5, oynama=.4)
bm = mk.new()
for _ in range(900):
    x = 22 - 210 * random.random() ** 1.3
    y = random.choice((-1, 1)) * (5.4 + 60 * random.random() ** 2)
    if x > 9 and y < 0:
        continue
    b = .07 + .22 * random.random()
    for _ in range(5):
        h = Vector((x + random.uniform(-b, b), y + random.uniform(-b, b), .02))
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=b * random.uniform(.5, .9), matrix=__import__('mathutils').Matrix.Translation(h) @ __import__('mathutils').Matrix.Diagonal((1, 1, .75, 1)))
nesne('cali', bm, cali, keskin=180)
kutu('yol', (-130, 0, -.03), (330, 8.4, .06), asfalt, 0)
for s in (1, -1):
    kutu('kenar', (-130, s * 3.75, .004), (330, .14, .008), cizgi, 0)
for i in range(60):
    kutu('serit', (30 - i * 9, 0, .004), (4.0, .13, .008), cizgi, 0)


# uzakta sıra sıra dağlar (düz renk: pus rengi uzaklıkla açılır)
def dag(uz, taban, tepe, renk, ust, tohum, sik):
    m = bpy.data.materials.new('dag')
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    e = nt.nodes.new('ShaderNodeEmission')
    g = nt.nodes.new('ShaderNodeNewGeometry')
    s = nt.nodes.new('ShaderNodeSeparateXYZ')
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = taban, tepe
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.inputs[6].default_value, mx.inputs[7].default_value = (*renk, 1), (*ust, 1)
    nt.links.new(g.outputs['Position'], s.inputs[0])
    nt.links.new(s.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], mx.inputs[0])
    nt.links.new(mx.outputs[2], e.inputs['Color'])
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    bm = mk.new()
    on = None
    for i in range(260):
        a = math.radians(95 + 170 * i / 259)  # kameranın baktığı yarım daire
        x, y = uz * math.cos(a), uz * math.sin(a)
        n = noise.ridged_multi_fractal(Vector((a * sik, tohum, 0)), 1.0, 2.1, 6, 1.0, 2.0)
        z = taban + (tepe - taban) * max(.08, min(1, n * .42))
        p = bm.verts.new((x, y, -6)), bm.verts.new((x, y, z))
        if on:
            bm.faces.new((on[0], p[0], p[1], on[1]))
        on = p
    o = nesne('dag', bm, m, keskin=180)
    o.visible_diffuse = o.visible_glossy = o.visible_shadow = False


dag(520, 6, 58, (.17, .095, .075), (.050, .055, .095), 1.7, 3.2)
dag(900, 24, 128, (.40, .20, .125), (.105, .100, .165), 5.3, 2.5)
dag(1500, 60, 250, (.74, .38, .21), (.23, .19, .255), 9.1, 2.0)

# gökyüzü: ufukta sıcak, yukarıda lacivert
w = bpy.data.worlds.new('gok')
sc.world = w
nt = w.node_tree
bg = nt.nodes['Background']
g = nt.nodes.new('ShaderNodeTexCoord')
s = nt.nodes.new('ShaderNodeSeparateXYZ')
r = nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(g.outputs['Generated'], s.inputs[0])
nt.links.new(s.outputs['Z'], r.inputs['Fac'])
R = r.color_ramp
R.elements[0].position, R.elements[0].color = 0.0, (1.45, .74, .27, 1)
R.elements[1].position, R.elements[1].color = 1.0, (.010, .022, .060, 1)
for p, c in ((.045, (1.20, .62, .29, 1)), (.095, (.62, .40, .33, 1)), (.155, (.21, .215, .33, 1)), (.25, (.060, .095, .205, 1)), (.5, (.026, .048, .115, 1))):
    e = R.elements.new(p)
    e.color = c
nt.links.new(r.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = .95
# batan güneş: arkadan sol
L = bpy.data.lights.new('gunes', 'SUN')
L.energy, L.angle, L.color = 5.0, math.radians(3), (1, .66, .36)
o = bpy.data.objects.new('gunes', L)
sc.collection.objects.link(o)
o.rotation_euler = Vector((.60, .66, -.25)).to_track_quat('-Z', 'Y').to_euler()
# önden hafif mavi dolgu: araçların yüzü okunsun
L = bpy.data.lights.new('dolgu', 'AREA')
L.energy, L.size, L.color = 7500, 12, (.86, .92, 1)
o = bpy.data.objects.new('dolgu', L)
sc.collection.objects.link(o)
o.light_linking.receiver_collection = ark
o.location = (22, -17, 10)
o.rotation_euler = (Vector((-4, -2, 1.2)) - o.location).to_track_quat('-Z', 'Y').to_euler()

c = bpy.data.cameras.new('k')
ko = bpy.data.objects.new('k', c)
sc.collection.objects.link(ko)
sc.camera = ko
c.lens, c.sensor_width = 47, 36
ko.location = (12.6, -9.3, 1.85)
ko.rotation_euler = (Vector((-14.5, -2.6, 2.05)) - ko.location).to_track_quat('-Z', 'Y').to_euler()
c.dof.use_dof = False
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = ORNEK
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.render.threads_mode = 'FIXED'
sc.render.threads = IP
sc.render.resolution_x, sc.render.resolution_y = EN, BOY
sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Punchy'
sc.view_settings.exposure = .55
sc.render.filepath = CIK
bpy.ops.render.render(write_still=True)
print('çizildi')
