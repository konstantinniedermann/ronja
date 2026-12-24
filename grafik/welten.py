"""Sechs Welten: je drei nahtlose Ebenen, Bodenbilder, Klippenränder und Deko.

grafik/blender.sh grafik/welten.py [haus garten wald bach dorf berge] [--nur=ebenen|mitte|abgrund|senke|boden|strom|deko|ort]
Szenen sind periodisch: Alles wird im Abstand der Bildbreite wiederholt, darum passen die Kanten von selbst.
Hintergrund bleibt durch Dunst, dünne und farbige Konturen blasser als die Spielebene.
"""
import math
import random
import sys

from formen import (
    TAU, band, bild, blatt_umriss, brocken, durchsichtig, gewaehlt, grasbueschel, gruppe, halm, herz_umriss, kiste, klumpen,
    kugel, laub, misch, platte, polster, ring, rohr, stein, stern_umriss, stimmung, stoff, szene, tuch, verlauf,
    wiederholen, zylinder,
)
from geraete import sofa
from haus import dorfhaus, haus
from packen import atlas, teil_schreiben, webp

W, H = 10.24, 5.12  # Ebene in Einheiten
B = 1.92  # Bodenbild in Einheiten


# --- Bausteine --------------------------------------------------------------------------------


def himmel(stufen, y=60):
    o = kiste((W / 2, y, H / 2), (W * 5, 0.1, H * 3), verlauf(stufen), rund=0, linie=0)
    band(o)


def wolke(x, z, g, farbe="#ffffff", y=50, start=0):
    r = random.Random(start)
    n = 6
    k = [(x + (i / (n - 1) - 0.5) * 1.5 * g, y, z + 0.09 * g * r.random(), g * (0.2 + 0.2 * math.sin(math.pi * (i + 0.5) / n) + 0.05 * r.random())) for i in range(n)]
    k += [(x, y, z - 0.1 * g, (0.85 * g, 0.2 * g, 0.12 * g))]
    klumpen(k, stoff(farbe, schatten=0.93, grenze=-0.12), koernung=0.05, linie=0)


def huegel(hoehe, wellen, farbe, y, linie=None, muster=None, breite=W, tief=0.4, schatten=0.8):
    """Geländelinie über die ganze Breite. wellen: [(amplitude, ganzzahlige Frequenz, Phase)]."""
    n = 360
    punkte = []
    for i in range(n + 1):
        x = -breite + 3 * breite * i / n
        punkte.append((x, hoehe + sum(a * math.sin(TAU * f * x / breite + p) for a, f, p in wellen)))
    punkte += [(2 * breite, -1), (-breite, -1)]
    band(platte(punkte, tief, stoff(farbe, schatten=schatten, muster=muster), (0, y, 0), linie=linie))
    return lambda x: hoehe + sum(a * math.sin(TAU * f * x / breite + p) for a, f, p in wellen)


def waldrand(z, farben, y, r=0.34, n=20, start=0, streu=0.14, linie=None, schatten=0.8):
    """Baumkronenreihe. z: Zahl oder Funktion von x."""
    zf = random.Random(start)
    for i in range(n):
        x = (i + 0.5 * zf.random()) * W / n
        h = z(x) if callable(z) else z
        g = r * zf.uniform(0.75, 1.25)
        laub([(0, 0, 0, g), (g * 0.7, 0.05, -0.12, g * 0.75), (-g * 0.7, 0.05, -0.1, g * 0.7), (0, 0, -0.5, (g, g * 0.6, 0.5))],
             stoff(farben[i % len(farben)], schatten=schatten, rausch=0.2, skala=5), start + i, korn=0.09, dichte=22, koernung=0.045,
             ort=(x, y + 0.3 * zf.random(), h + streu * zf.uniform(-1, 1)), linie=linie)


def laubbaum(ort, h, farbe, start=0, stamm="#7a5138", breit=1.0, rausch=0.25, kahl=False):
    """Baum mit Laubwolke. h ist die Gesamthöhe."""
    z = random.Random(start)
    s = stoff(stamm, schatten=0.68)
    q = h * 0.045
    with gruppe(ort):
        rohr([(0, 0, 0), (0.03 * h, 0, h * 0.25), (-0.01 * h, 0, h * 0.55)], [q * 1.5, q, q * 0.8], s)
        for sg in (-1, 1):
            rohr([(0.01, 0, h * 0.36), (sg * h * 0.1, -0.02, h * 0.48), (sg * h * 0.17, 0, h * 0.62)], [q * 0.6, q * 0.5, q * 0.35], s)
            rohr([(sg * q * 0.8, -q * 0.4, q * 1.2), (sg * q * 2.2, -q * 0.6, 0.02)], [q * 0.7, q * 0.35], s)
        if kahl:
            return
        r = h * 0.17
        ballen = [(0, 0, h * 0.78, r * 1.25)]
        for i in range(6):
            w = TAU * i / 6 + 0.3
            ballen.append((r * 1.35 * breit * math.cos(w), 0.12 * math.sin(i * 3.0), h * 0.72 + r * 0.8 * math.sin(w), r * z.uniform(0.75, 1.0)))
        laub(ballen, stoff(farbe, schatten=0.72, rausch=rausch, skala=4.5 / h * 2, licht=0.12), start, korn=r * 0.3, dichte=30, koernung=max(0.022, h * 0.016))


def tanne(ort, h, farbe, start=0, schnee=0.0, stamm="#6a4a38", etagen=5):
    """Tanne aus gezackten Etagen, wahlweise verschneit."""
    z = random.Random(start)
    with gruppe(ort):
        zylinder((0, 0, 0), h * 0.045, h * 0.25, stoff(stamm))
        for i in range(etagen):
            u = i / etagen
            r = h * 0.27 * (1 - u * 0.78)
            z0, dz = h * (0.13 + 0.66 * u), h * 0.31 * (1 - 0.25 * u)
            zack = 9
            for lage in range(2 if schnee else 1):
                # Kegel mit Zipfeln: Fläche über (Winkel, Höhe)
                def fn(a, v, r=r, z0=z0, dz=dz, lage=lage):
                    w = TAU * a + i
                    rr = r * (1 - v) ** 0.85 * (0.9 if lage else 1) * (1 + 0.1 * math.cos(zack * w) * (1 - v))
                    kante = 0.3 * dz * (1 - v) ** 3 * (0.5 - 0.5 * math.cos(zack * w)) + (0.32 * dz * (1 - v) if lage else 0)
                    return (rr * math.cos(w), rr * math.sin(w), z0 + dz * v + kante + (0.02 * h * v if lage else 0))
                if lage and schnee < 0.5 and z.random() > schnee * 2:
                    continue
                o = tuch(fn, stoff("#ffffff" if lage else farbe, schatten=0.8 if lage else 0.68), 0.01, nu=54, nv=8, linie=0 if lage else None)
                o.location.y = -0.012 * h if lage else 0


def busch(ort, b, h, farbe, start=0, tupfen=None, rausch=0.25):
    z = random.Random(start)
    n = max(3, round(b / h * 2.4))
    ballen = [(b * ((i + 0.5) / n - 0.5) * 0.85, 0, h * 0.32 + 0.12 * h * z.random(), h * z.uniform(0.38, 0.55) * (0.75 + 0.35 * math.sin(math.pi * (i + 0.5) / n))) for i in range(n)]
    with gruppe(ort):
        laub(ballen, stoff(farbe, schatten=0.7, rausch=rausch, skala=5, licht=0.1), start, korn=h * 0.13, dichte=26, koernung=max(0.018, h * 0.035))
        if tupfen:
            for i in range(round(b * h * 26) + 4):
                q = z.choice(ballen)
                w, v = z.uniform(0, TAU), math.sqrt(z.random()) * 0.8
                x, hz = q[0] + q[3] * v * math.cos(w), q[2] + q[3] * v * math.sin(w)
                kugel((x, -q[3] * math.sqrt(1 - v * v * 0.9) - h * 0.1, hz), h * 0.055, stoff(tupfen, schatten=0.85), linie=0.006, fein=0.5)


def blume(ort, h, farbe, mitte="#ffc93c", n=6, start=0):
    z = random.Random(start)
    x, y, b = ort
    kx = x + 0.12 * h * z.uniform(-1, 1)
    rohr([(x, y, b), (x + 0.02, y, b + h * 0.5), (kx, y, b + h)], 0.012, stoff("#4f9440"), linie=0.009)
    platte(blatt_umriss(h * 0.45, 0.06), 0.01, stoff("#64ac4c"), (x, y - 0.01, b + h * 0.12), (0, 48, 0), linie=0.008, spitz=True)
    r = 0.055
    for i in range(n):
        w = TAU * i / n
        kugel((kx + r * math.cos(w), y - 0.02, b + h + r * math.sin(w)), (0.034, 0.014, 0.034), stoff(farbe, schatten=0.86), linie=0.008, fein=0.6)
    kugel((kx, y - 0.035, b + h), (0.034, 0.02, 0.034), stoff(mitte), linie=0.006, fein=0.6)


def pilz(ort, h, farbe="#d8412f"):
    with gruppe(ort):
        rohr([(0, 0, 0.02), (0.01, 0, h * 0.6)], [h * 0.17, h * 0.12], stoff("#fff0d8"), linie=0.012)
        klumpen([(0, 0, h * 0.72, (h * 0.42, h * 0.4, h * 0.27)), (0, 0, h * 0.6, (h * 0.43, h * 0.4, h * 0.1))], stoff(farbe, licht=0.3), koernung=h * 0.045, linie=0.014)
        for x, z, r in ((-0.2, 0.8, 0.07), (0.06, 0.88, 0.08), (0.24, 0.7, 0.06), (-0.04, 0.68, 0.05)):
            kugel((x * h, -0.33 * h, z * h), (r * h, r * h * 0.7, r * h * 0.8), stoff("#fffaf0", matt=True), linie=0, fein=0.6)


def farn(ort, h, farbe="#6a9a3c", start=0, wedel=7, linie=None):
    z = random.Random(start)
    with gruppe(ort):
        for i in range(wedel):
            t = (i + 0.5) / wedel * 2 - 1
            w = t * 1.05 + z.uniform(-0.08, 0.08)
            l = h * (1.05 - 0.2 * abs(t))
            m = stoff(misch(farbe, "#2f5a2a", 0.22 * z.random()), schatten=0.75)
            p = [(l * u * math.sin(w * (0.55 + 0.75 * u)), l * u * math.cos(w * (0.55 + 0.75 * u))) for u in [k / 9 for k in range(10)]]
            rohr([(x, -0.02 * i % 0.05, q) for x, q in p], [0.013] * 9 + [0.006], m, linie=linie if linie is not None else 0.01, je=2, n=8)
            for k in range(1, 9):
                (x0, z0), (x1, z1) = p[k - 1], p[k + 1] if k < 9 else p[k]
                richt = math.degrees(math.atan2(x1 - x0, z1 - z0))
                g = l * 0.24 * (1 - (k / 9.5) ** 1.5) + 0.015
                for s in (-1, 1):
                    platte(blatt_umriss(g, g * 0.42, 5), 0.008, m, (p[k][0], -0.01 - 0.004 * i, p[k][1]), (0, richt + s * 62, 0), linie=0.007 if linie is None else linie, spitz=True)


def herbstblatt(ort, g, farbe, dreh=0.0, liegt=0.0):
    platte([(x * (1 + 0.16 * math.sin(i * 2.3)), z) for i, (x, z) in enumerate(blatt_umriss(g, g * 0.62, 7))], 0.012, stoff(farbe, schatten=0.78), ort, (liegt, dreh, 0), linie=0.009, spitz=True)


def schilf(ort, h, start=0, n=7, kolben=2, linie=None):
    z = random.Random(start)
    for i in range(n):
        t = (i + 0.5) / n * 2 - 1
        halm((ort[0] + t * h * 0.16, ort[1] - 0.01 * i, ort[2]), h * z.uniform(0.65, 1.0), t * h * 0.32 + z.uniform(-0.05, 0.05), h * 0.055,
             stoff(z.choice(("#7fae48", "#93bd55", "#6a9c42"))), linie)
    for i in range(kolben):
        x = ort[0] + (i - (kolben - 1) / 2) * h * 0.17
        l = h * (1.02 - 0.14 * i)
        rohr([(x, ort[1] + 0.03, ort[2]), (x + 0.02, ort[1] + 0.03, ort[2] + l)], 0.011, stoff("#8a9a48"), linie=linie if linie is not None else 0.009, je=2)
        rohr([(x + 0.016, ort[1] + 0.02, ort[2] + l * 0.74), (x + 0.02, ort[1] + 0.02, ort[2] + l * 0.92)], 0.034, stoff("#8a5230"), linie=linie, je=2)


def reifbaum(ort, h, start=0, holz="#8b8fa6", reif="#f4fbff"):
    """Kahler Baum mit Raureif: verzweigte Äste, dicke weisse Spitzen."""
    z = random.Random(start)
    dunkel, hell = stoff(holz, schatten=0.75), stoff(reif, schatten=0.86, rausch=0.15, skala=7)
    spitzen = []

    def ast(p, w, l, r, tiefe):
        q = (p[0] + l * math.sin(w), p[1] + z.uniform(-0.04, 0.04), p[2] + l * math.cos(w))
        m = ((p[0] + q[0]) / 2 + 0.06 * l * z.uniform(-1, 1), p[1], (p[2] + q[2]) / 2)
        rohr([p, m, q], [r, r * 0.85, r * 0.7], dunkel, je=3, n=8)
        if tiefe <= 1:
            spitzen.append((q[0], q[1] - 0.02, q[2], h * z.uniform(0.045, 0.075)))
        if tiefe:
            for k in range(3 if tiefe > 1 else 2):
                ast(q, w * 0.8 + (k - (1 if tiefe > 1 else 0.5)) * z.uniform(0.5, 0.75), l * z.uniform(0.62, 0.78), r * 0.62, tiefe - 1)

    with gruppe(ort):
        ast((0, 0, 0), 0.03, h * 0.34, h * 0.035, 3)
        teile = []
        for x, y, q, r in spitzen:
            for _ in range(4):
                teile.append((x + z.uniform(-1, 1) * r * 1.2, y, q + z.uniform(-0.8, 1) * r, r * z.uniform(0.45, 0.85)))
        klumpen(teile, hell, koernung=max(0.018, h * 0.013), weich=1)


def schneehaufen(ort, b, h, start=0):
    z = random.Random(start)
    klumpen([(ort[0] + b * (i / 5 - 0.5) * 0.8, ort[1], ort[2] + 0.1 * h, (b * 0.2, 0.12, h * (0.4 + 0.5 * math.sin(math.pi * (i + 0.5) / 6) * z.uniform(0.8, 1.1)))) for i in range(6)],
            stoff("#ffffff", schatten=0.86), koernung=0.022, linie=None)


def fels_schnee(ort, b, h, start=0, farbe="#8d97ab"):
    stein((ort[0], ort[1], ort[2]), (b, b * 0.6, h), stoff(farbe, schatten=0.68, rausch=0.1), start, kantig=0.45)
    z = random.Random(start)
    klumpen([(ort[0] + b * (i / 4 - 0.5) * 0.55, ort[1] - b * 0.1, ort[2] + h * (0.88 + 0.07 * math.sin(math.pi * i / 4)), (b * 0.17, b * 0.2, h * 0.12 * z.uniform(0.8, 1.2))) for i in range(5)],
            stoff("#ffffff", schatten=0.86), koernung=0.02, linie=0.011)


def zaun(x0, x1, z, h, y, farbe="#c99a66", abstand=0.27, ueber=3, luecke=None):
    """luecke: (von, bis) bleibt offen, daneben stehen Pfosten. Nur für Ebenen, die sich nach x1 - x0 wiederholen."""
    n = round((x1 - x0) / abstand)
    r = random.Random(7)
    for q in (0.3, 0.72):
        s = stoff(misch(farbe, "#7a5030", 0.25))
        if luecke:
            a, b = luecke[1], luecke[0] + x1 - x0
            kiste(((a + b) / 2, y + 0.04, z + h * q), (b - a, 0.04, 0.075), s, rund=0.01)
        else:
            band(kiste(((x0 + x1) / 2, y + 0.04, z + h * q), (ueber * (x1 - x0), 0.04, 0.075), s, rund=0.01))
    for x in luecke or ():
        kiste((x, y - 0.03, z), (0.17, 0.12, h + 0.2), stoff(misch(farbe, "#7a5030", 0.12)), rund=0.02, unten=True)
        kiste((x, y - 0.03, z + h + 0.2), (0.24, 0.16, 0.06), stoff(misch(farbe, "#fff0d0", 0.3)), rund=0.02)
    for i in range(n):
        x, b, k = x0 + (i + 0.5) * abstand, 0.17, h * r.uniform(0.96, 1.03)
        ton, schief = r.random() * 0.5, r.uniform(-1.2, 1.2)
        if luecke and luecke[0] - 0.12 < x < luecke[1] + 0.12:
            continue
        platte([(-b / 2, 0), (b / 2, 0), (b / 2, k - 0.09), (0, k), (-b / 2, k - 0.09)], 0.04, stoff(misch(farbe, "#e2b985", ton)), (x, y, z), (0, schief, 0), rund=0.01)


def efeumauer(x0, x1, z0, h, y, start=3, efeu="#4f8a45", stein_f="#d2c5ab", dicht=1.0, breite=0.62, linie=None):
    """Mauer aus unregelmässigen Felsblöcken mit dunklen Fugen, oben hängt Efeu.
    dicht: wie weit und wie oft Ranken herabhängen. breite: mittlere Blockbreite im Verhältnis zur Höhe."""
    r = random.Random(start)
    b, fuge = x1 - x0, 0.022 * h + 0.012
    welle = [r.uniform(0, TAU) for _ in range(3)]

    def lage(k, x):
        """Höhe der Lagerfuge k (0 unten, 1 Mitte, 2 oben) an der Stelle x."""
        if k == 0:
            return 0.0
        return h * ((0.5 if k == 1 else 1.0) + (0.085 if k == 1 else 0.03) * (math.sin(x / h * 3.1 + welle[k]) + 0.6 * math.sin(x / h * 6.7 + welle[0])))

    def fugen(anteil):
        """Teilt die Mauer in ungleich breite Stücke."""
        teile = [r.uniform(0.55, 1.5) for _ in range(max(2, round(b / (h * breite * anteil))))]
        aus, summe = [x0], 0.0
        for t in teile:
            summe += t
            aus.append(x0 + b * summe / sum(teile))
        return aus

    def block(p, i):
        farbe = misch(misch(stein_f, "#8f8778", r.random() * 0.6), "#dcb27c", r.random() * 0.35)
        mx, mz = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)
        eng = []
        for px, pz in p:
            l = math.hypot(px - mx, pz - mz)
            eng.append((mx + (px - mx) * (1 - fuge / l), mz + (pz - mz) * (1 - fuge / l)))
        brocken(eng, 0.42 * h ** 0.5, stoff(farbe, schatten=0.7, rausch=0.12, skala=4 / h), (0, y, z0), start * 37 + i, linie)
        return mx, mz

    nr = 0
    for k, anteil in ((0, 1.12), (1, 0.95)):
        xs = fugen(anteil)
        for i, (a, c) in enumerate(zip(xs, xs[1:])):
            # Schräge Stossfugen, an den Mauerenden bleibt die Kante fast senkrecht
            sa, sc = (0.05 * h * (1 if (i + j + k) % 2 else -1) * (0.3 if q in (x0, x1) else r.uniform(0.7, 1.3)) for j, q in ((0, a), (1, c)))
            m = (a + c) / 2 + 0.1 * (c - a) * r.uniform(-1, 1)
            p = [(a - sa, lage(k, a - sa)), (m, lage(k, m)), (c - sc, lage(k, c - sc)), (c + sc, lage(k + 1, c + sc)), (m, lage(k + 1, m)), (a + sa, lage(k + 1, a + sa))]
            block(p, nr)
            nr += 1
            # Kleiner Keilstein, wo oben und unten Fugen zusammenstossen
            if k and i and r.random() < 0.6:
                g = h * r.uniform(0.075, 0.12)
                zz = lage(1, a - sa) + g * 0.35
                block([(a - sa - g * 1.2, zz - g * 0.5), (a - sa + g * 1.1, zz - g * 0.7), (a - sa + g, zz + g * 0.6), (a - sa - g * 0.7, zz + g * 0.8)], 500 + nr)
    # Dunkler Grund in den Fugen, seitlich und oben etwas kleiner als die Mauer
    rand = 0.09 * h
    platte([(x0 + rand, 0), (x1 - rand, 0), (x1 - rand, h * 0.94), (x0 + rand, h * 0.94)], 0.04, stoff("#4d4339", matt=True), (0, y + 0.3 * h ** 0.5, z0), linie=0)
    ballen = []
    n = max(3, round(b / 0.28))
    for i in range(n):
        x = x0 + (i + 0.5) * b / n
        ballen.append((x, y - 0.1, z0 + h * 0.97 + 0.04 * r.random(), 0.17 * r.uniform(0.85, 1.2)))
        if r.random() < 0.4 * dicht:
            l = r.uniform(0.12, 0.42) * h * min(1, dicht)
            m = max(3, round(l / 0.09))
            for q in range(m):
                ballen.append((x + 0.03 * math.sin(q * 2), y - 0.24 * max(1, h ** 0.5), z0 + h * 0.95 - l * q / (m - 1), 0.1 - 0.05 * q / m))
    laub(ballen, stoff(efeu, schatten=0.7, rausch=0.3, skala=8, licht=0.12), start, korn=0.05, dichte=14, koernung=0.028)


def tiefe(oben, unten, z=0.86):
    """Dunkler Verlauf unter der Bodenlinie. Sichtbar nur in Lücken, dort wirkt er als Abgrund."""
    band(kiste((W / 2, -0.8, z - 1.0), (W * 5, 0.1, 2.0), verlauf([(0.0, unten), (z * 0.55, misch(unten, oben, 0.45)), (z, oben)]), rund=0, linie=0))


# --- Haus -------------------------------------------------------------------------------------

BODEN_Z = 0.98  # Höhe, auf der die Kulissen stehen; darunter liegt meist der Spielboden


def zimmerfenster(x):
    z, b, h = 2.95, 2.0, 2.0
    y = 3.0
    kiste((x, y + 0.3, z), (b + 0.3, 0.2, h + 0.3), stoff("#fbf4e6"), rund=0.03)
    kiste((x, y + 0.18, z), (b, 0.02, h), stoff("#cde6f2", matt=True), rund=0, linie=0)
    # Landschaft als flache Formen genau in der Scheibe, damit nichts vor den Rahmen oder unter das Brett quillt
    def baeume(farbe, tief, hoehe, buckel, p, dy):
        n = 72
        oben = [(-b / 2 + b * i / n, -h / 2 + hoehe + 0.1 * math.sin(i / n * 5 + p) + 0.075 * abs(math.sin(i / n * math.pi * buckel + p))) for i in range(n + 1)]
        platte([(-b / 2, -h / 2 + tief)] + oben + [(b / 2, -h / 2 + tief)], 0.01, stoff(farbe, matt=True), (x, y + dy, z), linie=0)
    baeume("#cfe3bd", 0, 0.48, 6, 0.6, 0.14)
    baeume("#b4d39b", 0, 0.24, 8, 2.4, 0.12)
    klumpen([(x - 0.3 + i * 0.2, y + 0.05, z + 0.55 + 0.06 * math.sin(i * 2), 0.13) for i in range(4)], stoff("#ffffff", matt=True), linie=0)
    # Fensterflügel über der Landschaft
    for s in (-1, 1):
        for dx in (0.04, b / 2 - 0.05):
            kiste((x + s * dx, y, z), (0.09, 0.08, h), stoff("#fbf4e6"), rund=0.015)
        for dz in (-h / 2 + 0.05, h / 2 - 0.05):
            kiste((x + s * b / 4, y, z + dz), (b / 2, 0.08, 0.1), stoff("#fbf4e6"), rund=0.015)
        kiste((x + s * b / 4, y, z + 0.35), (b / 2, 0.06, 0.055), stoff("#fbf4e6"), rund=0.01)
    kiste((x, y - 0.12, z - h / 2 - 0.13), (b + 0.5, 0.35, 0.09), stoff("#c98a55"), rund=0.03)
    for s in (-1, 1):
        def vorhang(u, v, s=s):
            raff = 1 - 0.3 * math.exp(-((v - 0.38) ** 2) / 0.02)
            return (x + s * (b / 2 + 0.42 - (1 - u) * 0.62 * raff), y - 0.2 + 0.05 * math.sin(u * 26), z - h / 2 - 0.05 + v * (h + 0.35))
        tuch(vorhang, stoff("#f3e3c4", schatten=0.86), 0.03, nu=50, nv=20)
    rohr([(x - b / 2 - 0.6, y - 0.2, z + h / 2 + 0.3), (x + b / 2 + 0.6, y - 0.2, z + h / 2 + 0.3)], 0.035, stoff("#b98a5a"))


def bilderrahmen(x, z, b, h, art):
    y = 3.2
    kiste((x, y, z), (b, 0.08, h), stoff("#c98a55"), rund=0.02)
    kiste((x, y - 0.03, z), (b - 0.14, 0.06, h - 0.14), stoff("#fdf6e8", matt=True), rund=0, linie=0)
    if art == "pfote":
        m = stoff("#c9a27c", matt=True)
        kugel((x, y - 0.08, z - 0.06), (0.11, 0.02, 0.09), m, linie=0)
        for i, w in enumerate((-62, -21, 21, 62)):
            w = math.radians(w)
            kugel((x + 0.155 * math.sin(w), y - 0.08, z - 0.05 + 0.155 * math.cos(w)), (0.045, 0.02, 0.055), m, linie=0)
    elif art == "herz":
        platte(herz_umriss(0.26), 0.02, stoff("#e79a92", matt=True), (x, y - 0.08, z), linie=0)
    else:
        platte([(-b / 2 + 0.07, -h / 2 + 0.07), (b / 2 - 0.07, -h / 2 + 0.07), (b / 2 - 0.07, -0.05), (0.12, 0.08), (-0.05, -0.04), (-0.2, 0.12), (-b / 2 + 0.07, -0.08)],
               0.02, stoff("#9cc09a", matt=True), (x, y - 0.08, z), linie=0)
        kugel((x + b * 0.22, y - 0.08, z + h * 0.2), (0.06, 0.02, 0.06), stoff("#f7cf6b", matt=True), linie=0)


def yucca(ort, h, start=0, topf="#b5583c"):
    """Zimmerpflanze mit langen Blättern im roten Topf."""
    r = random.Random(start)
    x, y, z = ort
    zylinder((x, y, z), h * 0.1, h * 0.2, stoff(topf), radius2=h * 0.135)
    kiste((x, y, z + h * 0.2), (h * 0.3, h * 0.3, h * 0.035), stoff(topf), rund=0.012)
    rohr([(x, y, z + h * 0.2), (x + 0.02, y, z + h * 0.42)], h * 0.025, stoff("#9a7a55"))
    for i in range(15):
        t = i / 14 * 2 - 1
        halm((x + 0.02, y - 0.02 - 0.012 * (i * 7 % 5), z + h * 0.38), h * (0.62 - 0.36 * abs(t) ** 1.5) * r.uniform(0.9, 1.08), t * h * 0.42, h * 0.05,
             stoff(r.choice(("#6fa35a", "#82b566", "#5c9150"))))


def stehlampe(ort, h, schirm="#f6dfa8"):
    x, y, z = ort
    zylinder((x, y, z), h * 0.1, 0.04, stoff("#8a6a4c"))
    rohr([(x, y, z + 0.03), (x, y, z + h * 0.8)], 0.02 * h / 1.5, stoff("#8a6a4c"))
    zylinder((x, y, z + h * 0.76), h * 0.17, h * 0.22, stoff(schirm, schatten=0.86), radius2=h * 0.1)


def spielkorb(ort, g=1.0):
    with gruppe(ort, groesse=g):
        kugel((-0.1, 0.02, 0.33), 0.085, "#d9e84a")
        rohr([(0.03, 0.03, 0.27), (0.12, 0.03, 0.43)], 0.03, stoff("#e2574c"))
        klumpen([(0.0, 0, 0.33, 0.05), (0.08, 0, 0.37, 0.05), (-0.02, 0.04, 0.4, 0.05), (0.13, 0.02, 0.3, 0.06)], stoff("#7fb8e6"), koernung=0.013)
        zylinder((0, 0, 0), 0.19, 0.28, stoff("#d5a86a", muster=("streifen", "#b98a4e", 22, 2, 0.45)), radius2=0.235, rund=0.03)
        ring((0, 0, 0.28), 0.225, 0.026, stoff("#b98a4e"))


def schaffell(ort, b=0.9, h=0.13, start=2):
    r = random.Random(start)
    klumpen([(ort[0] + b * (i / 13 - 0.5) * 0.92, ort[1] + 0.04 * (-1) ** i, ort[2] + h * 0.4, h * r.uniform(0.42, 0.6)) for i in range(14)]
            + [(ort[0], ort[1], ort[2] + h * 0.3, (b * 0.48, 0.2, h * 0.3))], stoff("#fbf3e4", schatten=0.86, rausch=0.25, skala=14), koernung=0.02)


def buecher(ort, start=0, n=5, liegend=False, g=1.0):
    r = random.Random(start)
    farben = ["#c9584c", "#4f83b5", "#e8b84c", "#6a9c6e", "#8a6aa8", "#d98a5a"]
    x, y, z = ort
    for i in range(n):
        d, h = r.uniform(0.06, 0.1) * g, r.uniform(0.28, 0.4) * g
        if liegend:
            kiste((x + 0.02 * (-1) ** i, y, z), (h, 0.24 * g, d), stoff(farben[(i + start) % 6]), rund=0.012, unten=True)
            z += d
        else:
            kiste((x + d / 2, y, z), (d, 0.2, h), stoff(farben[(i + start) % 6]), rund=0.012, unten=True)
            x += d + 0.006


def hundebett(ort, g=1.0):
    with gruppe(ort, groesse=g):
        klumpen([(0.4 * math.cos(a), 0.2 * math.sin(a), 0.1, 0.1) for a in [TAU * i / 20 for i in range(20)]], stoff("#6f8fbf"), koernung=0.022)
        kugel((0, 0, 0.09), (0.36, 0.17, 0.09), stoff("#f3e6cc"))


def haus_hinten():
    stimmung("#eef0e2", 0.34, "#8f8a78", 0.7)
    k = 2 * 34 / W
    band(kiste((W / 2, 4, H / 2), (W * 5, 0.1, H * 3), stoff("#b4c4a4", muster=("streifen", "#adbd9d", k, 0, 0.5)), rund=0, linie=0))
    band(kiste((W / 2, 3.8, 4.98), (W * 5, 0.3, 0.12), stoff("#fbf4e6"), rund=0.03))
    band(kiste((W / 2, 3.85, 1.2), (W * 5, 0.12, 0.42), stoff("#fbf4e6"), rund=0.02))
    band(kiste((W / 2, 3.8, 1.42), (W * 5, 0.16, 0.06), stoff("#fbf4e6"), rund=0.02))
    # Holzboden mit perspektivisch enger werdenden Fugen
    for i, z in enumerate((0.98, 0.86, 0.68, 0.42, 0.06)):
        band(kiste((W / 2, 3.0 - i * 0.3, z - 0.5), (W * 5, 0.2, 1.0), stoff(misch("#d9a066", "#c98a50", 0.5 * (i % 2))), rund=0.01, linie=0.008))
    zimmerfenster(2.4)
    zimmerfenster(7.5)
    bilderrahmen(4.65, 3.4, 0.7, 0.85, "pfote")
    bilderrahmen(5.42, 3.15, 0.55, 0.55, "herz")
    bilderrahmen(9.95, 3.3, 0.85, 0.65, "berg")
    for x in (5.0, 10.0):
        rohr([(x, 2.6, 5.3), (x, 2.6, 4.55)], 0.015, stoff("#8a7a68"))
        zylinder((x, 2.6, 4.22), 0.3, 0.33, stoff("#e8b678", schatten=0.86), radius2=0.09)
        kugel((x, 2.55, 4.22), (0.17, 0.17, 0.09), stoff("#fff6d8", matt=True), linie=0)


def haus_mitte():
    stimmung("#f1efe0", 0.3, "#7d6a58", 0.62)
    z = BODEN_Z
    # Unter dem ersten Fenster bleibt es frei, davor steht im Ziel das Sofa.
    spielkorb((3.45, 0.3, z), 1.2)
    yucca((4.45, 0.4, z), 2.1, 3)
    # Anrichte mit Büchern
    kiste((6.4, 0.6, z + 0.12), (1.9, 0.4, 0.72), stoff("#c98f5a"), rund=0.03, unten=True)
    for s in (-1, 1):
        kiste((6.4 + s * 0.46, 0.4, z + 0.2), (0.84, 0.05, 0.56), stoff("#d8a26c"), rund=0.02, unten=True)
        kugel((6.4 + s * 0.12, 0.34, z + 0.5), 0.035, "#fbf4e6")
        kiste((6.4 + s * 0.8, 0.55, z), (0.09, 0.09, 0.14), stoff("#8a5a38"), rund=0.01, unten=True)
    buecher((5.65, 0.6, z + 0.84), 1, 6)
    zylinder((6.75, 0.6, z + 0.84), 0.09, 0.24, stoff("#8fb5c9"), radius2=0.06)
    for i in range(4):
        blume((6.7 + 0.035 * i, 0.6 - 0.02 * i, z + 1.04), 0.3 + 0.07 * (i % 3), ("#f2a5a0", "#ffffff", "#f7cf6b", "#f2a5a0")[i], start=i)
    buecher((7.72, 0.3, z), 3, 3, True, 1.1)
    stehlampe((8.3, 0.5, z), 2.5)
    # Ohrensessel
    with gruppe((9.35, 0.4, z), groesse=1.0):
        kiste((0, 0.15, 0.22), (1.0, 0.25, 1.15), stoff("#7fa38c"), rund=0.12, unten=True)
        kiste((0, -0.1, 0.15), (0.96, 0.7, 0.32), stoff("#8fb39c"), rund=0.1, unten=True)
        for s in (-1, 1):
            kiste((s * 0.48, -0.1, 0.15), (0.2, 0.75, 0.56), stoff("#8fb39c"), rund=0.09, unten=True)
            zylinder((s * 0.38, -0.3, 0), 0.03, 0.17, stoff("#8a5a38"), radius2=0.045)
        polster((0.05, -0.25, 0.66), (0.44, 0.2, 0.4), stoff("#f0c98a"), (0, 8, 0), zipfel=0.1)


def haus_vorne():
    stimmung("#f3ecd8", 0.2, "#5d463a", 0.7)
    tiefe("#b98f68", "#3d2a2c")
    # Sonst leer: Was hier am Boden stünde, schwebte beim Laufen über den Lücken.


# --- Garten -----------------------------------------------------------------------------------


def garten_hinten():
    himmel([(0.8, "#e9f4ec"), (2.2, "#cfe8f2"), (5.2, "#8cc6ea")])
    for i, (x, z, g) in enumerate(((1.0, 4.35, 1.0), (4.1, 4.65, 0.7), (8.9, 4.2, 1.15))):
        wolke(x, z, g, start=i)
    stimmung("#dcecf0", 0.62, "#7f9aa0", 0.5)
    huegel(2.0, [(0.25, 1, 0.4), (0.12, 3, 1.0)], "#7fb27a", 40, linie=0)
    stimmung("#dcecf0", 0.48, "#7f9aa0", 0.5)
    h = huegel(1.55, [(0.12, 2, 2.0), (0.06, 3, 0.3)], "#82b866", 32, linie=0)
    waldrand(lambda x: h(x) + 0.1, ["#6fa35a", "#7fb566", "#93bf6a"], 31, r=0.26, n=24, start=5)
    stimmung("#e2eff0", 0.34, "#6c7a78", 0.6)
    huegel(1.12, [(0.04, 2, 0)], "#93c46a", 20, linie=0)
    # Das Haus steht erhöht, damit Veranda und Aussentreppe über den Zaun schauen
    kugel((5.2, 16.5, -0.45), (3.6, 0.5, 1.98), stoff("#9bcb70", matt=True), linie=0.014, fein=4)
    platte([(2.98, 1.44), (3.42, 1.44), (3.5, 1.3), (4.0, 1.12), (4.2, 0.9), (3.3, 0.9), (3.1, 1.15)], 0.02, stoff("#efdcb0", matt=True), (0, 15.5, 0), linie=0.01)
    haus((5.6, 14, 1.5), 0.78, 12)
    for i, (x, g, f) in enumerate(((0.5, 2.0, "#7db35c"), (1.75, 1.6, "#8fbe62"), (8.6, 2.3, "#78ad5a"), (9.75, 1.5, "#93bf6a"))):
        laubbaum((x, 13, 1.0), g, f, start=20 + i)
    for i, x in enumerate((2.6, 7.35, 7.95)):
        busch((x, 9, 0.95), 0.75, 0.42, "#7db35c", 40 + i)
    huegel(0.98, [(0.02, 3, 1)], "#a3cf72", 8, linie=0)


def kiesweg(x):
    """Wiesenbuckel hinter dem Gartentor, darüber schlängelt sich der Kiesweg nach vorne."""
    kugel((x + 0.25, 3.7, BODEN_Z - 0.6), (2.3, 0.4, 1.08), stoff("#a9d275", matt=True), fein=4)
    n = 40
    links, rechts = [], []
    for i in range(n + 1):
        t = i / n  # 0 vorne am Tor, 1 oben auf dem Buckel
        breite = 0.56 * (1 - t) ** 1.25 + 0.07
        m = x + 0.3 * math.sin(t * 4.6) * (1 - 0.35 * t)
        z = BODEN_Z - 0.12 + 0.59 * t ** 0.8
        links.append((m - breite, z))
        rechts.append((m + breite, z))
    platte(links + rechts[::-1], 0.02, stoff("#efdcb0", matt=True), (0, 3.25, 0), linie=0.014)
    r = random.Random(8)
    for i in range(46):
        t = r.random() ** 1.5 * 0.92
        k = round(t * n)
        px = links[k][0] + (rechts[k][0] - links[k][0]) * r.uniform(0.1, 0.9)
        g = 0.034 * (1 - 0.65 * t)
        kugel((px, 3.23, links[k][1]), (g * 1.5, 0.01, g * 0.8), stoff(r.choice(("#cdb684", "#bfa67a", "#fff4d6")), matt=True), linie=0)
    for i, (dx, g) in enumerate(((-0.72, 0.2), (0.7, 0.24), (0.86, 0.17))):
        grasbueschel((x + dx, 2.7, BODEN_Z - 0.06), g, stoff("#86bb5a"), i, halme=6, breite=0.05)


def garten_grund(luecke=None):
    """Was alle mittleren Gartenbilder an der Naht gemeinsam haben: Zaun, Wiese und ein Busch."""
    stimmung("#e6f2e6", 0.26, "#6b5a4a", 0.65)
    zaun(0, W, BODEN_Z - 0.05, 0.62, 3, abstand=W / 36, luecke=luecke)
    huegel(BODEN_Z - 0.03, [(0.015, 4, 1)], "#9ccb6c", 0.5, linie=0, tief=0.1)
    busch((0.3, 1.2, BODEN_Z - 0.08), 0.9, 0.48, "#8fc065", 63)


def garten_mitte():
    garten_grund((3.72, 5.0))
    kiesweg(4.36)
    # Knorriger Baum mit Höhlen und krummen Ästen
    s = stoff("#94745a", schatten=0.68, muster=("holz", "#836349", 7, 0, 0.3))
    with gruppe((2.3, 1.5, BODEN_Z - 0.1)):
        rohr([(0, 0, 0), (-0.12, 0, 0.6), (0.14, 0, 1.15), (0.02, 0, 1.75)], [0.34, 0.23, 0.22, 0.17], s)
        for p, r in (([(0.08, 0, 1.2), (0.6, 0, 1.55), (0.7, 0, 1.95), (1.15, 0, 2.3)], [0.14, 0.11, 0.09, 0.06]),
                     ([(0.0, 0, 1.6), (-0.5, 0, 1.85), (-0.65, 0, 2.3), (-1.1, 0, 2.55)], [0.14, 0.11, 0.08, 0.05]),
                     ([(0.02, 0, 1.7), (0.12, 0, 2.2), (0.0, 0, 2.7)], [0.14, 0.1, 0.07])):
            rohr(p, r, s)
        for sg in (-1, 1):
            rohr([(sg * 0.18, -0.1, 0.25), (sg * 0.5, -0.15, 0.06), (sg * 0.75, -0.1, 0.0)], [0.15, 0.09, 0.04], s)
        kugel((-0.05, -0.2, 0.72), (0.08, 0.04, 0.12), stoff("#6b4f3b"), linie=0.012)
        laub([(-1.15, 0, 2.75, 0.42), (-0.6, 0.1, 3.0, 0.42), (0.0, 0, 3.05, 0.5), (0.62, 0.1, 2.85, 0.42), (1.2, 0, 2.55, 0.42), (0.75, -0.05, 2.5, 0.3), (-0.75, -0.05, 2.55, 0.28)],
             stoff("#86bb5a", schatten=0.76, rausch=0.25, skala=3, licht=0.12), 9, korn=0.12, dichte=34, koernung=0.045)
    for i, (x, b, h, f, t) in enumerate(((3.2, 0.95, 0.55, "#7fb45c", "#ffffff"), (6.1, 0.9, 0.5, "#8fc065", None), (8.7, 1.5, 0.72, "#7bb05a", "#f59ab5"))):
        busch((x, 1.2, BODEN_Z - 0.08), b, h, f, 60 + i, t)
    # Wäscheleine zwischen zwei Pfosten
    for x in (5.35, 7.75):
        kiste((x, 1.9, BODEN_Z - 0.1), (0.09, 0.09, 1.75), stoff("#c99a66"), rund=0.015, unten=True)
    rohr([(5.35, 1.9, 2.58), (6.55, 1.9, 2.42), (7.75, 1.9, 2.58)], 0.012, stoff("#8a7a68"), linie=0)
    for i, (x, f) in enumerate(((5.85, "#f7e3a8"), (6.45, "#f5b9b0"), (7.1, "#b9d3ec"))):
        tuch(lambda u, v, x=x, i=i: (x - 0.2 + u * 0.42, 1.86 + 0.02 * math.sin(u * 14), 2.46 - 0.55 * (1 - v) + 0.015 * math.sin(u * 9 + i)), stoff(f), 0.02, nu=20, nv=8)


def garten_vorne():
    stimmung("#eaf5dc", 0.14, "#4d5a38", 0.75)
    tiefe("#8fbb62", "#24463a")
    huegel(BODEN_Z - 0.16, [(0.02, 5, 0)], "#93c95e", 0.6, linie=0, tief=0.1)
    r = random.Random(3)
    for i in range(20):
        x = (i + r.random() * 0.8) * W / 20
        grasbueschel((x, 0.2, BODEN_Z - 0.2), r.uniform(0.2, 0.34), stoff(r.choice(("#8cc456", "#7ab64c", "#a0d066"))), i, halme=7, breite=0.055)
    for i, (x, f) in enumerate(((1.1, "#ffffff"), (1.35, "#ffffff"), (3.7, "#f7a8c0"), (5.5, "#ffffff"), (5.8, "#ffe27a"), (7.9, "#f7a8c0"), (8.15, "#ffffff"), (9.6, "#ffe27a"))):
        blume((x, 0.05, BODEN_Z - 0.2), r.uniform(0.24, 0.38), f, start=i)


# --- Wald -------------------------------------------------------------------------------------

HERBST = ["#e39a3c", "#d97a35", "#e8b84a", "#c9632f", "#d9a03c"]


def wald_hinten():
    himmel([(0.6, "#fdf1cf"), (2.6, "#fbe6b8"), (5.2, "#d3e2d2")])
    for i, (dunst, y) in enumerate(((0.72, 40), (0.55, 30))):
        stimmung("#faeac6", dunst, "#b59a74", 0.5)
        r = random.Random(i + 1)
        waldrand(3.5 - i * 0.25, HERBST + ["#a8b05a"], y + 3, r=0.55, n=13, start=50 + i * 20, streu=0.3, linie=0)
        huegel(1.35 - 0.2 * i, [(0.08, 2, i), (0.04, 5, i)], "#b59a58", y - 1, linie=0)
        n = 13 - 2 * i
        for k in range(n):
            x = (k + r.uniform(0.1, 0.9)) * W / n
            q = r.uniform(0.06, 0.1) * (1 + 0.4 * i)
            rohr([(x, y, 1.0), (x + 0.06 * r.uniform(-1, 1), y, 2.6), (x + 0.1 * r.uniform(-1, 1), y, 4.6)], [q * 1.4, q, q * 0.7], stoff("#8a6a52"), linie=0)
            if i:
                tief = r.uniform(2.0, 2.8)
                rohr([(x, y - 0.05, tief), (x + 0.3 * r.choice((-1, 1)), y - 0.05, tief + 0.35)], q * 0.4, stoff("#8a6a52"), linie=0)
    # Sonnenbahnen
    for x in (1.6, 4.9, 8.2):
        platte([(x, 5.4), (x + 0.75, 5.4), (x - 0.55, 0.9), (x - 1.75, 0.9)], 0.01, durchsichtig("#fff7dc", 0.24), (0, 10, 0), linie=0)
    stimmung("#faeac6", 0.4, "#b59a74", 0.5)
    huegel(1.02, [(0.05, 3, 0.6)], "#b9984e", 8, linie=0)


def wald_grund(offen=False):
    """Was alle mittleren Waldbilder an der Naht gemeinsam haben: Laubdach, Waldboden und Blätter.
    offen: In der Mitte fehlt das Laubdach, dort steht eine Lichtung."""
    stimmung("#f7e8c6", 0.3, "#6a4c3a", 0.65)

    def dach(n, versatz, y, z, r_, farbe, start):
        # Randstück um die Naht herum als eigenes Objekt, damit es in jedem Bild gleich aussieht
        lagen = [((i + versatz) * W / n, y + 0.2 * (i % 2), z + 0.18 * math.sin(i * 2.2), r_) for i in range(n)]
        s = stoff(farbe, schatten=0.8, rausch=0.25, skala=2.5)
        rand = [(x - W if x > W / 2 else x, *q) for x, *q in lagen if not 2.2 < x < W - 2.2]
        laub(rand, s, start, korn=0.12, dichte=36, koernung=0.05)
        if not offen:
            laub([q for q in lagen if 1.9 < q[0] < W - 1.9], s, start + 1, korn=0.12, dichte=36, koernung=0.05)
    dach(15, 0.5, 2.2, 4.95, 0.52, "#dc9040", 3)
    dach(9, 0.2, 1.8, 5.1, 0.45, "#e8b250", 6)
    huegel(BODEN_Z - 0.02, [(0.03, 4, 0.5)], "#c08c48", 0.6, linie=0, tief=0.1)
    r = random.Random(11)
    for i in range(70):
        herbstblatt((r.uniform(0.1, W - 0.1), 0.4, BODEN_Z + r.uniform(-0.12, 0.02)), 0.1, r.choice(HERBST), r.uniform(-90, 90))


def waldstaemme(plaetze):
    for i, (x, q) in enumerate(plaetze):
        s = stoff("#8f6d54", schatten=0.7, muster=("holz", "#7d5c45", 8, 0, 0.3))
        rohr([(x, 2, BODEN_Z - 0.1), (x + 0.05, 2, 2.4), (x - 0.04, 2, 5.4)], [q * 1.25, q, q * 0.85], s)
        for sg in (-1, 1):
            rohr([(x + sg * q * 0.7, 1.85, 1.35), (x + sg * q * 1.9, 1.75, 1.05), (x + sg * q * 3.2, 1.75, 0.93)], [q * 0.55, q * 0.35, q * 0.14], s)
        sg = -1 if i % 2 else 1
        rohr([(x, 2, 3.2 - 0.2 * i % 0.5), (x + sg * 0.6, 1.95, 3.65), (x + sg * 0.95, 1.95, 4.3)], [q * 0.5, q * 0.33, q * 0.08], s, spitz=True)
        rohr([(x + sg * 0.55, 1.93, 3.6), (x + sg * 0.95, 1.9, 3.72), (x + sg * 1.2, 1.9, 3.95)], [q * 0.24, q * 0.16, q * 0.05], s, spitz=True)
        laub([(x + sg * 0.98, 1.8, 4.3, 0.3), (x + sg * 1.25, 1.75, 4.08, 0.25), (x + sg * 0.72, 1.8, 4.5, 0.26)],
             stoff(("#dc9040", "#e8b250")[i % 2], schatten=0.8, rausch=0.25, skala=2.5), 60 + i, korn=0.1, dichte=34, koernung=0.045)
        klumpen([(x + q * 0.9 * math.cos(w), 1.8, 1.05 + 0.5 * math.sin(w) ** 2 + 0.12 * k, 0.1) for k, w in enumerate((2.6, 2.9, 3.3))], stoff("#93a94c", rausch=0.3, skala=9), koernung=0.03)


def wald_mitte():
    wald_grund()
    waldstaemme(((1.3, 0.24), (3.7, 0.3), (6.3, 0.22), (8.6, 0.28)))
    tanne((2.2, 1.2, BODEN_Z - 0.06), 1.5, "#6f9258", 3)
    tanne((5.0, 1.3, BODEN_Z - 0.06), 1.9, "#668a54", 4)
    tanne((7.5, 1.1, BODEN_Z - 0.06), 1.25, "#7a9c5c", 5)


def wald_vorne():
    stimmung("#f3e6bd", 0.15, "#4a3a28", 0.75)
    tiefe("#a37a45", "#33261f")
    r = random.Random(5)
    huegel(BODEN_Z - 0.18, [(0.025, 4, 0)], "#a87a3e", 0.6, linie=0, tief=0.1)
    for i, (x, h) in enumerate(((0.7, 0.55), (1.35, 0.4), (4.5, 0.58), (7.1, 0.48), (9.3, 0.6))):
        farn((x, 0.1, BODEN_Z - 0.18), h, ("#8aa648", "#b5a044", "#7d9c46")[i % 3], i)
    for i, (x, b, h) in enumerate(((2.6, 0.8, 0.36), (5.9, 1.0, 0.44), (8.2, 0.6, 0.3))):
        stein((x, 0.2, BODEN_Z - 0.2), (b, 0.5, h), stoff("#a8a290", rausch=0.1), 70 + i)
        klumpen([(x + b * (k / 5 - 0.5) * 0.7, 0.12, BODEN_Z - 0.2 + h * (0.86 + 0.1 * math.sin(math.pi * k / 5)), 0.08) for k in range(6)], stoff("#8fa848", rausch=0.3, skala=9), koernung=0.022)
    for x, h in ((3.4, 0.27), (3.58, 0.18), (6.7, 0.24)):
        pilz((x, 0, BODEN_Z - 0.17), h)
    for i in range(46):
        herbstblatt((r.uniform(0, W), -0.05, BODEN_Z + r.uniform(-0.3, -0.12)), 0.12, r.choice(HERBST), r.uniform(-90, 90))


# --- Bach -------------------------------------------------------------------------------------


def bach_hinten():
    himmel([(1.6, "#e4f2f4"), (3.0, "#bfe1f2"), (5.2, "#74b9e6")])
    for i, (x, z, g) in enumerate(((2.0, 4.5, 0.9), (6.3, 4.25, 1.2), (9.2, 4.75, 0.6))):
        wolke(x, z, g, start=i + 7)
    stimmung("#d5e8f0", 0.68, "#7f9aa0", 0.5)
    huegel(3.0, [(0.4, 1, 2.2), (0.14, 2, 0.4), (0.05, 5, 0)], "#5f9478", 45, linie=0)
    stimmung("#d5e8f0", 0.52, "#7f9aa0", 0.5)
    h = huegel(2.35, [(0.35, 1, 0.2), (0.12, 3, 1.4)], "#6d9f62", 38, linie=0)
    waldrand(lambda x: h(x) + 0.02, ["#6a9c5c", "#7aa862", "#8ab068", "#5f9458"], 37, r=0.2, n=34, start=80, streu=0.05, linie=0)
    waldrand(lambda x: h(x) - 0.4, ["#73a45e", "#83ae64", "#94b86c"], 36, r=0.22, n=30, start=130, streu=0.08, linie=0)
    huegel(1.85, [(0.05, 2, 0)], "#7eab62", 35.5, linie=0)
    stimmung("#dceef4", 0.36, "#6c8a90", 0.5)
    waldrand(1.78, ["#79ad5e", "#8dbb66", "#6da35a"], 30, r=0.2, n=22, start=170, streu=0.05, linie=0)
    band(kiste((W / 2, 29, 0.9), (W * 5, 0.1, 1.5), stoff("#dcd0b0", matt=True), rund=0, linie=0))
    band(kiste((W / 2, 28, 0.56), (W * 5, 0.1, 2.0), verlauf([(0.0, "#5fb0d8"), (0.9, "#8fcbe6"), (1.56, "#c2e4f0")]), rund=0, linie=0))
    r = random.Random(4)
    for i in range(46):
        z = 0.2 + 1.3 * r.random() ** 0.8
        b = r.uniform(0.2, 0.6) * (1.7 - z)
        x = r.uniform(0, W)
        kugel((x, 27, z), (b, 0.01, 0.012 + 0.014 * (1.6 - z)), stoff("#e8f7fc", matt=True), linie=0, fein=0.5)


def uferinseln(inseln):
    """Flache Inseln mit Wiese und Steinen, dazwischen bleibt der Fluss sichtbar. An der Naht ist überall nur Wasser."""
    stimmung("#e2f1ee", 0.27, "#5c6a58", 0.65)
    for i, (x, b) in enumerate(inseln):
        klumpen([(x + b * (k / 9 - 0.5) * 0.9, 2, 0.95, (0.35, 0.3, 0.15 + 0.1 * math.sin(math.pi * k / 9))) for k in range(10)], stoff("#cbbd98", schatten=0.78), koernung=0.04)
        klumpen([(x + b * (k / 9 - 0.5) * 0.8, 1.95, 1.08, (0.3, 0.3, 0.08 + 0.07 * math.sin(math.pi * k / 9))) for k in range(10)], stoff("#93c065", schatten=0.8), koernung=0.035, linie=0)
        for k in range(5):
            stein((x + b * (k / 4 - 0.5) * 0.95, 1.6, 0.8), (0.4, 0.3, 0.22), stoff("#b8b3a8"), i * 9 + k)


def bach_mitte():
    uferinseln(((1.9, 3.0), (6.9, 3.8)))
    laubbaum((1.55, 1.8, 1.08), 2.6, "#7db25a", 31, breit=1.15)
    laubbaum((6.1, 1.8, 1.1), 2.1, "#8cbd60", 32)
    laubbaum((7.9, 1.9, 1.1), 2.9, "#74aa56", 33, breit=1.1)
    for i, (x, b, h, f) in enumerate(((2.3, 1.1, 0.6, "#8abb5e"), (0.85, 0.8, 0.45, "#79ae58"), (7.0, 1.2, 0.6, "#93c266"), (8.6, 0.8, 0.5, "#7fb35a"), (5.4, 0.7, 0.42, "#86b85c"))):
        busch((x, 1.5, 1.02), b, h, f, 90 + i)
    for i, x in enumerate((3.05, 5.0, 8.95)):
        schilf((x, 1.3, 0.88), 0.85, i)


def bach_vorne():
    stimmung("#e4f3e4", 0.13, "#3f5238", 0.75)
    tiefe("#b9b08e", "#1f4a63")
    for i, (x, h) in enumerate(((0.5, 0.95), (0.95, 0.7), (4.3, 0.8), (7.3, 1.0), (7.75, 0.75))):
        schilf((x, 0.1, BODEN_Z - 0.42), h, 20 + i, n=8, kolben=2 if i % 2 == 0 else 1)
    for i, (x, b, h) in enumerate(((1.7, 0.7, 0.4), (2.3, 0.5, 0.28), (5.2, 0.9, 0.44), (5.85, 0.5, 0.3), (9.2, 0.8, 0.42))):
        stein((x, 0.1, BODEN_Z - 0.44), (b, 0.5, h), stoff("#a9aca8", rausch=0.08), 110 + i)
    for i, (x, b, h) in enumerate(((3.3, 1.0, 0.46), (8.5, 0.8, 0.4))):
        busch((x, 0.3, BODEN_Z - 0.4), b, h, "#83b956", 140 + i, "#fff3b8" if i else "#ffffff")
    # Uferstreifen unter allem
    huegel(BODEN_Z - 0.36, [(0.03, 3, 0)], "#c9bb92", 0.7, linie=0, tief=0.1)


# --- Dorf -------------------------------------------------------------------------------------


def dorf_hinten():
    himmel([(1.2, "#fdf0dc"), (2.8, "#f6e2cf"), (5.2, "#a5cbe4")])
    for i, (x, z, g) in enumerate(((0.8, 4.6, 0.8), (5.2, 4.75, 1.0), (8.4, 4.35, 0.7))):
        wolke(x, z, g, "#fffaf2", start=i + 14)
    stimmung("#f3ead9", 0.66, "#a08a7a", 0.5)
    h = huegel(2.3, [(0.3, 1, 1.0), (0.08, 3, 0)], "#7f9f6a", 40, linie=0)
    waldrand(lambda x: h(x), ["#7a9c62", "#8fa968", "#a5b070"], 39, r=0.2, n=30, start=200, streu=0.05, linie=0)
    stimmung("#f3ead9", 0.5, "#a08a7a", 0.55)
    farben = ("#f0d9b5", "#e8c4a5", "#d8dcc8", "#f3e4c4", "#e5cfc0")
    r = random.Random(8)
    for i in range(11):
        x = (i + 0.5) * W / 11 + r.uniform(-0.12, 0.12)
        dorfhaus((x, 22 + (i % 3), 1.0), r.uniform(1.0, 1.35), r.uniform(0.7, 1.25), farben[i % 5], ("#a85a42", "#b5684c", "#9c5240")[i % 3], groesse=0.95, giebel=i % 2 == 0, tuer=False)
    # Kirchturm
    with gruppe((3.3, 25, 1.0)):
        kiste((0, 0, 0), (0.62, 0.6, 2.35), stoff("#f0e6d4"), rund=0.01, unten=True)
        platte([(-0.42, 0), (0.42, 0), (0.12, 0.42), (0, 1.25), (-0.12, 0.42)], 0.5, stoff("#a5604c"), (0, 0, 2.35))
        kugel((0, 0, 3.64), 0.05, "#e8c05a")
        with gruppe((0, -0.31, 1.95), (90, 0, 0)):
            zylinder((0, 0, 0), 0.2, 0.03, stoff("#fffaf0", matt=True))
        for w, l in ((0, 0.14), (110, 0.1)):
            with gruppe((0, -0.36, 1.95), (0, w, 0)):
                kiste((0, 0, 0), (0.024, 0.01, l), stoff("#7a5a4a", matt=True), rund=0, unten=True, linie=0)
        for x in (-0.14, 0.14):
            kiste((x, -0.31, 1.25), (0.12, 0.04, 0.34), stoff("#8a7a78"), rund=0.05)
    huegel(1.05, [(0.03, 2, 0)], "#c9bd9a", 12, linie=0)


def dorf_grund():
    """Was alle mittleren Dorfbilder an der Naht gemeinsam haben: Pflaster und ein Baum. Gibt die Standhöhe zurück."""
    stimmung("#f6eddf", 0.3, "#6d5448", 0.62)
    z = BODEN_Z - 0.06
    laubbaum((9.75, 2.4, z), 1.9, "#b5ba62", 45)
    band(kiste((W / 2, 1.0, z - 0.9), (W * 5, 0.1, 1.9), stoff("#cfc2ad", matt=True), rund=0, linie=0))
    return z


def dorf_mitte():
    z = dorf_grund()
    dorfhaus((1.3, 3, z), 1.75, 1.85, "#f3cf9a", "#b5583c", start=0)
    dorfhaus((3.05, 3.2, z), 1.7, 1.45, "#d5e0d0", "#a84f38", "#5a7f62", giebel=False, start=1)
    dorfhaus((6.35, 3, z), 1.65, 2.05, "#f0b9a0", "#b0523a", "#5d7894", start=2)
    dorfhaus((8.2, 3.2, z), 1.9, 1.5, "#f6e6bd", "#b86044", "#6a8a5a", giebel=False, start=3)
    laubbaum((4.65, 2.6, z), 2.3, "#a5b866", 44)
    brunnen((4.6, 1.2, z), 1.75)
    # Strassenlaterne
    rohr([(7.3, 1.4, z), (7.3, 1.4, z + 1.7)], 0.035, stoff("#5a5f66"))
    kiste((7.3, 1.4, z + 1.7), (0.2, 0.2, 0.28), stoff("#fff0b8"), rund=0.03, unten=True)
    platte([(-0.17, 0), (0.17, 0), (0, 0.16)], 0.24, stoff("#5a5f66"), (7.3, 1.4, z + 1.99))


def brunnen(ort, g=1.0):
    """Steinbrunnen: Trog, Säule mit Röhre und Wasserstrahl."""
    st = stoff("#c2bbae", schatten=0.72, muster=("flecken", "#b3ab9d", 8, 0.56))
    with gruppe(ort, groesse=g):
        kiste((-0.02, -0.02, 0), (1.06, 0.46, 0.08), st, rund=0.02, unten=True)
        kiste((0, 0, 0.06), (0.98, 0.4, 0.3), st, rund=0.05, unten=True)
        kiste((0, -0.01, 0.33), (1.04, 0.45, 0.07), st, rund=0.025, unten=True)
        kiste((0, -0.05, 0.385), (0.86, 0.3, 0.03), stoff("#8fd0ea", matt=True), rund=0.01, linie=0.008)
        kiste((0.3, 0.19, 0.0), (0.2, 0.2, 0.86), st, rund=0.03, unten=True)
        kiste((0.3, 0.19, 0.85), (0.27, 0.27, 0.07), st, rund=0.025, unten=True)
        kugel((0.3, 0.19, 0.99), 0.09, st)
        rohr([(0.24, 0.12, 0.68), (0.08, 0.02, 0.7), (0.02, 0.0, 0.65)], 0.022, stoff("#8a7a5a"), linie=0.012)
        rohr([(0.02, 0, 0.63), (-0.02, 0, 0.52), (-0.03, 0, 0.4)], [0.018, 0.022, 0.03], stoff("#d5f0fa", matt=True), linie=0.007)


def dorf_vorne():
    stimmung("#f0ecd8", 0.16, "#4a4236", 0.75)
    tiefe("#b0a48f", "#3a3436")
    efeumauer(0.1, 3.6, BODEN_Z - 0.25, 0.68, 0.4, 3)
    efeumauer(5.4, 8.1, BODEN_Z - 0.25, 0.6, 0.4, 5)
    band(kiste((W / 2, 0.6, BODEN_Z - 1.16), (W * 5, 0.1, 1.9), stoff("#bfb29c", matt=True), rund=0, linie=0))
    blumenkuebel((4.5, 0, BODEN_Z - 0.2), 0.62, 1)
    blumenkuebel((9.1, 0, BODEN_Z - 0.2), 0.7, 2, "#f7c04a")


def blumenkuebel(ort, h, start=0, farbe="#e8564c"):
    x, y, z = ort
    zylinder((x, y, z), h * 0.22, h * 0.42, stoff("#b8643f"), radius2=h * 0.3, rund=0.02)
    zylinder((x, y, z + h * 0.38), h * 0.33, h * 0.09, stoff("#c9744c"), rund=0.02)
    busch((x, y, z + h * 0.4), h * 0.85, h * 0.52, "#6ba04c", start, farbe)


# --- Berge ------------------------------------------------------------------------------------


def gipfel(x, z0, b, h, y, start, fels="#8a9bb8", schnee="#ffffff"):
    """Bergdreieck mit zerklüfteten Kanten, Schattenseite rechts und gezackter Schneekappe."""
    r = random.Random(start)
    n = 7
    links = [(x - b / 2 * (1 - k / n) + r.uniform(-0.028, 0.028) * b * (0 < k < n), z0 + h * k / n) for k in range(n + 1)]
    rechts = [(x + b / 2 * (1 - k / n) + r.uniform(-0.028, 0.028) * b * (0 < k < n), z0 + h * k / n) for k in range(n)]
    spitze = links[-1]
    platte(links + rechts[::-1], 0.1, stoff(fels, matt=True), (0, y, 0), linie=0.02)
    grat = [(x + r.uniform(-0.04, 0.08) * b, z0 + h * k / 5) for k in range(5)]
    platte([spitze] + rechts[::-1] + grat, 0.02, stoff(misch(fels, "#4a5f8a", 0.3), matt=True), (0, y - 0.1, 0), linie=0)
    # Schnee: oberste 45 Prozent, Unterkante gezackt
    def auf(seite, t):
        k = t * n
        i = min(int(k), n - 1)
        a = seite[i]
        c = (seite + [spitze])[i + 1] if len(seite) == n else seite[i + 1]
        return (a[0] + (c[0] - a[0]) * (k - i), a[1] + (c[1] - a[1]) * (k - i))
    li, re = [auf(links, t) for t in (0.55, 0.7, 0.85)], [auf(rechts, t) for t in (0.85, 0.7, 0.5)]
    zack = []
    for k in range(1, 8):
        u = k / 8
        px = re[-1][0] + (li[0][0] - re[-1][0]) * u
        pz = re[-1][1] + (li[0][1] - re[-1][1]) * u
        zack.append((px, pz + (0.13 if k % 2 else -0.08) * h * r.uniform(0.7, 1.2)))
    platte(li + [spitze] + re + zack, 0.02, stoff(schnee, matt=True), (0, y - 0.14, 0), linie=0)
    mitte = [p for p in zack if p[0] > spitze[0]]
    platte([spitze] + re + mitte, 0.02, stoff(misch(schnee, "#8fb0dc", 0.42), matt=True), (0, y - 0.18, 0), linie=0)


def berge_hinten():
    himmel([(1.0, "#eef5fb"), (2.6, "#cfe4f5"), (5.2, "#79b1e2")])
    for i, (x, z, g) in enumerate(((0.6, 4.4, 0.8), (4.6, 4.72, 0.6), (7.4, 4.55, 0.9))):
        wolke(x, z, g, start=i + 21)
    stimmung("#dfecf8", 0.6, "#8ea6c4", 0.5)
    for i, (x, b, h) in enumerate(((0.4, 3.6, 2.4), (3.0, 3.4, 1.9), (5.6, 4.0, 2.7), (8.2, 3.4, 2.1))):
        gipfel(x, 1.4, b, h, 50 - i % 2, i + 3)
    stimmung("#dfecf8", 0.4, "#8ea6c4", 0.5)
    for i, (x, b, h) in enumerate(((1.8, 3.2, 1.5), (4.4, 2.8, 1.25), (7.0, 3.3, 1.6), (9.6, 3.0, 1.3))):
        gipfel(x, 1.1, b, h, 40 - i % 2, i + 30)
    h = huegel(1.65, [(0.18, 2, 0.8), (0.05, 5, 0)], "#e6f0fa", 32, linie=0)
    r = random.Random(3)
    for i in range(30):
        x = (i + r.random()) * W / 30
        tanne((x, 31, h(x) - 0.12), r.uniform(0.35, 0.6), "#8fb0b8", i, schnee=0.6, etagen=4)
    huegel(1.2, [(0.08, 1, 2.0), (0.04, 3, 0)], "#f2f7fc", 20, linie=0)


def felskuppe(ort):
    """Aussichtspunkt: gestufte Felskuppe mit Schnee auf den Absätzen, oben ein Steinmännchen."""
    fels = "#7f8ca8"
    teile = (  # hinten nach vorne: Umriss, Tiefe y, Farbanteil
        ([(-0.95, 0), (-0.85, 0.75), (-0.5, 1.3), (0.1, 1.5), (0.62, 1.32), (0.95, 0.8), (1.0, 0)], 0.35, 0.0),
        ([(-1.6, 0), (-1.45, 0.42), (-1.05, 0.78), (-0.5, 0.82), (-0.25, 0.4), (-0.3, 0)], 0.1, 0.35),
        ([(0.2, 0), (0.25, 0.5), (0.6, 0.95), (1.1, 0.86), (1.5, 0.45), (1.62, 0)], 0.05, 0.2),
        ([(-0.62, 0), (-0.55, 0.36), (-0.15, 0.55), (0.35, 0.48), (0.55, 0.2), (0.6, 0)], -0.2, 0.5),
    )
    with gruppe(ort):
        for i, (p, y, t) in enumerate(teile):
            brocken(p, 0.4, stoff(misch(fels, "#6b7894", t), schatten=0.7, rausch=0.1, skala=3), (0, y, 0), 70 + i)
            # Schattenseite rechts mit gebrochenem Grat, wie bei den Gipfeln
            xs, hoch = [q[0] for q in p], max(q[1] for q in p)
            b, m = max(xs) - min(xs), (max(xs) + min(xs)) / 2
            grat = [(m + 0.3 * b, 0.02), (m + 0.1 * b, hoch * 0.3), (m + 0.2 * b, hoch * 0.52), (m + 0.04 * b, hoch * 0.86)]
            rechts = [(m + (px - m) * 0.955, pz * 0.93) for px, pz in p if px > m + 0.12 * b and pz > 0]
            platte(grat + rechts + [(m + 0.455 * b, 0.02)], 0.01, stoff(misch(misch(fels, "#6b7894", t), "#46547a", 0.42), matt=True), (0, y - 0.24, 0), linie=0)
            platte([(m - 0.3 * b, hoch * 0.52), (m - 0.12 * b, hoch * 0.6), (m - 0.05 * b, hoch * 0.46), (m - 0.22 * b, hoch * 0.36)], 0.01, stoff(misch(fels, "#c3cde0", 0.5), matt=True), (0, y - 0.24, 0), linie=0)
        weiss = stoff("#ffffff", schatten=0.88)
        for (xa, za, xb, zb), y, d in (((-0.42, 1.34, 0.52, 1.36), 0.2, 0.085), ((-1.2, 0.66, -0.55, 0.8), -0.06, 0.07), ((0.55, 0.9, 1.15, 0.8), -0.1, 0.07), ((-0.35, 0.45, 0.35, 0.47), -0.36, 0.055)):
            n = 7
            klumpen([(xa + (xb - xa) * k / (n - 1), y, za + (zb - za) * k / (n - 1) + 0.6 * d * math.sin(math.pi * k / (n - 1)), (0.12, 0.16, d * (0.65 + 0.5 * math.sin(math.pi * k / (n - 1)) + 0.15 * (k % 2)))) for k in range(n)], weiss, koernung=0.02)
        for i, (bb, hh) in enumerate(((0.44, 0.17), (0.33, 0.15), (0.24, 0.13), (0.15, 0.11))):
            stein((0.06 + 0.015 * (-1) ** i, -0.05, 1.5 + (0, 0.145, 0.275, 0.385)[i]), (bb, 0.2, hh), stoff(misch("#66728e", "#b4bed2", i % 2)), 90 + i, unten=False)


def berge_grund():
    """Schneefläche aller mittleren Bergbilder. Gibt ihre Höhe als Funktion von x zurück. An der Naht steht nichts."""
    stimmung("#eaf2fb", 0.26, "#5f6b85", 0.62)
    return huegel(BODEN_Z + 0.03, [(0.08, 2, 0.5), (0.03, 5, 1)], "#f1f6fc", 1.6, tief=0.2)


def berge_mitte():
    h = berge_grund()
    for i, (x, g) in enumerate(((1.45, 2.9), (4.0, 2.5), (7.6, 3.1))):
        reifbaum((x, 2.6, h(x) - 0.1), g, i + 2)
    for i, (x, g) in enumerate(((2.5, 1.7), (3.1, 1.2), (9.0, 1.8), (9.65, 1.2))):
        tanne((x, 2.2 - 0.1 * (i % 2), h(x) - 0.08), g, "#5f8f8a", i, schnee=1)
    felskuppe((5.75, 1.7, BODEN_Z - 0.1))
    for i, (x, b, q) in enumerate(((3.3, 1.1, 0.7), (8.35, 0.9, 0.5))):
        fels_schnee((x, 1.2, h(x) - 0.12), b, q, i + 5, "#a3adc0")


def berge_vorne():
    stimmung("#eaf3fb", 0.13, "#465068", 0.75)
    tiefe("#dbe8f6", "#33507c")
    huegel(BODEN_Z - 0.17, [(0.04, 3, 0), (0.02, 7, 1)], "#f6fafe", 0.6, tief=0.1)
    r = random.Random(9)
    for i, (x, b, h) in enumerate(((1.2, 0.9, 0.5), (1.9, 0.5, 0.3), (5.6, 1.1, 0.55), (8.7, 0.7, 0.42))):
        fels_schnee((x, 0.2, BODEN_Z - 0.24), b, h, i + 60)
    for i in range(12):
        x = (i + r.random()) * W / 12
        grasbueschel((x, 0.05, BODEN_Z - 0.2), r.uniform(0.22, 0.38), stoff(r.choice(("#dcecf7", "#c5dbec", "#eef7fd"))), i, halme=8, breite=0.04, faecher=0.7)
    for x in (3.2, 7.1):
        busch((x, 0.3, BODEN_Z - 0.2), 0.8, 0.36, "#e3f0fa", round(x), "#c9584c")


# --- Bodenbilder ------------------------------------------------------------------------------


def _reihe(n, fn, start=0):
    r = random.Random(start)
    for i in range(n):
        fn((i + 0.5) * B / n, i, r)


def _flaeche(farbe, muster=None):
    band(kiste((B / 2, 1, -0.48), (B * 5, 0.1, 2.4), stoff(farbe, matt=True), rund=0, linie=0))


def _kiesel(farben, je_zeile, start=1, gross=0.07):
    """Steine in der Füllung. In beiden Kachelreihen gleich, ohne die Kachelgrenzen zu berühren."""
    r = random.Random(start)
    for k in range(je_zeile):
        x = (k + r.uniform(0.2, 0.8)) * B / je_zeile
        z, g, f, w = r.uniform(0.13, 0.35), gross * r.uniform(0.6, 1.25), r.choice(farben), r.uniform(-20, 20)
        for zeile in (0, 1):
            if zeile == 0 and z > 0.27:
                continue  # oben liegt der Belag
            kugel((x, 0.9, -0.48 * (zeile + 1) + z), (g, 0.04, g * 0.68), stoff(f, schatten=0.8), (0, w, 0), linie=0.007)


def _belag(farbe, dicke, start, licht=0.0, tropf=0.6, korn=0.07, rausch=0.0, linie=0.02, n=16):
    """Grasnarbe, Moos oder Schnee: gerade Oberkante, unregelmässig hängende Unterkante."""
    r = random.Random(start)
    unten = [dicke * (1 + tropf * r.uniform(-0.5, 0.9)) for _ in range(n)]
    p = []
    for i in range(-n, 2 * n):
        x0 = i * B / n
        for k in range(4):
            u = k / 4
            p.append((x0 + u * B / n, -unten[i % n] * math.sin(math.pi * (0.18 + 0.64 * u)) ** 0.8))
    p += [(2 * B, -0.012), (-B, -0.012)]
    band(platte(p, 0.2, stoff(farbe, matt=True), (0, 0.3, 0), linie=linie))
    if licht:
        band(kiste((B / 2, 0.15, -0.012 - 0.022), (B * 5, 0.02, 0.044), stoff(misch(farbe, "#ffffff", licht), matt=True), rund=0, linie=0))


def boden_haus():
    _flaeche("#a8693c")
    for zeile in (0, 1):
        z0 = -0.48 * zeile
        for k in range(2):
            z = z0 - 0.12 - k * 0.24
            for i in range(2):
                x = (i + 0.5 + 0.5 * k) * B / 2
                kiste((x, 0.9, z), (B / 2 - 0.006, 0.05, 0.228), stoff(misch("#b57544", "#a3653a", (i + k) % 2 * 0.7), schatten=0.8), rund=0.012, linie=0.008)
                for s, l in ((-0.3, 0.2), (0.1, 0.3)):
                    kiste((x + s, 0.86, z + 0.03 - 0.07 * (s > 0)), (l, 0.02, 0.009), stoff("#8f5731", matt=True), rund=0, linie=0)
    band(kiste((B / 2, 0.5, -0.075), (B * 5, 0.1, 0.13), stoff("#e8b273", matt=True), rund=0, linie=0.022))
    band(kiste((B / 2, 0.4, -0.032), (B * 5, 0.02, 0.036), stoff("#f8d29a", matt=True), rund=0, linie=0))
    for i in range(4):
        kiste(((i + 0.13) * B / 4, 0.4, -0.075), (0.011, 0.04, 0.12), stoff("#8a5230", matt=True), rund=0, linie=0)
        kugel(((i + 0.19) * B / 4, 0.4, -0.085), 0.012, stoff("#a8693c", matt=True), linie=0)
        kugel(((i + 0.07) * B / 4, 0.4, -0.085), 0.012, stoff("#a8693c", matt=True), linie=0)


def boden_garten():
    _flaeche("#a9744a")
    _kiesel(["#c4946a", "#8f5f3c", "#d5b08a"], 9, 4)
    _belag("#6fbf3f", 0.15, 2, licht=0.42)
    _reihe(9, lambda x, i, r: halm((x, 0.0, -0.13), 0.09, r.uniform(-0.04, 0.04), 0.03, stoff("#4f9a30", matt=True), linie=0), 3)


def boden_wald():
    _flaeche("#7a5540")
    _kiesel(["#94705a", "#64432f", "#a88a68"], 7, 9)
    for zeile in (0, 1):
        z = -0.48 * zeile - (0.33 if zeile == 0 else 0.2)
        q = 0.1 + 0.9 * zeile
        rohr([(q, 0.88, z), (q + 0.25, 0.88, z - 0.05), (q + 0.5, 0.88, z + 0.03), (q + 0.7, 0.88, z - 0.02)], [0.02, 0.028, 0.022, 0.01], stoff("#a07a58"), linie=0.007)
    _belag("#94ad3a", 0.13, 7, licht=0.35)
    r = random.Random(2)
    for i in range(16):
        herbstblatt(((i + r.random()) * B / 16, 0.05, -0.05 - 0.09 * r.random()), 0.085, HERBST[i % 5], r.uniform(60, 120) * (-1) ** i)


def boden_bach():
    _flaeche("#b79e74")
    _kiesel(["#d5cbb8", "#9aa09c", "#e3dcc8", "#8c8478"], 11, 5, gross=0.085)
    _belag("#d9cfae", 0.1, 11, licht=0.5, tropf=0.4)
    r = random.Random(4)
    for i in range(14):
        kugel(((i + 0.5 * r.random()) * B / 14, 0.1, -0.075), (0.05 * r.uniform(0.7, 1.2), 0.04, 0.033), stoff(r.choice(("#a9b0ac", "#c4bca8", "#f3eddc", "#9a958a")), schatten=0.8), linie=0.008)


def boden_dorf():
    _flaeche("#8a7f72")
    r = random.Random(6)
    maler = [r.random() for _ in range(12)]
    for zeile in (0, 1):
        for k in range(2):
            for i in range(4):
                x = (i + 0.5 + 0.5 * k) * B / 4
                q = maler[k * 4 + i]
                kiste((x, 0.9, -0.48 * zeile - 0.12 - 0.24 * k), (B / 4 - 0.02, 0.08, 0.218), stoff(misch("#c2b5a0", "#a39786", q), schatten=0.78), rund=0.035, linie=0.008)
    band(kiste((B / 2, 0.6, -0.075), (B * 5, 0.1, 0.13), stoff("#6f665c", matt=True), rund=0, linie=0.02))
    _reihe(10, lambda x, i, r: kiste((x, 0.5, -0.075), (B / 10 - 0.012, 0.12, 0.12), stoff(misch("#dcd3c4", "#b8ada0", r.random() * 0.8), schatten=0.78, licht=0.4), rund=0.04, linie=0.007), 8)


def boden_berge():
    _flaeche("#7d8aa3")
    r = random.Random(3)
    for zeile in (0, 1):
        q = random.Random(12)
        for i in range(5):
            x, b = (i + q.uniform(0.3, 0.7)) * B / 5, q.uniform(0.12, 0.2)
            z = -0.48 * zeile - 0.3 - 0.04 * (i % 2)
            platte([(x - b, z), (x - b * 0.3, z + 0.075), (x + b, z + 0.03), (x + b * 0.4, z - 0.07)], 0.02, stoff(q.choice(("#95a2ba", "#6c7892", "#a5b2c8")), matt=True), (0, 0.9, 0), linie=0)
    _belag("#e4eefa", 0.19, 5, licht=0.0, tropf=0.7)
    band(kiste((B / 2, 0.12, -0.05), (B * 5, 0.02, 0.076), stoff("#ffffff", matt=True), rund=0, linie=0))
    _reihe(7, lambda x, i, r: kugel((x, 0.1, -0.1 - 0.03 * r.random()), 0.011, stoff("#b5cbe6", matt=True), linie=0), 6)


def einweg_haus():
    """Regalbrett. Wie bei allen Einweg-Kacheln endet jedes Stück an der Kachelgrenze mit eigener Kontur."""
    for i in range(4):
        x = (i + 0.5) * B / 4
        kiste((x, 0, -0.068), (B / 4 - 0.036, 0.3, 0.095), stoff("#e0a868"), rund=0.012, linie=0.018)
        kiste((x, -0.16, -0.038), (B / 4 - 0.07, 0.02, 0.026), stoff("#f5cf98", matt=True), rund=0, linie=0)
        platte([(-0.045, 0), (0.045, 0), (0.045, -0.05), (-0.005, -0.14), (-0.045, -0.14)], 0.05, stoff("#a5683c"), (x, 0.0, -0.118), linie=0.013)


def einweg_garten():
    for i in range(4):
        x = (i + 0.5) * B / 4
        kiste((x, 0, -0.07), (B / 4 - 0.018, 0.2, 0.105), stoff(misch("#d9a566", "#c48e50", i % 2 * 0.8), licht=0.4, muster=("holz", "#c08a4c", 9, 2, 0.35)), rund=0.018, linie=0.018)
        for s in (-1, 1):
            kugel((x + s * 0.17, -0.11, -0.065), 0.013, stoff("#7a5030", matt=True), linie=0)


def einweg_wald():
    """Moosige Rundhölzer mit Schnittflächen an beiden Enden."""
    r = random.Random(4)
    for i in range(4):
        x, l = (i + 0.5) * B / 4, B / 4 - 0.036
        kiste((x, 0, -0.098), (l, 0.156, 0.156), stoff(misch("#9a6a45", "#87593a", i % 2 * 0.7), schatten=0.7), rund=0.045, linie=0.018)
        for s in (-1, 1):
            kiste((x + s * (l / 2 - 0.02), -0.09, -0.098), (0.034, 0.02, 0.12), stoff("#e0b888", matt=True), rund=0, linie=0)
        for dx, dz, b in ((-0.08, -0.12, 0.13), (0.07, -0.15, 0.1)):
            kiste((x + dx, -0.09, dz), (b, 0.01, 0.01), stoff("#6f4a30", matt=True), rund=0, linie=0)
        klumpen([(x + (k - 2.5) * 0.058, -0.03, -0.044, (0.045, 0.08, 0.028 * r.uniform(0.7, 1.0))) for k in range(6)], stoff("#93b03c", schatten=0.76, licht=0.3), koernung=0.01, linie=0.01)


def einweg_bach():
    for i in range(8):
        kiste(((i + 0.5) * B / 8, 0, -0.064), (B / 8 - 0.03, 0.2, 0.088), stoff(misch("#c9b48a", "#b09a70", (i * 5 % 3) / 2), licht=0.4), rund=0.018, linie=0.015)
    for i in range(4):
        kiste(((i + 0.5) * B / 4, 0.12, -0.14), (B / 4 - 0.05, 0.05, 0.05), stoff("#8f7850"), rund=0.018, linie=0.014)


def einweg_dorf():
    """Dachkante: Ziegelreihe mit runden Nasen, darunter der Balken."""
    for i in range(4):
        x = (i + 0.5) * B / 4
        kiste((x, 0.05, -0.16), (B / 4 - 0.07, 0.1, 0.05), stoff("#8a5a3c"), rund=0.01, linie=0.014)
        kiste((x, 0.02, -0.052), (B / 4 - 0.036, 0.1, 0.066), stoff("#d97a55", matt=True), rund=0.008, linie=0.018)
        for k in range(3):
            q = (B / 4 - 0.036) / 3
            b, dx = q / 2, (k - 1) * q
            u = [(-b, 0), (b, 0), (b, -0.05)] + [(b * math.cos(w), -0.05 - 0.055 * math.sin(w)) for w in [math.pi * j / 8 for j in range(1, 8)]] + [(-b, -0.05)]
            platte(u, 0.05, stoff(("#c4553a", "#b54a33", "#cf6344")[(i * 3 + k) * 7 % 3], matt=True), (x + dx, -0.06, -0.055), linie=0.01)


def einweg_berge():
    """Felssims: je Kachel ein Block mit eigener Schneehaube."""
    r = random.Random(8)
    for i in range(4):
        x, h = (i + 0.5) * B / 4, B / 8 - 0.02
        brocken([(-h, 0.0), (h, 0.0), (h, -0.1), (h * 0.93, -0.19 - 0.03 * r.random()), (h * r.uniform(-0.2, 0.3), -0.24), (-h * 0.9, -0.18 - 0.03 * r.random()), (-h, -0.1)], 0.2,
                stoff(misch("#8d9ab3", "#76839c", r.random()), schatten=0.72), (x, 0.05, -0.03), i + 90, linie=0.016)
        n = 5
        zapfen_ = [(h - 2 * h * (k + u) / n, -0.055 - 0.05 * r.uniform(0.6, 1.2) * math.sin(math.pi * u)) for k in range(n) for u in (0.1, 0.35, 0.65, 0.9)]
        platte([(-h, -0.03), (-h + 0.02, -0.017), (h - 0.02, -0.017), (h, -0.03)] + zapfen_, 0.03, stoff("#ffffff", matt=True), (x, -0.2, 0), linie=0.014)


def wasser_kachel():
    band(kiste((B / 2, 1, -0.24), (B * 5, 0.1, 0.6), verlauf([(-0.48, "#1f7fc0"), (-0.2, "#2f9ad6"), (0.0, "#4fb4e6")]), rund=0, linie=0))
    n = 192

    def kamm(z, a, f, p, farbe, y, dick):
        ob = [(-B + 3 * B * i / n, z + a * math.sin(TAU * f * (3 * i / n) + p)) for i in range(n + 1)]
        band(platte(ob + [(x, q - dick * (0.6 + 0.4 * math.sin(TAU * f * (x / B) + p + 1))) for x, q in reversed(ob)], 0.02, stoff(farbe, matt=True), (0, y, 0), linie=0))
    kamm(-0.022, 0.012, 4, 0.0, "#ffffff", 0.5, 0.045)
    kamm(-0.085, 0.014, 4, 1.4, "#8fd6f5", 0.6, 0.032)
    for i, (x, z, b) in enumerate(((0.3, -0.2, 0.2), (0.95, -0.17, 0.14), (1.5, -0.23, 0.22), (0.62, -0.33, 0.16), (1.25, -0.37, 0.2), (0.1, -0.41, 0.12))):
        kugel((x, 0.6, z), (b, 0.01, 0.013), stoff("#7fcbf0", matt=True), linie=0)


def strom_kachel(richtung):
    """Seichtes Wasser auf Kies, der Boden trägt. richtung 1: Strom nach rechts, -1: nach links.

    Die Pfeile erzählen die Richtung allein durch ihre Form, auch die Wellenkämme oben kippen in Stromrichtung.
    """
    _flaeche("#b79e74")
    r = random.Random(9)
    for i in range(9):
        g = 0.075 * r.uniform(0.6, 1.1)
        kugel(((i + r.uniform(0.25, 0.75)) * B / 9, 0.9, -0.48 + r.uniform(0.08, 0.15)), (g, 0.04, g * 0.68), stoff(r.choice(("#d5cbb8", "#9aa09c", "#e3dcc8", "#8c8478")), schatten=0.8), (0, r.uniform(-20, 20), 0), linie=0.007)
    tief, n = 0.235, 192
    # Das Bett ist wie der trockene Uferbelag mit einer Kontur vom Kies darunter abgesetzt
    bett = [(-B + 3 * B * i / n, -tief - 0.012 * math.sin(TAU * 7 * 3 * i / n) - 0.008 * math.sin(TAU * 3 * 3 * i / n + 1)) for i in range(n + 1)]
    band(platte([(-B, -0.012), *bett, (2 * B, -0.012)], 0.1, stoff("#58bfe0", matt=True), (0, 0.7, 0), linie=0.02))
    for i in range(13):
        kugel(((i + 0.6 * r.random()) * B / 13, 0.5, -tief + 0.012 + 0.014 * r.random()), (0.055 * r.uniform(0.7, 1.2), 0.03, 0.026), stoff(r.choice(("#8fc4cf", "#a9d3d6", "#7fb2c0")), matt=True), linie=0.006)
    # Schaumkämme: flach ansteigend, vorn steil abfallend
    m = 8
    kamm = []
    for i in range(-m, 2 * m):
        for u, h in ((0.0, 0.05), (0.35, 0.036), (0.62, 0.028), (0.8, 0.034), (0.93, 0.072)):
            kamm.append(((i + u) * B / m, -h))
    if richtung < 0:
        kamm = [(B - x, z) for x, z in reversed(kamm)]
    band(platte([(-B, -0.01), *kamm, (2 * B, -0.01)], 0.02, stoff("#ffffff", matt=True), (0, 0.45, 0), linie=0))
    band(kiste((B / 2, 0.3, -0.004), (B * 5, 0.02, 0.012), stoff("#2a1d1c", matt=True), rund=0, linie=0))
    # Je Kachel ein Wellenpfeil: geschwungener Schweif, vorn die Spitze
    weiss = stoff("#ffffff", matt=True)
    for i in range(4):
        x, z = (i + 0.5) * B / 4, -0.142
        schweif = [(x + richtung * (-0.185 + 0.25 * k / 8), 0.2, z + 0.02 * math.sin(TAU * k / 8)) for k in range(9)]
        rohr(schweif, [0.006 + 0.014 * min(1, k / 5) for k in range(9)], weiss, linie=0.013, je=2)
        spitze = [(0.19, 0), (0.06, 0.066), (0.085, 0.0), (0.06, -0.066)]
        platte([(x + richtung * px, z + pz) for px, pz in spitze][::richtung], 0.03, weiss, (0, 0.15, 0), linie=0.013)


def eis_kachel():
    band(kiste((B / 2, 1, -0.24), (B * 5, 0.1, 0.6), verlauf([(-0.48, "#6db6e2"), (-0.2, "#94d2f0"), (0.0, "#bfe9fa")]), rund=0, linie=0))
    band(kiste((B / 2, 0.8, -0.05), (B * 5, 0.1, 0.075), stoff("#e6f9ff", matt=True), rund=0, linie=0.02))
    for x, l in ((0.15, 0.2), (0.27, 0.12), (0.75, 0.22), (1.2, 0.15), (1.33, 0.24), (1.75, 0.13)):
        platte([(0, 0), (0.05, 0), (0.05 - l * 0.55, -l), (-l * 0.55, -l)], 0.01, stoff("#dff6ff", matt=True), (x + 0.1, 0.6, -0.14), linie=0)
    for p in ([(0.5, -0.12), (0.56, -0.24), (0.48, -0.32), (0.54, -0.42)], [(1.52, -0.12), (1.47, -0.22), (1.55, -0.33)]):
        rohr([(x, 0.55, z) for x, z in p], 0.007, stoff("#5a9fcc", matt=True), linie=0, je=1, n=6)
    band(kiste((B / 2, 0.5, -0.468), (B * 5, 0.02, 0.026), stoff("#4f93c4", matt=True), rund=0, linie=0))
    for x in (0.4, 1.0, 1.62):
        platte(stern_umriss(0.05, 0.013, 4), 0.01, stoff("#ffffff", matt=True), (x, 0.5, -0.05), linie=0)


BELAG = {
    "haus": ("#e8b273", "#a8693c", 0.13), "garten": ("#6fbf3f", "#a9744a", 0.17), "wald": ("#94ad3a", "#7a5540", 0.15),
    "bach": ("#d9cfae", "#b79e74", 0.12), "dorf": ("#cbc1b1", "#8a7f72", 0.13), "berge": ("#e4eefa", "#7d8aa3", 0.2),
}
# Heller Streifen auf dem Belag, wie in den Bodenkacheln: Weissanteil und Höhe
LICHTKANTE = {"garten": (0.42, 0.042), "wald": (0.35, 0.042), "bach": (0.5, 0.042), "berge": (1.0, 0.072)}


def rand_bild(welt, seite, tief=False):
    """Klippenkante über der äussersten Bodenkachel: Kontur, Schattenkante und überhängender Belag.
    tief: ohne Belag, für die Reihen darunter."""
    oben, erde, dicke = BELAG[welt]
    x = seite * 0.24
    kontur = stoff("#2a1d1c", matt=True)
    kiste((x - seite * 0.05, 0.5, -0.24 if tief else -0.29), (0.1, 0.02, 0.6 if tief else 0.5), stoff(misch(erde, "#2a1d1c", 0.28), matt=True), rund=0, linie=0)
    kiste((x - seite * 0.009, 0.3, -0.24), (0.018, 0.02, 0.6), kontur, rund=0, linie=0)
    if tief:
        return
    if welt in ("haus", "dorf"):
        kiste((x - seite * 0.085, 0.1, -0.075), (0.15, 0.1, 0.13), stoff(oben, matt=True), rund=0.03, linie=0.018)
        kiste((x - seite * 0.085, 0.0, -0.035), (0.12, 0.02, 0.028), stoff(misch(oben, "#ffffff", 0.4), matt=True), rund=0, linie=0)
        return
    n, breit = 3, 0.21
    p = [(x - seite * 0.012, -0.012)]
    p += [(x - seite * (0.012 + (breit - 0.012) * k / 24), -dicke * (1.45 - 0.75 * k / 24) - 0.03 * abs(math.sin(math.pi * k / 24 * n))) for k in range(25)]
    p.append((x - seite * breit, -0.012))
    platte(p, 0.1, stoff(oben, matt=True), (0, 0.1, 0), linie=0.018)
    # Innen geht der Belag ohne Kontur in die Kachel über: der senkrechte Strich wird überdeckt.
    kiste((x - seite * breit, 0.0, -0.014 - dicke * 0.42), (0.056, 0.02, dicke * 0.84), stoff(oben, matt=True), rund=0, linie=0)
    hell, hoehe = LICHTKANTE[welt]
    kiste((x - seite * (0.018 + breit + 0.025) / 2, -0.03, -0.014 - hoehe / 2), (breit + 0.007, 0.02, hoehe), stoff(misch(oben, "#ffffff", hell), matt=True), rund=0, linie=0)


# --- Deko -------------------------------------------------------------------------------------


def deko_baum(farbe, h, start, stamm="#7a5138"):
    return lambda: laubbaum((0, 0, 0), h, farbe, start, stamm)


def tennisball():
    kugel((0, 0, 0.1), 0.1, stoff("#d9ec3f", schatten=0.76, licht=0.4))
    rohr([(-0.075, -0.066, 0.13), (-0.02, -0.105, 0.09), (0.0, -0.09, 0.03)], 0.008, stoff("#ffffff", matt=True), linie=0)
    grasbueschel((0.13, 0.05, 0), 0.13, stoff("#6fbf3f"), 1, 5)
    grasbueschel((-0.15, 0.05, 0), 0.11, stoff("#6fbf3f"), 2, 5)


def feuerschale():
    for w in (-0.2, 0.0, 0.2):
        rohr([(w * 0.8, 0.05 * (w == 0), 0.2), (w * 1.3, -0.02, 0.02)], 0.018, stoff("#4a4648"), linie=0.012)
    for f, h, b in (("#ff7a26", 0.36, 0.15), ("#ffc23c", 0.25, 0.1), ("#fff0a0", 0.14, 0.055)):
        platte([(-b, 0), (b, 0), (b * 1.05, h * 0.3), (b * 0.5, h * 0.6), (b * 0.3, h * 0.42), (0, h), (-b * 0.45, h * 0.5), (-b * 0.75, h * 0.68), (-b * 1.05, h * 0.3)], 0.02, stoff(f, matt=True), (0, 0.02 - h * 0.1 + 0.03, 0.27), linie=0.013 if h > 0.3 else 0, rund=0.0)
    for s in (-1, 1):
        rohr([(s * 0.17, -0.05, 0.3), (-s * 0.08, -0.02, 0.36)], 0.028, stoff("#8a5a38"), linie=0.012, je=2)
    zylinder((0, 0, 0.16), 0.12, 0.12, stoff("#5a5557"), radius2=0.26, rund=0.02)


def vogelhaus():
    rohr([(0, 0, 0), (0, 0, 0.8)], 0.028, stoff("#b98550"))
    kiste((0, 0, 0.78), (0.3, 0.26, 0.26), stoff("#f3d9a8"), rund=0.015, unten=True)
    kugel((0, -0.13, 0.92), (0.055, 0.012, 0.055), stoff("#4a3228", matt=True), linie=0.008)
    for s in (-1, 1):
        with gruppe((0, 0, 1.2), (0, s * 42, 0)):
            kiste((s * 0.13, 0, 0), (0.32, 0.36, 0.035), stoff("#d2553f"), rund=0.01)


def zaunstueck():
    r = random.Random(3)
    for q in (0.16, 0.38):
        kiste((0, 0.04, q), (1.1, 0.04, 0.06), stoff("#b07a48"), rund=0.01)
    for i in range(5):
        k = 0.54 * r.uniform(0.95, 1.05)
        platte([(-0.07, 0), (0.07, 0), (0.07, k - 0.07), (0, k), (-0.07, k - 0.07)], 0.04, stoff(misch("#d9a56a", "#c48f55", r.random())), (-0.44 + i * 0.22, 0, 0), (0, r.uniform(-2, 2), 0), rund=0.01)
    grasbueschel((-0.3, -0.05, 0), 0.16, stoff("#6fbf3f"), 1)
    grasbueschel((0.35, -0.05, 0), 0.13, stoff("#7ec94b"), 2)


def zapfen(g=1.0):
    with gruppe((0, 0, 0.09 * g), (0, 74, 0), g):
        for k in range(7):
            z = -0.14 + k * 0.045
            r = 0.085 * math.sin(math.pi * (0.28 + 0.62 * k / 7))
            for i in range(7):
                w = TAU * (i + 0.5 * (k % 2)) / 7
                kugel((r * math.cos(w), r * math.sin(w), z), (0.036, 0.036, 0.022), stoff("#a5703f"), linie=0.008, fein=0.5)
        kugel((0, 0, 0.17), 0.03, stoff("#8a5a30"), linie=0.008, fein=0.5)


def wurzelstock():
    s = stoff("#8f6242", schatten=0.68, muster=("holz", "#7c5237", 9, 0, 0.3))
    klumpen([(0, 0, 0.1, (0.26, 0.2, 0.12)), (0, 0, 0.24, (0.19, 0.17, 0.16))] + [(sx * k * 0.055 + sx * 0.12, -0.04, 0.1 - 0.014 * k, 0.085 - 0.009 * k) for sx in (-1, 1) for k in range(6)], s, koernung=0.017)
    zylinder((0, 0, 0.34), 0.185, 0.045, stoff("#e8c48f"), rund=0.01)
    with gruppe((0, 0, 0.387)):
        for r in (0.05, 0.1, 0.145):
            ring((0, 0, 0), r, 0.005, stoff("#b98a55", matt=True), linie=0)
    pilz((0.3, -0.15, 0), 0.17)
    klumpen([(-0.17, -0.14, 0.2, 0.05), (-0.2, -0.13, 0.14, 0.055), (-0.13, -0.16, 0.13, 0.045)], stoff("#94b03c", rausch=0.3, skala=10), koernung=0.012, linie=0.011)


def laubhaufen():
    r = random.Random(2)
    klumpen([(0, 0, 0.05, (0.42, 0.2, 0.13)), (0.1, 0, 0.12, (0.2, 0.15, 0.1))], stoff("#cf7a32"), koernung=0.02)
    for i in range(42):
        t = r.uniform(-1, 1)
        herbstblatt((t * 0.4, -0.2 - 0.002 * i, max(0.0, 0.2 * (1 - t * t) * r.random())), 0.12, HERBST[i % 5], r.uniform(-80, 80))


def rosenbusch():
    busch((0, 0, 0), 0.8, 0.5, "#4f9a3c", 5, "#f0567a")


def blumenwiese(farben, n=6, h=0.3, gras="#6fbf3f"):
    def bau():
        grasbueschel((0, 0.05, 0), h * 0.75, stoff(gras), 3, 9)
        for i in range(n):
            blume(((i / (n - 1) - 0.5) * 0.5, -0.02 * (i % 3), 0), h * (0.75 + 0.3 * math.sin(i * 2.2 + 1)), farben[i % len(farben)], start=i)
    return bau


def steinmaennchen():
    z = 0
    for i, (b, h) in enumerate(((0.46, 0.2), (0.34, 0.16), (0.25, 0.13), (0.15, 0.1))):
        kugel((0.02 * (-1) ** i, 0, z + h / 2), (b / 2, b * 0.4, h / 2), stoff(("#a9b0ac", "#c9c0ac", "#8f9a9c", "#d9d3c4")[i], licht=0.3))
        z += h * 0.93


def ente():
    stoff_k = stoff("#fff6e2")
    klumpen([(0.02, 0, 0.12, (0.2, 0.13, 0.115)), (0.19, 0, 0.18, (0.07, 0.05, 0.05)), (-0.14, 0, 0.2, 0.07), (-0.15, 0, 0.3, (0.09, 0.08, 0.085))], stoff_k, koernung=0.014)
    klumpen([(0.06, -0.12, 0.14, (0.11, 0.03, 0.06)), (0.13, -0.12, 0.16, (0.06, 0.02, 0.03))], stoff("#e8d5ae"), koernung=0.012, linie=0.01)
    rohr([(-0.22, 0, 0.29), (-0.31, 0, 0.275)], [0.032, 0.022], stoff("#f59a2c"), linie=0.011, je=2)
    kugel((-0.185, -0.065, 0.325), 0.017, stoff("#2a1d1c", matt=True), linie=0)


def boje():
    """Holzpfosten mit Rettungsring."""
    zylinder((0, 0, 0), 0.055, 0.75, stoff("#b0905c"), rund=0.02)
    for z in (0.12, 0.17):
        ring((0, 0, z), 0.056, 0.013, stoff("#e8dcc0"), linie=0.007)
    with gruppe((0, -0.08, 0.5), (90, 0, 0)):
        ring((0, 0, 0), 0.14, 0.048, stoff("#ffffff"))
        for i in range(4):
            w = TAU * i / 4 + 0.78
            m = [(0.14 * math.cos(w + d), 0.14 * math.sin(w + d), 0.0) for d in (-0.28, 0, 0.28)]
            rohr(m, 0.052, stoff("#e8463c"), linie=0, je=4)


def libelle_schilf():
    schilf((0, 0, 0), 0.8, 4, 8, 2)


def bachsteine():
    for i, (x, b, h) in enumerate(((-0.25, 0.4, 0.22), (0.13, 0.5, 0.3), (0.42, 0.26, 0.15))):
        stein((x, 0.02 * i, 0), (b, 0.3, h), stoff(("#b5b8b2", "#9aa19e", "#cfc8b8")[i], rausch=0.08), i + 3)
    grasbueschel((-0.05, -0.12, 0), 0.17, stoff("#83b956"), 4)


def efeustueck():
    efeumauer(-0.62, 0.62, 0, 0.62, 0, 12)


def blumenkasten():
    kiste((0, 0, 0.02), (0.7, 0.2, 0.18), stoff("#a5683c", muster=("holz", "#94592f", 9, 2, 0.35)), rund=0.02, unten=True)
    busch((0, 0, 0.17), 0.66, 0.26, "#5fa044", 6, "#f0567a")


def dorflaterne():
    zylinder((0, 0, 0), 0.075, 0.07, stoff("#4a5058"))
    rohr([(0, 0, 0.05), (0, 0, 1.12)], 0.024, stoff("#4a5058"))
    kiste((0, 0, 1.12), (0.16, 0.16, 0.22), stoff("#ffe9a0", schatten=0.88), rund=0.02, unten=True)
    platte([(-0.13, 0), (0.13, 0), (0, 0.12)], 0.2, stoff("#4a5058"), (0, 0, 1.35))
    for s in (-1, 1):
        rohr([(0, 0, 0.98), (s * 0.12, 0, 0.96)], 0.012, stoff("#4a5058"), je=2)


def wegweiser():
    kiste((0, 0, 0), (0.075, 0.07, 0.86), stoff("#a5703f"), rund=0.015, unten=True)
    for z, s, f in ((0.72, 1, "#e0b070"), (0.53, -1, "#d2a05e")):
        platte([(-0.24 * s, -0.07), (0.2 * s, -0.07), (0.3 * s, 0), (0.2 * s, 0.07), (-0.24 * s, 0.07)], 0.04, stoff(f), (0.02 * s, -0.05, z), (0, 3 * s, 0), rund=0.01)
        # Pfote statt Schrift
        kugel((0.0, -0.08, z - 0.012), (0.026, 0.008, 0.02), stoff("#7a4a2c", matt=True), linie=0)
        for i in (-1, 0, 1):
            kugel((i * 0.026, -0.08, z + 0.022 - 0.006 * abs(i)), 0.011, stoff("#7a4a2c", matt=True), linie=0)


def schneehund():
    """Schneemann in Hundeform."""
    m = stoff("#ffffff", schatten=0.84, licht=0.0)
    klumpen([(0, 0, 0.17, (0.22, 0.19, 0.18)), (0, 0, 0.42, (0.16, 0.15, 0.16))], m, koernung=0.017)
    kugel((-0.02, -0.02, 0.66), (0.145, 0.14, 0.135), m)
    kugel((-0.05, -0.14, 0.62), (0.075, 0.07, 0.055), m, linie=0.01)
    kugel((-0.06, -0.205, 0.645), (0.028, 0.02, 0.022), stoff("#2a2430", matt=True), linie=0)
    for s in (-1, 1):
        kugel((-0.04 + s * 0.06, -0.15, 0.7), 0.017, stoff("#2a2430", matt=True), linie=0)
        rohr([(s * 0.1, 0, 0.74), (s * 0.19, -0.01, 0.7), (s * 0.2, -0.01, 0.58)], [0.035, 0.05, 0.03], stoff("#8a6a54"), linie=0.013)
    ring((0, 0, 0.54), 0.12, 0.034, stoff("#e2574c"), linie=0.013)
    rohr([(0.06, -0.12, 0.53), (0.09, -0.17, 0.4)], [0.033, 0.036], stoff("#e2574c"), linie=0.013, je=2)
    for z in (0.38, 0.27):
        kugel((-0.01, -0.165, z), 0.016, stoff("#2a2430", matt=True), linie=0)


def reifgras():
    grasbueschel((0, 0, 0), 0.4, stoff("#d9ecf8"), 5, 11, 0.045, 0.7)
    klumpen([(-0.14 + 0.07 * i, -0.03, 0.02, (0.06, 0.05, 0.035)) for i in range(5)], stoff("#ffffff", schatten=0.86), koernung=0.013, linie=0.012)


def eiszapfenfels():
    fels_schnee((0, 0, 0), 0.8, 0.5, 8)


def holzstapel():
    for reihe, n in ((0, 4), (1, 3), (2, 2)):
        for i in range(n):
            x, z = (i - (n - 1) / 2) * 0.17, 0.085 + reihe * 0.148
            with gruppe((x, 0, z), (90, 0, 0)):
                zylinder((0, 0, -0.12), 0.083, 0.24, stoff("#8f6242"), rund=0.01)
                zylinder((0, 0, 0.115), 0.066, 0.01, stoff("#e8c48f", matt=True), linie=0)
                ring((0, 0, 0.127), 0.035, 0.005, stoff("#c49a62", matt=True), linie=0)
    schneehaufen((0, 0, 0.44), 0.36, 0.09, 3)


DEKO = {
    "haus": {
        "yucca": (lambda: yucca((0, 0, 0), 1.25, 3), (320, 320)),
        "stehlampe": (lambda: stehlampe((0, 0, 0), 1.45), (192, 352)),
        "spielkorb": (lambda: spielkorb((0, 0, 0), 1.15), (192, 192)),
        "schaffell": (lambda: schaffell((0, 0, 0)), (256, 96)),
        "buecher": (lambda: buecher((0, 0, 0), 2, 4, True, 0.9), (160, 160)),
        "hundebett": (lambda: hundebett((0, 0, 0), 0.95), (256, 128)),
        "ball": (lambda: (kugel((0, 0, 0.11), 0.11, stoff("#e8564c", licht=0.5)), ring((0, 0, 0.11), 0.106, 0.012, stoff("#ffffff", matt=True), (68, 20, 0), linie=0)), (96, 96)),
    },
    "garten": {
        "baum": (deko_baum("#6cb545", 2.1, 7), (448, 480)),
        "rosen": (rosenbusch, (256, 192)),
        "zaun": (zaunstueck, (288, 160)),
        "feuerschale": (feuerschale, (192, 192)),
        "tennisball": (tennisball, (128, 96)),
        "blumen": (blumenwiese(["#ffffff", "#f7a8c0", "#ffe27a"]), (224, 128)),
        "vogelhaus": (vogelhaus, (160, 320)),
        "gras": (lambda: grasbueschel((0, 0, 0), 0.26, stoff("#7ec94b"), 5, 9), (128, 96)),
    },
    "wald": {
        "baum": (deko_baum("#e08a34", 2.2, 9, "#6d4a35"), (448, 512)),
        "tanne": (lambda: tanne((0, 0, 0), 1.7, "#4f8a4a", 2), (256, 384)),
        "pilze": (lambda: (pilz((-0.1, 0, 0), 0.32), pilz((0.13, -0.06, 0), 0.2), grasbueschel((0.0, 0.08, 0), 0.16, stoff("#94ad3a"), 2)), (160, 128)),
        "farn": (lambda: farn((0, 0, 0), 0.5, "#6f9c3a", 3), (256, 160)),
        "zapfen": (zapfen, (128, 96)),
        "wurzelstock": (wurzelstock, (256, 160)),
        "laubhaufen": (laubhaufen, (256, 128)),
        "moosstein": (lambda: (stein((0, 0, 0), (0.62, 0.4, 0.34), stoff("#a39d8c", rausch=0.1), 4),
                               klumpen([(0.36 * (k / 6 - 0.5), -0.05, 0.3 + 0.03 * math.sin(math.pi * k / 6), 0.055) for k in range(7)], stoff("#93b03c", rausch=0.3, skala=10), koernung=0.013, linie=0.012)), (192, 128)),
    },
    "bach": {
        "weide": (deko_baum("#83b850", 2.0, 12, "#86684a"), (448, 480)),
        "schilf": (libelle_schilf, (192, 224)),
        "steine": (bachsteine, (288, 128)),
        "steinmaennchen": (steinmaennchen, (160, 192)),
        "ente": (ente, (160, 128)),
        "rettungsring": (boje, (160, 224)),
        "busch": (lambda: busch((0, 0, 0), 0.8, 0.46, "#6fb044", 8, "#fff3b8"), (256, 160)),
    },
    "dorf": {
        "brunnen": (lambda: brunnen((0, 0, 0), 1.0), (288, 288)),
        "efeumauer": (efeustueck, (352, 224)),
        "kuebel": (lambda: blumenkuebel((0, 0, 0), 0.62, 3), (192, 192)),
        "laterne": (dorflaterne, (128, 352)),
        "blumenkasten": (blumenkasten, (224, 128)),
        "wegweiser": (wegweiser, (192, 224)),
        "baum": (deko_baum("#8fae4a", 1.9, 15), (416, 448)),
    },
    "berge": {
        "tanne": (lambda: tanne((0, 0, 0), 1.8, "#3f7f7c", 1, schnee=1), (288, 416)),
        "reifbaum": (lambda: reifbaum((0, 0, 0), 2.0, 4), (512, 480)),
        "fels": (eiszapfenfels, (224, 160)),
        "reifgras": (reifgras, (192, 128)),
        "schneehund": (schneehund, (160, 192)),
        "holzstapel": (holzstapel, (192, 160)),
        "schnee": (lambda: schneehaufen((0, 0, 0), 0.7, 0.2, 2), (224, 96)),
    },
}


DUNST = {"haus": "#f3ecd8", "garten": "#e6f2dc", "wald": "#f7e8c6", "bach": "#e2f1ee", "dorf": "#f3ead9", "berge": "#e4eef9"}

# --- Vorschaubilder für die Levelauswahl -------------------------------------------------------


def ort_haus():
    kiste((0, 5, 0.9), (6, 0.1, 6), stoff("#a9bd97", matt=True, muster=("streifen", "#a0b48d", 8, 0, 0.5)), rund=0, linie=0)
    kiste((0, 4.6, -0.72), (6, 0.1, 2.0), stoff("#c98a50", matt=True), rund=0, linie=0.012)
    with gruppe((-1.23, 2.0, -0.28), groesse=0.51):
        zimmerfenster(2.4)
    with gruppe((0, 0, 0.1), groesse=1.36):
        sofa()


def ort_garten():
    kiste((0, 30, 1), (9, 0.1, 9), verlauf([(0.2, "#e4f5ee"), (1.9, "#5fb4ea")]), rund=0, linie=0)
    kugel((0, 14, -1.75), (3, 1, 2.2), stoff("#86cc4c", matt=True), linie=0.02, fein=4)
    laubbaum((-0.8, 13, 0.3), 1.15, "#6cb545", 3)
    laubbaum((0.88, 13, 0.3), 1.0, "#7fc24f", 4)
    haus((0.17, 9, 0.34), 0.355, 14)
    with gruppe((0, 0, 0.0), groesse=0.8):
        for i in range(9):
            platte([(-0.1, 0), (0.1, 0), (0.1, 0.33), (0, 0.44), (-0.1, 0.33)], 0.05, stoff(("#e2b67c", "#d3a468")[i % 2]), (-1.12 + i * 0.28, 1, -0.05), rund=0.01, linie=0.024)
        kiste((0, 1.1, 0.12), (3, 0.05, 0.09), stoff("#b9854f"), rund=0.01, linie=0.02)


def ort_wald():
    """Der grosse Baum steht ganz links, die Mitte bleibt eine helle Lichtung: Dort sitzt oft Ronja davor."""
    kiste((0, 30, 1), (9, 0.1, 9), verlauf([(0.2, "#fff0c4"), (1.9, "#f6d59a")]), rund=0, linie=0)
    for x, q in ((-0.28, 0.035), (0.02, 0.03), (0.3, 0.035)):
        rohr([(x, 20, 0), (x, 20, 2.4)], q, stoff("#ecd0a0", matt=True), linie=0)
    kugel((0, 8, -2.3), (4, 1, 2.62), stoff("#d2a555", matt=True), linie=0.016, fein=4)
    kugel((0, 5, -2.6), (4, 1, 2.72), stoff("#b5863c", matt=True), linie=0.02, fein=4)
    # Waldrand in der Ferne als ruhiges, blasses Band
    stimmung("#fbe3b4", 0.5, "#a8794e", 0.5)
    laub([(-1.0 + 0.2 * i, 15, 0.42 + 0.05 * math.sin(i * 2.1), 0.17) for i in range(11)], stoff("#e8a040", schatten=0.86, rausch=0.25, skala=4), 4, korn=0.05, dichte=20, koernung=0.025, linie=0.01)
    stimmung()
    # Grosser Stamm links, Krone oben links aus dem Bild hinaus
    rohr([(-0.78, 0, -0.1), (-0.72, 0, 0.7), (-0.76, 0, 1.9)], [0.2, 0.14, 0.12], stoff("#6d4a35", schatten=0.7), linie=0.026)
    rohr([(-0.72, 0, 1.05), (-0.5, 0, 1.28), (-0.38, 0, 1.36)], [0.06, 0.04, 0.03], stoff("#6d4a35", schatten=0.7), linie=0.022)
    laub([(-0.92, -0.3, 1.5, 0.3), (-0.62, -0.35, 1.66, 0.29), (-0.3, -0.3, 1.8, 0.25), (0.02, -0.25, 1.95, 0.2), (-0.42, -0.4, 1.5, 0.17)],
         stoff("#ec8a2c", schatten=0.76, rausch=0.25, skala=4), 9, korn=0.06, dichte=30, koernung=0.028, linie=0.024)
    pilz((0.4, -0.5, 0.06), 0.24)
    pilz((0.56, -0.55, 0.05), 0.15)
    r = random.Random(3)
    for i in range(16):
        herbstblatt((r.uniform(-0.9, 0.9), -1, r.uniform(-0.02, 0.16)), 0.13, HERBST[i % 5], r.uniform(-90, 90))


def ort_bach():
    kiste((0, 30, 1), (9, 0.1, 9), verlauf([(0.7, "#dff3f7"), (1.9, "#5fb4ea")]), rund=0, linie=0)
    kugel((-0.6, 20, 0.35), (1.2, 1, 0.85), stoff("#7fb87a", matt=True), linie=0.016, fein=3)
    kugel((0.75, 19, 0.3), (1.0, 1, 0.72), stoff("#8fc678", matt=True), linie=0.016, fein=3)
    for i in range(7):
        busch((-0.95 + i * 0.32, 15, 0.78), 0.45, 0.28, ("#5f9f4c", "#74b257")[i % 2], i)
    kiste((0, 12, -0.6), (6, 0.1, 2.9), verlauf([(-0.1, "#1f86c8"), (0.85, "#7fd0f0")]), rund=0, linie=0.014)
    for x, z, b in ((-0.6, 0.72, 0.2), (0.4, 0.75, 0.25), (0.75, 0.55, 0.16), (-0.75, 0.2, 0.22), (0.55, 0.06, 0.3), (-0.1, 0.62, 0.15)):
        kugel((x, 11, z), (b, 0.01, 0.016), stoff("#e2f7fd", matt=True), linie=0)
    # Das Brett liegt schräg im Bild, Oberseite zur Kamera
    n = 48
    u = [(0.78 * math.cos(TAU * i / n), 0.215 * math.copysign(abs(math.sin(TAU * i / n)) ** 0.8, math.sin(TAU * i / n)) * (1 - 0.15 * math.cos(TAU * i / n))) for i in range(n)]
    with gruppe((0.0, 4, 0.36), (0, -14, 0)):
        kugel((0, 0.5, -0.2), (0.85, 0.02, 0.09), stoff("#1670ad", matt=True), linie=0)
        platte(u, 0.09, stoff("#c42a78", matt=True), (0, 0.06, -0.05), linie=0.026)
        platte(u, 0.09, stoff("#f7509f", matt=True), linie=0.012)
        platte([(x * 0.82, z * 0.62) for x, z in u], 0.02, stoff("#ff93c6", matt=True), (0, -0.06, 0), linie=0)
        kiste((0, -0.08, 0), (1.3, 0.01, 0.035), stoff("#ffffff", matt=True), rund=0, linie=0)
    schilf((0.8, 0, -0.1), 0.85, 3)


def ort_dorf():
    kiste((0, 30, 1), (9, 0.1, 9), verlauf([(0.4, "#fdeedb"), (1.9, "#7fbde6")]), rund=0, linie=0)
    dorfhaus((-0.52, 10, 0.2), 1.05, 0.85, "#f6cf96", "#c2573a", start=0, tuer=False)
    dorfhaus((0.62, 11, 0.2), 1.1, 1.05, "#cfe0cf", "#b04c34", "#5a7f62", start=1, tuer=False)
    kiste((0, 6, -0.8), (6, 0.1, 2.05), stoff("#d3c6b0", matt=True), rund=0, linie=0.014)
    with gruppe((0.02, 0, 0.07), (0, 0, 180), 1.45):
        brunnen((0, 0, 0))


def ort_berge():
    kiste((0, 30, 1), (9, 0.1, 9), verlauf([(0.2, "#e2f0fb"), (1.9, "#4f9fe0")]), rund=0, linie=0)
    # Der Gipfel steht links der Mitte, sonst trägt Ronja davor einen spitzen Hut
    gipfel(-0.42, 0.05, 2.0, 1.56, 20, 6, fels="#7d92b8")
    gipfel(0.72, 0.05, 1.5, 0.8, 19, 8, fels="#8da1c4")
    kugel((0.1, 10, -1.55), (2.6, 1, 1.95), stoff("#ffffff", schatten=0.86), linie=0.02, fein=4)
    tanne((-0.7, 5, 0.12), 0.9, "#3f8580", 2, schnee=1)
    tanne((0.68, 5, 0.1), 0.78, "#4a918a", 5, schnee=1)
    fels_schnee((0.12, 3, 0.06), 0.5, 0.3, 4)


ORTE = {"haus": ort_haus, "garten": ort_garten, "wald": ort_wald, "bach": ort_bach, "dorf": ort_dorf, "berge": ort_berge}


def ort(welt):
    """Quadratisches Bild mit einem klaren Motiv, bei 90 px noch erkennbar."""
    szene(64)
    ORTE[welt]()
    pfad = webp(oeffnen(bild(f"orte/{welt}", (384, 384), neigung=0), "RGB"), f"orte/{welt}", 90)
    teil_schreiben("welt", {"orte": {welt: pfad}})


# --- Ablauf -----------------------------------------------------------------------------------

EBENEN = {
    "haus": (haus_hinten, haus_mitte, haus_vorne), "garten": (garten_hinten, garten_mitte, garten_vorne),
    "wald": (wald_hinten, wald_mitte, wald_vorne), "bach": (bach_hinten, bach_mitte, bach_vorne),
    "dorf": (dorf_hinten, dorf_mitte, dorf_vorne), "berge": (berge_hinten, berge_mitte, berge_vorne),
}
BOEDEN = {
    "haus": (boden_haus, einweg_haus), "garten": (boden_garten, einweg_garten), "wald": (boden_wald, einweg_wald),
    "bach": (boden_bach, einweg_bach), "dorf": (boden_dorf, einweg_dorf), "berge": (boden_berge, einweg_berge),
}


def oeffnen(pfad, art="RGBA"):
    from PIL import Image

    return Image.open(pfad).convert(art)


def ebenen(welt):
    pfade = []
    for i, bau in enumerate(EBENEN[welt]):
        szene(16)
        bau()
        wiederholen(W)
        p = bild(f"welten/{welt}_{i}", (2048, 1024), neigung=0, standlinie=0, mitte_x=W / 2)
        pfade.append(webp(oeffnen(p, "RGBA" if i else "RGB"), f"welten/{welt}_{i}", 90))
    teil_schreiben("welt", {"worlds": {welt: {**_alt(welt), "layers": pfade}}})


def _alt(welt):
    import json

    from packen import ASSETS

    p = ASSETS / "teile" / "welt.json"
    return json.loads(p.read_text()).get("worlds", {}).get(welt, {}) if p.exists() else {}


def mitte(welt):
    """Weitere Abschnitte der mittleren Ebene. Jeder passt an jeder Naht an jeden."""
    from abschnitte import ABSCHNITTE

    pfade = []
    for i, bau in enumerate(ABSCHNITTE[welt]):
        szene(16)
        bau()
        wiederholen(W)
        p = bild(f"welten/{welt}_mitte_{i}", (2048, 1024), neigung=0, standlinie=0, mitte_x=W / 2)
        pfade.append(webp(oeffnen(p), f"welten/{welt}_mitte_{i}", 90))
    teil_schreiben("welt", {"worlds": {welt: {**_alt(welt), "mitte": pfade}}})


def abgrund(welt):
    """Füllung der Bodenlücken, 512 × 512, Oberkante auf der Bodenlinie."""
    from abgrund import ABGRUND, B as breite

    if welt not in ABGRUND:
        return
    szene(48)
    ABGRUND[welt]()
    wiederholen(breite)
    p = bild(f"boden/{welt}_abgrund", (512, 512), neigung=0, standlinie=512, mitte_x=breite / 2)
    teil_schreiben("welt", {"worlds": {welt: {**_alt(welt), "abgrund": webp(oeffnen(p), f"boden/{welt}_abgrund", 90)}}})


def senke(welt):
    """Rückwand der Senken, 512 × 256, Oberkante auf der Bodenlinie."""
    from senke import SENKE, B as breite

    szene(48)
    SENKE[welt]()
    # Kein Motiv reicht bis zur letzten Zeile, darunter läuft ihre Farbe weiter.
    wiederholen(breite)
    p = bild(f"boden/{welt}_senke", (512, 256), neigung=0, standlinie=256, mitte_x=breite / 2)
    teil_schreiben("welt", {"worlds": {welt: {**_alt(welt), "senke": webp(oeffnen(p), f"boden/{welt}_senke", 90)}}})


def kachel(name, bau, groesse, standlinie):
    szene(64)
    bau()
    if groesse[0] == 384:
        wiederholen(B)
    return oeffnen(bild(f"boden/{name}", groesse, neigung=0, standlinie=standlinie, mitte_x=B / 2 if groesse[0] == 384 else 0))


def kacheln_schreiben(welt, art):
    alt = _alt(welt)
    teil_schreiben("welt", {"worlds": {welt: {**alt, "tiles": {**alt.get("tiles", {}), **art}}}})


def strom(welt):
    """Strömung, nur am Bach."""
    if welt == "bach":
        kacheln_schreiben(welt, {
            art: webp(kachel(f"bach_{art}", lambda: strom_kachel(richtung), (384, 96), 96).convert("RGB"), f"boden/bach_{art}", 90)
            for art, richtung in (("strom_vor", 1), ("strom_zurueck", -1))
        })


def boden(welt):
    fuell, einweg = BOEDEN[welt]
    art = {}
    ganz = kachel(welt, fuell, (384, 192), 192).convert("RGB")
    art["boden_oben"] = webp(ganz.crop((0, 0, 384, 96)), f"boden/{welt}_oben", 90)
    art["boden"] = webp(ganz.crop((0, 96, 384, 192)), f"boden/{welt}", 90)
    art["einweg"] = webp(kachel(f"{welt}_einweg", einweg, (384, 96), 96), f"boden/{welt}_einweg", 90)
    # Wasser und Eis sehen überall gleich aus und liegen nur einmal vor.
    art["wasser"] = webp(kachel("wasser", wasser_kachel, (384, 96), 96).convert("RGB"), "boden/wasser", 90)
    art["eis"] = webp(kachel("eis", eis_kachel, (384, 96), 96).convert("RGB"), "boden/eis", 90)
    for name, seite in (("rand_links", -1), ("rand_rechts", 1)):
        for zusatz in ("", "_tief"):
            art[name + zusatz] = webp(kachel(f"{welt}_{name}{zusatz}", lambda: rand_bild(welt, seite, bool(zusatz)), (96, 96), 96), f"boden/{welt}_{name}{zusatz}", 90)
    kacheln_schreiben(welt, art)


def _aufstellen(pfad, unter=6):
    """Hebt Motive an, die mehr als `unter` px unter die Standlinie ragen (runde Büsche, Wurzeln).
    Gerendert wird mit 64 px Reserve, das Ergebnis hat wieder die Standlinie des Vertrags."""
    im = oeffnen(pfad)
    tiefster = im.getchannel("A").getbbox()[3] - (im.height - 80)
    hebung = max(0, tiefster - unter)
    return im.crop((0, hebung, im.width, im.height - 64 + hebung))


def deko(welt):
    bilder = {}
    for ding, (bau, groesse) in DEKO[welt].items():
        szene(48)
        # Etwas weicher als Geräte und Knochen, damit Deko nie wie eine Gefahr wirkt.
        stimmung(DUNST[welt], 0.17, "#54423a", 0.8)
        bau()
        name = f"deko_{welt}_{ding}"
        bilder[name] = _aufstellen(bild(f"deko/{name}", (groesse[0] + 128, groesse[1] + 128), neigung=8, standlinie=80))
    seiten = atlas(f"deko_{welt}", bilder)
    teil_schreiben("welt", {"sprites": {n: {"atlas": seiten[0], "frames": [n], "fps": 1} for n in bilder}})
    teil_schreiben("welt", {"worlds": {welt: {**_alt(welt), "deko": list(bilder)}}})


if __name__ == "__main__":
    nur = next((a.split("=")[1] for a in sys.argv if a.startswith("--nur=")), None)
    for welt in gewaehlt(EBENEN):
        for name, fn in (("ebenen", ebenen), ("mitte", mitte), ("abgrund", abgrund), ("senke", senke), ("boden", boden), ("strom", strom), ("deko", deko), ("ort", ort)):
            if nur in (None, name):
                fn(welt)
