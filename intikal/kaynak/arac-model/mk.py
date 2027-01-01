"""Biçimleme yardımcıları (kutu, silindir, kesit örme, boru).

https://github.com/alexmaietta/terrestrial-mobility-assets deposunun families/mk.py dosyasından alındı; kullanılmayan işlevler çıkarıldı.
Yalnız resim üretirken koşar, uygulamayla gitmez. Lisansı (BSD-3-Clause):

Copyright (c) 2026, Alex Maietta

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
"""
import math

import bmesh
from mathutils import Matrix, Vector

TAU = 2 * math.pi


def new():
    return bmesh.new()


def _frame(d, hint=None):
    d = Vector(d).normalized()
    up = Vector(hint) if hint is not None else (Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0)))
    a = up.cross(d)
    if a.length < 1e-6:
        a = Vector((1, 0, 0)).cross(d)
    a.normalize()
    b = d.cross(a).normalized()
    return a, b, d


def frame_matrix(origin, x, y, z):
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = Vector(origin)
    return m


def _verts(bm, pts):
    return [bm.verts.new(Vector(p)) for p in pts]


def ring_loft(bm, rings, cap0=True, cap1=True, closed=True):
    vs = [_verts(bm, r) for r in rings]
    n = len(rings[0])
    m = n if closed else n - 1
    for a, b in zip(vs, vs[1:]):
        for i in range(m):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap0 and closed:
        bm.faces.new(list(reversed(vs[0])))
    if cap1 and closed:
        bm.faces.new(vs[-1])
    return vs


def box(bm, c, size, m=None):
    c = Vector(c)
    sx, sy, sz = (s / 2 for s in size)
    pts = [Vector((x * sx, y * sy, z * sz)) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    if m is not None:
        pts = [m.to_3x3() @ p for p in pts]
    v = _verts(bm, [c + p for p in pts])
    for q in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        bm.faces.new([v[i] for i in q])
    return v


def beam(bm, p0, p1, w, h, up=(0, 0, 1)):
    p0, p1 = Vector(p0), Vector(p1)
    d = (p1 - p0)
    L = d.length
    d.normalize()
    s = d.cross(Vector(up))
    if s.length < 1e-6:
        s = d.cross(Vector((0, 1, 0)))
    s.normalize()
    u = s.cross(d).normalized()
    return box(bm, (p0 + p1) / 2, (L, w, h), Matrix((d, s, u)).transposed().to_4x4())


def prism(bm, poly, axis, a0, a1, origin=(0, 0, 0)):
    o = Vector(origin)

    def p3(u, v, a):
        if axis == "y":
            return o + Vector((u, a, v))
        if axis == "x":
            return o + Vector((a, u, v))
        return o + Vector((u, v, a))
    r0 = [p3(u, v, a0) for u, v in poly]
    r1 = [p3(u, v, a1) for u, v in poly]
    area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    flip = (area < 0) != (axis == "y")
    if flip:
        r0, r1 = r0[::-1], r1[::-1]
    if a1 < a0:
        r0, r1 = r1, r0
    return ring_loft(bm, [r0, r1])


def cyl(bm, p0, p1, r, sides=24, r1=None, caps=True, hint=None, cap0=None):
    p0, p1 = Vector(p0), Vector(p1)
    a, b, d = _frame(p1 - p0, hint)
    r1 = r if r1 is None else r1
    rings = [[p + rr * (math.cos(t) * a + math.sin(t) * b) for t in (TAU * i / sides for i in range(sides))]
             for p, rr in ((p0, r), (p1, r1))]
    return ring_loft(bm, rings, caps if cap0 is None else cap0, caps)


def lathe(bm, profile, c, axis, sides=32, phase=0.0, close=False):
    a, b, d = _frame(axis)
    c = Vector(c)
    rings = []
    for r, z in profile:
        rings.append([c + d * z + max(r, 1e-5) * (math.cos(t) * a + math.sin(t) * b)
                      for t in (phase + TAU * i / sides for i in range(sides))])
    vs = ring_loft(bm, rings, False, False)
    if close:
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((vs[-1][i], vs[-1][j], vs[0][j], vs[0][i]))
    return vs


def tube_path(bm, pts, r, sides=12, closed=False, caps=True):
    pts = [Vector(p) for p in pts]
    n = len(pts)
    rings = []
    prev_a = None
    for i, p in enumerate(pts):
        if closed:
            t = (pts[(i + 1) % n] - pts[i - 1])
        else:
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        t.normalize()
        if prev_a is None:
            a, b, _ = _frame(t)
        else:
            a = (prev_a - t * prev_a.dot(t)).normalized()
            b = t.cross(a)
        prev_a = a
        rings.append([p + r * (math.cos(k * TAU / sides) * a + math.sin(k * TAU / sides) * b) for k in range(sides)])
    if closed:
        rings.append(rings[0])
        vs = [_verts(bm, rg) for rg in rings[:-1]]
        vs.append(vs[0])
        for A, B in zip(vs, vs[1:]):
            for k in range(sides):
                j = (k + 1) % sides
                bm.faces.new((A[k], A[j], B[j], B[k]))
        return vs
    return ring_loft(bm, rings, caps, caps)


def circle_pts(c, n, r, count, phase=0.0):
    a, b, _ = _frame(n)
    return [Vector(c) + r * (math.cos(phase + TAU * i / count) * a + math.sin(phase + TAU * i / count) * b) for i in range(count)]
