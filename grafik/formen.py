"""Grundformen, Stoffe und Stimmung für Geräte, Menschen, Welten und Geschichte.

Alles in Einheiten von stil.py: 1 = 100 Weltpixel. x rechts, z oben, vorne ist -y. Farben als sRGB-Hex.
Formen landen in der innersten offenen `gruppe`. Zufall immer über einen festen Startwert.
"""
import math
import random
import sys
from contextlib import contextmanager
from functools import cache
from pathlib import Path

import bpy  # vor bmesh, sonst fehlt das Modul
import bmesh
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import stil  # noqa: E402

LINIE = 0.017
ARBEIT = Path(__file__).resolve().parent.parent / "node_modules" / ".cache" / "grafik"
TAU = math.tau

_stimmung = {"dunst": None, "anteil": 0.0, "tinte": "#2a1d1c", "linie": 1.0}
_stoffe = {}
_eltern = []


# --- Szene ------------------------------------------------------------------------------------


def szene(proben=48):
    sc = stil.leer()
    sc.cycles.samples = proben
    sc.cycles.max_bounces = 1
    sc.cycles.transparent_max_bounces = 256
    sc.render.film_transparent = True
    _stoffe.clear()
    _eltern.clear()
    stimmung()
    return sc


def stimmung(dunst=None, anteil=0.0, tinte="#2a1d1c", linie=1.0):
    """Luftperspektive: mischt allen folgenden Stoffen `dunst` bei und färbt und verdünnt die Kontur."""
    _stimmung.update(dunst=dunst, anteil=anteil, tinte=tinte, linie=linie)


def F(hexwert):
    """sRGB-Hex nach linear."""
    h = hexwert.lstrip("#")
    werte = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(w / 12.92 if w <= 0.04045 else ((w + 0.055) / 1.055) ** 2.4 for w in werte)


def misch(a, b, t):
    """Mischt zwei Hex-Farben."""
    pa, pb = ([int(h.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)] for h in (a, b))
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(pa, pb))


@contextmanager
def gruppe(ort=(0, 0, 0), dreh=(0, 0, 0), groesse=1.0):
    """Alles im Block hängt an diesem Punkt. dreh in Grad."""
    e = bpy.data.objects.new("gruppe", None)
    bpy.context.scene.collection.objects.link(e)
    e.location = ort
    e.rotation_euler = [math.radians(w) for w in dreh]
    e.scale = (groesse,) * 3 if isinstance(groesse, (int, float)) else groesse
    if _eltern:
        e.parent = _eltern[-1]
    _eltern.append(e)
    try:
        yield e
    finally:
        _eltern.pop()


# --- Stoffe -----------------------------------------------------------------------------------


def stoff(farbe, schatten=0.66, licht=0.0, rausch=0.0, skala=6.0, muster=None, grenze=0.15, matt=False):
    """Comic-Material. licht: Aufhellung der Glanzstufe, rausch: unruhige Schattengrenze (Laub, Stein),
    muster: (art, farbe2, skala, ...) mit art aus flecken, streifen, ziegel, holz, karo, punkte.
    matt: ohne Schattierung (leuchtende Flächen, Gesichtszüge)."""
    s = _stimmung
    key = (farbe, schatten, licht, rausch, skala, muster, grenze, matt, s["dunst"], s["anteil"])
    if key in _stoffe:
        return _stoffe[key]
    m, n, l = stil._material(f"stoff_{farbe}")
    aus = n.new("ShaderNodeOutputMaterial")
    em = n.new("ShaderNodeEmission")
    l.new(em.outputs[0], aus.inputs[0])

    def mische(fac, a, b, art="MIX"):
        k = n.new("ShaderNodeMix")
        k.data_type = "RGBA"
        k.blend_type = art
        for sockel, wert in ((k.inputs[0], fac), (k.inputs[6], a), (k.inputs[7], b)):
            if isinstance(wert, (int, float)):
                sockel.default_value = wert
            elif isinstance(wert, tuple):
                sockel.default_value = (*wert, 1)
            else:
                l.new(wert, sockel)
        return k.outputs[2]

    def rechne(art, a, b):
        k = n.new("ShaderNodeMath")
        k.operation = art
        for i, w in enumerate((a, b)):
            if isinstance(w, (int, float)):
                k.inputs[i].default_value = w
            else:
                l.new(w, k.inputs[i])
        return k.outputs[0]

    basis = F(farbe)
    koord = n.new("ShaderNodeTexCoord").outputs["Object"]
    if muster:
        art, farbe2, mass = muster[:3]
        if art == "flecken":
            t = n.new("ShaderNodeTexNoise")
            t.inputs["Scale"].default_value = mass
            t.inputs["Detail"].default_value = 1
            l.new(koord, t.inputs["Vector"])
            maske = rechne("GREATER_THAN", t.outputs[0], muster[3] if len(muster) > 3 else 0.55)
        elif art in ("streifen", "holz", "karo"):
            achse = muster[3] if len(muster) > 3 else 0
            anteil = muster[4] if len(muster) > 4 else 0.5
            tr = n.new("ShaderNodeSeparateXYZ")
            l.new(koord, tr.inputs[0])
            wert = tr.outputs[achse]
            if art == "holz":
                t = n.new("ShaderNodeTexNoise")
                t.inputs["Scale"].default_value = 1.6
                l.new(koord, t.inputs["Vector"])
                wert = rechne("ADD", wert, rechne("MULTIPLY", t.outputs[0], 0.35))
            maske = rechne("LESS_THAN", rechne("PINGPONG", rechne("MULTIPLY", wert, mass), 1.0), anteil)
            if art == "karo":
                quer = rechne("LESS_THAN", rechne("PINGPONG", rechne("MULTIPLY", tr.outputs[2], mass), 1.0), anteil)
                maske = rechne("MULTIPLY", rechne("ADD", maske, quer), 0.5)
        elif art == "punkte":
            t = n.new("ShaderNodeTexVoronoi")
            t.inputs["Scale"].default_value = mass
            t.inputs["Randomness"].default_value = muster[3] if len(muster) > 3 else 0.2
            l.new(koord, t.inputs["Vector"])
            maske = rechne("LESS_THAN", t.outputs["Distance"], 0.28)
        else:
            raise ValueError(art)
        basis = mische(maske, basis, F(farbe2))

    if matt:
        farbe_aus = basis
    else:
        geo = n.new("ShaderNodeNewGeometry")
        d = n.new("ShaderNodeVectorMath")
        d.operation = "DOT_PRODUCT"
        d.inputs[1].default_value = stil.LICHT
        l.new(geo.outputs["Normal"], d.inputs[0])
        hell = d.outputs["Value"]
        if rausch:
            t = n.new("ShaderNodeTexNoise")
            t.inputs["Scale"].default_value = skala
            t.inputs["Detail"].default_value = 1.5
            l.new(koord, t.inputs["Vector"])
            hell = rechne("ADD", hell, rechne("MULTIPLY", rechne("SUBTRACT", t.outputs[0], 0.5), rausch * 2))
        # Schatten kippt leicht ins Kühle, das wirkt gemalt statt nur dunkler.
        dunkel = mische(1.0, basis, (schatten * 0.93, schatten * 0.95, min(1.0, schatten * 1.1)), "MULTIPLY")
        farbe_aus = mische(rechne("GREATER_THAN", hell, grenze), dunkel, basis)
        if licht:
            farbe_aus = mische(rechne("MULTIPLY", rechne("GREATER_THAN", hell, 0.86), licht), farbe_aus, (1.0, 0.98, 0.9))
    if s["dunst"] and s["anteil"]:
        farbe_aus = mische(s["anteil"], farbe_aus, F(s["dunst"]))
    if isinstance(farbe_aus, tuple):
        em.inputs[0].default_value = (*farbe_aus, 1)
    else:
        l.new(farbe_aus, em.inputs[0])
    _stoffe[key] = m
    return m


def durchsichtig(farbe, deckung):
    """Leuchtende, halb durchsichtige Fläche (Hitze, Glas, Dampf)."""
    key = ("d", farbe, deckung)
    if key in _stoffe:
        return _stoffe[key]
    m, n, l = stil._material("durchsichtig")
    aus, mix = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeMixShader")
    em, tr = n.new("ShaderNodeEmission"), n.new("ShaderNodeBsdfTransparent")
    em.inputs[0].default_value = (*F(farbe), 1)
    mix.inputs[0].default_value = deckung
    l.new(tr.outputs[0], mix.inputs[1])
    l.new(em.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], aus.inputs[0])
    _stoffe[key] = m
    return m


def verlauf(stufen):
    """Senkrechter Farbverlauf nach Welthöhe: [(z, hex), ...] aufsteigend. Für Himmel und Wände."""
    m, n, l = stil._material("verlauf")
    aus, em = n.new("ShaderNodeOutputMaterial"), n.new("ShaderNodeEmission")
    ramp, geo, tr, mr = (n.new(f"ShaderNode{t}") for t in ("ValToRGB", "NewGeometry", "SeparateXYZ", "MapRange"))
    unten, oben = stufen[0][0], stufen[-1][0]
    mr.inputs[1].default_value, mr.inputs[2].default_value = unten, oben
    e = ramp.color_ramp.elements
    while len(e) < len(stufen):
        e.new(0.5)
    for el, (z, f) in zip(e, stufen):
        el.position = (z - unten) / (oben - unten)
    for el, (z, f) in zip(e, stufen):
        el.color = (*F(f), 1)
    l.new(geo.outputs["Position"], tr.inputs[0])
    l.new(tr.outputs[2], mr.inputs[0])
    l.new(mr.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], em.inputs[0])
    l.new(em.outputs[0], aus.inputs[0])
    return m


def _tinte():
    farbe = _stimmung["tinte"]
    key = ("tinte", farbe)
    if key not in _stoffe:
        stil._tinte = None
        m = stil.tinte().copy()
        for k in m.node_tree.nodes:
            if k.type == "EMISSION":
                k.inputs[0].default_value = (*F(farbe), 1)
        _stoffe[key] = m
    return _stoffe[key]


# --- Formen -----------------------------------------------------------------------------------


def _objekt(netz, material, ort, dreh, linie, glatt=True, vor=()):
    """vor: [(modifier-typ, {werte})] vor der Kontur."""
    if isinstance(material, str):
        material = stoff(material)
    if isinstance(netz, bmesh.types.BMesh):
        bm, netz = netz, bpy.data.meshes.new("form")
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(netz)
        bm.free()
        if glatt:
            netz.shade_smooth()
    o = bpy.data.objects.new("form", netz)
    bpy.context.scene.collection.objects.link(o)
    o.location = ort
    o.rotation_euler = [math.radians(w) for w in dreh]
    if _eltern:
        o.parent = _eltern[-1]
    if not netz.materials:
        netz.materials.append(material)
        netz.materials.append(_tinte())
    for typ, werte in vor:
        mod = o.modifiers.new(typ, typ)
        for k, v in werte.items():
            setattr(mod, k, v)
    if linie is None:
        linie = LINIE
    linie *= _stimmung["linie"]
    if linie:
        k = o.modifiers.new("kontur", "SOLIDIFY")
        k.thickness = linie
        k.offset = 1
        k.use_flip_normals = True
        k.material_offset = 1
    return o


def kopie(o, ort, dreh=(0, 0, 0), groesse=1.0):
    """Verknüpfte Kopie samt Kontur, günstig für viele gleiche Teile."""
    k = o.copy()
    bpy.context.scene.collection.objects.link(k)
    k.parent = _eltern[-1] if _eltern else None
    k.location = ort
    k.rotation_euler = [math.radians(w) for w in dreh]
    k.scale = (groesse,) * 3 if isinstance(groesse, (int, float)) else groesse
    return k


def kugel(ort, radien, material, dreh=(0, 0, 0), linie=None, fein=1.0):
    if isinstance(radien, (int, float)):
        radien = (radien,) * 3
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=round(32 * fein), v_segments=round(18 * fein), radius=1)
    bmesh.ops.scale(bm, vec=radien, verts=bm.verts)
    return _objekt(bm, material, ort, dreh, linie)


def kiste(ort, masse, material, rund=0.03, dreh=(0, 0, 0), linie=None, unten=False):
    """Quader mit runden Kanten. ort ist die Mitte, mit unten=True die Mitte der Unterseite."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=masse, verts=bm.verts)
    if unten:
        bmesh.ops.translate(bm, vec=(0, 0, masse[2] / 2), verts=bm.verts)
    if rund:
        rund = min(rund, min(masse) * 0.49)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=rund, segments=4, profile=0.5, affect="EDGES")
    return _objekt(bm, material, ort, dreh, linie)


def drehform(profil, material, ort=(0, 0, 0), dreh=(0, 0, 0), linie=None, n=40, vor=()):
    """Rotationskörper aus [(radius, z), ...] von unten nach oben."""
    bm = bmesh.new()
    ringe = []
    for r, z in profil:
        if r < 1e-5:
            ringe.append([bm.verts.new((0, 0, z))])
        else:
            ringe.append([bm.verts.new((r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), z)) for i in range(n)])
    if len(ringe[0]) > 1:
        bm.faces.new(ringe[0])
    if len(ringe[-1]) > 1:
        bm.faces.new(ringe[-1])
    for a, b in zip(ringe, ringe[1:]):
        for i in range(n):
            j = (i + 1) % n
            ecken = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            ecken = list(dict.fromkeys(ecken))
            if len(ecken) > 2:
                bm.faces.new(ecken)
    return _objekt(bm, material, ort, dreh, linie, vor=vor)


def zylinder(ort, radius, hoehe, material, rund=0.015, radius2=None, dreh=(0, 0, 0), linie=None):
    """Stehend, ort ist die Mitte der Unterseite. radius2: oben."""
    r2 = radius if radius2 is None else radius2
    rund = min(rund, hoehe * 0.45, radius * 0.9, max(r2, 0.001) * 0.9)
    bogen = [k / 4 * math.pi / 2 for k in range(5)]
    profil = [(radius - rund + rund * math.sin(w), rund - rund * math.cos(w)) for w in bogen]
    profil += [(r2 - rund + rund * math.cos(w), hoehe - rund + rund * math.sin(w)) for w in bogen]
    return drehform(profil, material, ort, dreh, linie)


def ring(ort, radius, dicke, material, dreh=(0, 0, 0), linie=None):
    """Torus um die z-Achse."""
    bm = bmesh.new()
    n, k = 40, 12
    v = [
        [
            bm.verts.new(
                (
                    (radius + dicke * math.cos(TAU * j / k)) * math.cos(TAU * i / n),
                    (radius + dicke * math.cos(TAU * j / k)) * math.sin(TAU * i / n),
                    dicke * math.sin(TAU * j / k),
                )
            )
            for j in range(k)
        ]
        for i in range(n)
    ]
    for i in range(n):
        for j in range(k):
            bm.faces.new((v[i][j], v[(i + 1) % n][j], v[(i + 1) % n][(j + 1) % k], v[i][(j + 1) % k]))
    return _objekt(bm, material, ort, dreh, linie)


def _glaetten(punkte, radien, je):
    if len(punkte) < 3 or je < 2:
        return punkte, radien
    p = [2 * punkte[0] - punkte[1], *punkte, 2 * punkte[-1] - punkte[-2]]
    aus, r = [], []
    for i in range(1, len(p) - 2):
        for s in range(je):
            t = s / je
            a, b, c, d = p[i - 1 : i + 3]
            aus.append(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3)
            )
            r.append(radien[i - 1] + (radien[i] - radien[i - 1]) * t)
    return aus + [punkte[-1]], r + [radien[-1]]


def rohr(punkte, radius, material, ort=(0, 0, 0), dreh=(0, 0, 0), linie=None, je=8, n=16, spitz=False):
    """Schlauch durch die Punkte mit runden Enden. radius: Zahl oder Liste je Punkt. spitz: letztes Ende spitz."""
    punkte = [Vector(p) for p in punkte]
    radien = [radius] * len(punkte) if isinstance(radius, (int, float)) else list(radius)
    punkte, radien = _glaetten(punkte, radien, je)
    bm = bmesh.new()
    tang = [
        (punkte[min(i + 1, len(punkte) - 1)] - punkte[max(i - 1, 0)]).normalized() for i in range(len(punkte))
    ]
    u = tang[0].orthogonal().normalized()
    ringe = []

    def leg(mitte, r, t, quer):
        w = t.cross(quer)
        return [bm.verts.new(mitte + r * (math.cos(TAU * i / n) * quer + math.sin(TAU * i / n) * w)) for i in range(n)]

    for i, (p, r, t) in enumerate(zip(punkte, radien, tang)):
        u = (u - t * u.dot(t)).normalized()
        if i == 0:
            for w in (80, 60, 40, 20):
                w = math.radians(w)
                ringe.append(leg(p - t * r * math.sin(w), r * math.cos(w), t, u))
        ringe.append(leg(p, r, t, u))
        if i == len(punkte) - 1 and not spitz:
            for w in (20, 40, 60, 80):
                w = math.radians(w)
                ringe.append(leg(p + t * r * math.sin(w), r * math.cos(w), t, u))
    bm.faces.new(ringe[0])
    bm.faces.new(ringe[-1])
    for a, b in zip(ringe, ringe[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    return _objekt(bm, material, ort, dreh, linie)


def platte(umriss, dicke, material, ort=(0, 0, 0), dreh=(0, 0, 0), linie=None, rund=0.0, spitz=False):
    """Ausgeschnittene Form in der Bildebene: umriss [(x, z), ...], Tiefe in y. spitz: Kontur läuft an Spitzen aus."""
    bm = bmesh.new()
    vorne = [bm.verts.new((x, -dicke / 2, z)) for x, z in umriss]
    hinten = [bm.verts.new((x, dicke / 2, z)) for x, z in umriss]
    bm.faces.new(vorne)
    bm.faces.new(hinten[::-1])
    k = len(umriss)
    for i in range(k):
        bm.faces.new((vorne[i], hinten[i], hinten[(i + 1) % k], vorne[(i + 1) % k]))
    vor = [("BEVEL", {"width": rund, "segments": 3, "limit_method": "ANGLE"})] if rund else ()
    o = _objekt(bm, material, ort, dreh, linie, glatt=False, vor=vor)
    if o.modifiers.get("kontur"):
        o.modifiers["kontur"].use_even_offset = not spitz
    return o


def tuch(fn, material, dicke=0.02, nu=40, nv=24, ort=(0, 0, 0), dreh=(0, 0, 0), linie=None):
    """Fläche fn(u, v) -> (x, y, z) mit u, v in 0..1, für Decken, Hügel, Wasser."""
    bm = bmesh.new()
    v = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]
    for i in range(nu):
        for j in range(nv):
            bm.faces.new((v[i][j], v[i + 1][j], v[i + 1][j + 1], v[i][j + 1]))
    return _objekt(bm, material, ort, dreh, linie, vor=[("SOLIDIFY", {"thickness": dicke, "offset": 0})])


@cache
def _vorlage(stufe):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=stufe, radius=1)
    bm.verts.ensure_lookup_table()
    daten = [tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return daten


def klumpen(kugeln, material, koernung=0.03, ort=(0, 0, 0), dreh=(0, 0, 0), linie=None, weich=2):
    """Verschmilzt Kugeln [(x, y, z, r) oder (x, y, z, (rx, ry, rz))] zu einer geschlossenen Form."""
    # Vorlage kopieren statt je Kugel eine Netzoperation: bei hunderten Kugeln um Grössenordnungen schneller.
    ecken, flaechen = [], []
    for x, y, z, r in kugeln:
        r = (r,) * 3 if isinstance(r, (int, float)) else r
        v, f = _vorlage(3 if max(r) > max(0.12, 4 * koernung) else 2)
        start = len(ecken)
        ecken += [(x + p[0] * r[0], y + p[1] * r[1], z + p[2] * r[2]) for p in v]
        flaechen += [(p + start, q + start, t + start) for p, q, t in f]
    netz = bpy.data.meshes.new("klumpen")
    netz.from_pydata(ecken, [], flaechen)
    vor = [
        ("REMESH", {"mode": "VOXEL", "voxel_size": koernung, "use_smooth_shade": True}),
        ("SMOOTH", {"factor": 0.5, "iterations": weich}),
    ]
    return _objekt(netz, material, ort, dreh, linie, vor=vor)


def laub(ballen, material, start=0, korn=0.09, dichte=26, koernung=0.03, ort=(0, 0, 0), dreh=(0, 0, 0), linie=None):
    """Laubwolke: grosse Ballen, deren Oberfläche mit kleinen Kugeln besetzt ist."""
    z = random.Random(start)
    alle = []
    for x, y, h, r in ballen:
        alle.append((x, y, h, r))
        rx, ry, rz = (r,) * 3 if isinstance(r, (int, float)) else r
        for _ in range(max(8, round(dichte * max(1, rx / 0.4) ** 2))):
            w, q = z.uniform(0, TAU), z.uniform(-0.8, 1)
            s = math.sqrt(1 - q * q)
            k = korn * z.uniform(0.7, 1.25)
            alle.append((x + rx * s * math.cos(w), y + ry * s * math.sin(w), h + rz * q, k))
    return klumpen(alle, material, koernung, ort, dreh, linie, weich=1)


def stein(ort, masse, material, start=0, dreh=(0, 0, 0), linie=None, kantig=0.35, unten=True, eckig=1.0):
    """Unregelmässiger Fels, facettenartig abgeflacht. eckig < 1: quaderförmiger Block."""
    z = random.Random(start)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    ebenen = []
    for _ in range(9):
        w, q = z.uniform(0, TAU), z.uniform(-0.5, 1)
        s = math.sqrt(1 - q * q)
        ebenen.append((Vector((s * math.cos(w), s * math.sin(w), q)), z.uniform(1 - kantig, 0.95)))
    for v in bm.verts:
        if eckig < 1:
            v.co = [math.copysign(abs(c) ** eckig, c) * 0.92 for c in v.co]
        for normale, abstand in ebenen:
            zuviel = v.co.dot(normale) - abstand
            if zuviel > 0:
                v.co -= normale * zuviel * 0.9
        if unten and v.co.z < -0.3:
            v.co.z = -0.3 + (v.co.z + 0.3) * 0.1
    bmesh.ops.scale(bm, vec=(masse[0] / 2, masse[1] / 2, masse[2] / 1.3), verts=bm.verts)
    if unten:
        bmesh.ops.translate(bm, vec=(0, 0, masse[2] * 0.3 / 1.3), verts=bm.verts)
    return _objekt(bm, material, ort, dreh, linie)


def brocken(umriss, tiefe, material, ort=(0, 0, 0), start=0, linie=None):
    """Felsblock mit freiem Umriss [(x, z), ...] in der Bildebene: gebrochene Ecken, vorne bauchig mit ebenen Bruchflächen."""
    z = random.Random(start)
    k = len(umriss)
    ecken = []
    for i in range(k):
        a, p, b = (Vector(umriss[(i + d) % k]) for d in (-1, 0, 1))
        ecken += [p.lerp(a, z.uniform(0.08, 0.26)), p.lerp(b, z.uniform(0.08, 0.26))]
    # Ecken leicht runden, lange Seiten etwas verbeulen
    rand = []
    n = len(ecken)
    for i in range(n):
        a, b = ecken[i], ecken[(i + 1) % n]
        rand += [a.lerp(b, t) for t in (0.12, 0.37, 0.63, 0.88)]
    mitte = sum(rand, Vector((0, 0))) / len(rand)
    gross = max((p - mitte).length for p in rand)
    rand = [mitte + (p - mitte) * z.uniform(0.98, 1.012) for p in rand]
    flaechen = []
    for _ in range(5):
        w, q = z.uniform(0, TAU), z.uniform(0.25, 0.6)
        flaechen.append((Vector((q * math.cos(w), -1, q * math.sin(w))).normalized(), z.uniform(0.62, 0.8)))
    bm = bmesh.new()
    ringe = []
    for f, y in ((1, 0.5), (1, -0.05), (0.96, -0.24), (0.88, -0.37), (0.74, -0.45), (0.5, -0.49), (0.25, -0.5)):
        ring_ = []
        for p in rand:
            q = (p - mitte) * f
            v = Vector((q.x / gross, y * 2, q.y / gross))
            if y < 0:
                for normale, abstand in flaechen:
                    zuviel = v.dot(normale) - abstand
                    if zuviel > 0:
                        v.y += zuviel * 0.9
            ring_.append(bm.verts.new((mitte.x + q.x, v.y * tiefe / 2, mitte.y + q.y)))
        ringe.append(ring_)
    m = len(rand)
    for a, b in zip(ringe, ringe[1:]):
        for i in range(m):
            bm.faces.new((a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]))
    bm.faces.new(ringe[0][::-1])
    bm.faces.new(ringe[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _objekt(bm, material, ort, (0, 0, 0), linie)


def polster(ort, masse, material, dreh=(0, 0, 0), linie=None, ecken=0.55, zipfel=0.0):
    """Kissen: flach, prall in der Mitte, Ecken in der Bildebene. masse = (breite, tiefe, höhe)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1)
    for v in bm.verts:
        # Pole liegen vorne und hinten, der Rand ist ein abgerundetes Quadrat.
        x, y, z = v.co.x, -v.co.z, v.co.y
        r = math.hypot(x, z)
        if r > 1e-6:
            c, s = x / r, z / r
            quad = (abs(c) ** (2 / ecken) + abs(s) ** (2 / ecken)) ** (-ecken / 2)
            quad *= 1 + zipfel * (abs(2 * c * s) ** 4)
            r *= quad
            x, z = c * r, s * r
        v.co = (x * masse[0] / 2, y * masse[1] / 2, z * masse[2] / 2)
    return _objekt(bm, material, ort, dreh, linie)


def stern_umriss(aussen, innen, zacken=5, drehung=90):
    p = []
    for i in range(zacken * 2):
        r = aussen if i % 2 == 0 else innen
        w = math.radians(drehung) + math.pi * i / zacken
        p.append((r * math.cos(w), r * math.sin(w)))
    return p


def herz_umriss(b, n=36):
    p = []
    for i in range(n):
        t = TAU * i / n
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        p.append((x * b / 32, z * b / 32))
    return p


def blatt_umriss(l, b, n=8):
    """Spitzoval von (0, 0) nach oben."""
    rechts = [(b / 2 * math.sin(math.pi * (i / n) ** 0.8), l * i / n) for i in range(1, n)]
    return [(0, 0), *rechts, (0, l), *[(-x, z) for x, z in reversed(rechts)]]


def halm(ort, hoehe, biegung, breite, material, linie=None, y=0.0):
    """Grashalm oder Schilfblatt in der Bildebene."""
    k = 6
    mitte = [(biegung * (i / k) ** 2, hoehe * i / k) for i in range(k + 1)]
    halb = [breite / 2 * (1 - (i / k) ** 1.6) for i in range(k)]
    umriss = [(mitte[i][0] + halb[i], mitte[i][1]) for i in range(k)] + [mitte[k]]
    umriss += [(mitte[i][0] - halb[i], mitte[i][1]) for i in range(k - 1, -1, -1)]
    return platte(umriss, 0.015, material, ort, linie=linie, spitz=True)


def grasbueschel(ort, hoehe, material, start=0, halme=7, breite=0.045, faecher=0.5, linie=None):
    z = random.Random(start)
    for i in range(halme):
        t = (i + 0.5) / halme * 2 - 1
        h = hoehe * (1 - 0.45 * abs(t)) * z.uniform(0.8, 1.1)
        halm(
            (ort[0] + t * hoehe * 0.3, ort[1] - 0.004 * z.random() * 10, ort[2]),
            h, t * hoehe * faecher + z.uniform(-0.03, 0.03), breite, material, linie,
        )


# --- Bilder -----------------------------------------------------------------------------------


def band(o):
    """Kennzeichnet ein Objekt, das selbst über die ganze Breite periodisch ist und nicht wiederholt wird."""
    o["band"] = True
    return o


def wiederholen(periode):
    """Setzt die ganze Szene links und rechts nochmals hin, damit die Bildkanten zusammenpassen."""
    sc = bpy.context.scene
    satz = bpy.data.collections.new("satz")
    for o in list(sc.collection.objects):
        if o.type != "CAMERA" and not o.get("band"):
            satz.objects.link(o)
            sc.collection.objects.unlink(o)
    for dx in (-periode, 0, periode):
        e = bpy.data.objects.new("satz", None)
        e.instance_type = "COLLECTION"
        e.instance_collection = satz
        e.location.x = dx
        sc.collection.objects.link(e)


def bild(name, groesse, neigung=8.0, **kamera):
    """Rendert die Szene in den Arbeitsordner und gibt den Pfad zurück."""
    if bpy.context.scene.camera is None:
        stil.kamera(groesse, neigung=neigung, **kamera)
    pfad = ARBEIT / f"{name}.png"
    stil.rendern(str(pfad), groesse)
    return pfad


def perspektive(ort, ziel, brennweite=50):
    """Perspektivische Kamera für die Geschichtsbilder."""
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("kamera")
    o = bpy.data.objects.new("kamera", cam)
    sc.collection.objects.link(o)
    sc.camera = o
    cam.lens = brennweite
    cam.clip_end = 1000
    o.location = ort
    o.rotation_euler = (Vector(ziel) - Vector(ort)).to_track_quat("-Z", "Y").to_euler()
    return o


def gewaehlt(namen):
    """Teile von der Befehlszeile, sonst alle."""
    wahl = [a for a in sys.argv[1:] if not a.startswith("-")]
    falsch = [w for w in wahl if w not in namen]
    if falsch:
        raise SystemExit(f"Unbekannt: {', '.join(falsch)}. Möglich: {', '.join(namen)}")
    return wahl or list(namen)
